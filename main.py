"""
Decky Loader plugin – Bitwarden Vault integration.

All Python code is in this single file to avoid import conflicts with
Decky Loader's sandboxed plugin environment (which shadows module names
like ``plugin``, ``settings``, etc.).

Version: 0.3.0
"""

import asyncio
import json
import logging
import os
import stat
import sys
import traceback
import zipfile
from typing import Any, Dict, List, Optional

# --- DEDICATED DEBUG LOGGER ---
def debug_log(msg: str):
    try:
        with open("/tmp/decky_bw_debug.log", "a") as f:
            f.write(msg + "\n")
    except:
        pass

# ---------------------------------------------------------------------------
# Decky Loader compatibility (v2 decky_plugin / v3 decky)
# ---------------------------------------------------------------------------

_decky = None
try:
    import decky_plugin as _decky
except ImportError:
    pass
if _decky is None:
    try:
        import decky as _decky
    except ImportError:
        pass


def _get_decky_attr(name: str, fallback: str = "") -> str:
    if _decky is not None:
        try:
            return getattr(_decky, name)
        except AttributeError:
            pass
    return fallback


def _plugin_dir() -> str:
    val = _get_decky_attr("DECKY_PLUGIN_DIR")
    if val:
        return val
    return os.path.dirname(os.path.abspath(__file__))


def _settings_dir() -> str:
    for attr in ("DECKY_PLUGIN_SETTINGS_DIR", "DECKY_PLUGIN_DIR"):
        val = _get_decky_attr(attr)
        if val:
            return val
    return _plugin_dir()


def _get_logger() -> logging.Logger:
    if _decky is not None:
        try:
            return _decky.logger
        except AttributeError:
            pass
    logger = logging.getLogger("decky-bitwarden")
    if not logger.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(logging.Formatter("[decky-bitwarden] %(message)s"))
        logger.addHandler(handler)
        logger.setLevel(logging.DEBUG)
    return logger


log = _get_logger()

# ---------------------------------------------------------------------------
# Settings manager
# ---------------------------------------------------------------------------

DEFAULT_SETTINGS: Dict[str, Any] = {
    "server_url": "",
    "email": "",
    "auto_lock_minutes": 5,
    "last_server_type": "cloud",
}


class _Settings:
    """Thread-safe JSON-backed settings store."""

    def __init__(self) -> None:
        self._path = os.path.join(_settings_dir(), "settings.json")
        self._data: Dict[str, Any] = dict(DEFAULT_SETTINGS)
        self._lock = asyncio.Lock()

    async def load(self) -> None:
        async with self._lock:
            if not os.path.isfile(self._path):
                log.info("No settings file at %s, using defaults", self._path)
                self._data = dict(DEFAULT_SETTINGS)
                return
            try:
                with open(self._path, "r", encoding="utf-8") as fh:
                    loaded = json.load(fh)
                merged = dict(DEFAULT_SETTINGS)
                merged.update(loaded)
                self._data = merged
                log.info("Settings loaded from %s", self._path)
            except (json.JSONDecodeError, IOError) as exc:
                log.error("Settings load failed, using defaults: %s", exc)
                self._data = dict(DEFAULT_SETTINGS)

    async def save(self) -> None:
        async with self._lock:
            try:
                os.makedirs(os.path.dirname(self._path), exist_ok=True)
                with open(self._path, "w", encoding="utf-8") as fh:
                    json.dump(self._data, fh, indent=2)
            except IOError as exc:
                log.error("Settings save failed: %s", exc)

    async def get(self, key: str) -> Any:
        async with self._lock:
            return self._data.get(key)

    async def set(self, key: str, value: Any) -> None:
        async with self._lock:
            self._data[key] = value
        await self.save()

    async def get_all(self) -> Dict[str, Any]:
        async with self._lock:
            return dict(self._data)


# ---------------------------------------------------------------------------
# Bitwarden CLI wrapper
# ---------------------------------------------------------------------------


BW_SEARCH_PATHS = [
    "/usr/local/bin",
    "/usr/bin",
    "/home/deck/.local/bin",
    "/home/deck/bin",
    os.path.expanduser("~/bin"),
    os.path.expanduser("~/.local/bin"),
]

COMMAND_TIMEOUT = 30


class _BitwardenCLI:
    """Async wrapper around the ``bw`` binary."""

    def __init__(self) -> None:
        self.bw_path: Optional[str] = None
        self._bin_dir = os.path.join(_plugin_dir(), "bin")

    # ---- discovery -------------------------------------------------------

    async def find_binary(self) -> str:
        debug_log(f"--- find_binary called. Searching for 'bw' ---")
        try:
            # 1. plugin-local bin/
            bw = os.path.join(self._bin_dir, "bw")
            debug_log(f"1. Checking plugin-local: {bw}")
            try:
                if os.path.isfile(bw):
                    debug_log(f" -> isfile: True")
                    try:
                        m = os.stat(bw).st_mode
                        os.chmod(bw, m | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)
                        debug_log(" -> chmod applied")
                    except Exception as e:
                        debug_log(f" -> chmod failed: {e}")
                    
                    if os.access(bw, os.X_OK):
                        self.bw_path = bw
                        debug_log(" -> Access X_OK: True. FOUND.")
                        return bw
                    else:
                        debug_log(" -> Access X_OK: False. Not executable.")
                else:
                    debug_log(" -> isfile: False")
            except Exception as bin_err:
                debug_log(f" -> Error checking plugin-local bin: {bin_err}")

            # 2. current bw_path
            debug_log(f"2. Checking cached self.bw_path: {self.bw_path}")
            if self.bw_path:
                try:
                    if os.path.isfile(self.bw_path) and os.access(self.bw_path, os.X_OK):
                        debug_log(" -> Cached path is valid. FOUND.")
                        return self.bw_path
                    else:
                        debug_log(" -> Cached path invalid or not executable.")
                except Exception as cache_err:
                    debug_log(f" -> Error checking cached path: {cache_err}")

            # 3. common paths
            debug_log("3. Checking common paths: " + str(BW_SEARCH_PATHS))
            try:
                for d in BW_SEARCH_PATHS:
                    try:
                        c = os.path.join(d, "bw")
                        debug_log(f" -> Checking {c}")
                        if os.path.isfile(c):
                            debug_log(f"    -> isfile: True")
                            if os.access(c, os.X_OK):
                                self.bw_path = c
                                debug_log("    -> Access X_OK: True. FOUND.")
                                return c
                            else:
                                debug_log("    -> Access X_OK: False.")
                        else:
                            debug_log("    -> isfile: False")
                    except Exception as path_err:
                        debug_log(f"    -> Exception checking path {d}: {path_err}")
            except Exception as walk_err:
                debug_log(f" -> Error walking common paths: {walk_err}")

            debug_log("bw binary not found anywhere")
            return ""
        except Exception as global_err:
            debug_log(f"Global error in find_binary: {global_err}")
            return ""

    async def is_installed(self) -> bool:
        debug_log("--- is_installed called ---")
        try:
            res = await self.find_binary()
            debug_log(f"is_installed result: {bool(res)} (path: {res})")
            return bool(res)
        except Exception as e:
            debug_log(f"is_installed error: {e}")
            return False



    # ---- command runner --------------------------------------------------

    async def run(self, *args: str, session_key: Optional[str] = None) -> dict:
        if not self.bw_path:
            await self.find_binary()
        if not self.bw_path:
            return {"success": False, "error": "bw binary not found"}

        env = os.environ.copy()
        env["BITWARDENCLI_APPDATA_DIR"] = os.path.join(_settings_dir(), "bw_data")
        if session_key:
            env["BW_SESSION"] = session_key

        cmd = [self.bw_path, *args, "--nointeraction"]
        log.info("Running: bw %s", " ".join(args))

        try:
            proc = await asyncio.create_subprocess_exec(
                *cmd,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
                env=env,
            )
            stdout, stderr = await asyncio.wait_for(
                proc.communicate(), timeout=COMMAND_TIMEOUT
            )
        except asyncio.TimeoutError:
            log.error("bw timed out: %s", args)
            try:
                proc.kill()
            except ProcessLookupError:
                pass
            return {"success": False, "error": "Command timed out"}
        except Exception as exc:
            log.error("bw exec error: %s", exc)
            return {"success": False, "error": str(exc)}

        out = stdout.decode(errors="replace").strip()
        err = stderr.decode(errors="replace").strip()

        if proc.returncode != 0:
            msg = err or out or "Unknown error"
            log.error("bw failed (rc=%d): %s", proc.returncode, msg)
            return {"success": False, "error": msg}

        if out:
            try:
                return {"success": True, "data": json.loads(out)}
            except json.JSONDecodeError:
                return {"success": True, "data": out}
        return {"success": True, "data": None}

    # ---- server ----------------------------------------------------------

    async def configure_server(self, url: str) -> bool:
        target = url if url else "https://vault.bitwarden.com"
        r = await self.run("config", "server", target)
        if r["success"]:
            log.info("Server set to %s", target)
        return r["success"]

    # ---- auth ------------------------------------------------------------

    async def login(self, email: str, password: str) -> str:
        r = await self.run("login", email, password, "--raw")
        if r["success"] and r.get("data"):
            log.info("Login OK for %s", email)
            return str(r["data"])
        log.error("Login failed: %s", r.get("error"))
        return ""

    async def unlock(self, password: str) -> str:
        r = await self.run("unlock", password, "--raw")
        if r["success"] and r.get("data"):
            log.info("Vault unlocked")
            return str(r["data"])
        log.error("Unlock failed: %s", r.get("error"))
        return ""

    async def lock(self) -> bool:
        r = await self.run("lock")
        if r["success"]:
            log.info("Vault locked")
        return r["success"]

    async def get_status(self) -> dict:
        r = await self.run("status")
        if r["success"] and isinstance(r.get("data"), dict):
            return r["data"]
        return {"status": "error", "error": r.get("error", "unknown")}

    # ---- vault -----------------------------------------------------------

    async def list_items(self, sk: str, search: Optional[str] = None,
                         folder_id: Optional[str] = None) -> list:
        args = ["list", "items"]
        if search:
            args += ["--search", search]
        if folder_id:
            args += ["--folderid", folder_id]
        r = await self.run(*args, session_key=sk)
        if r["success"] and isinstance(r.get("data"), list):
            return r["data"]
        return []

    async def get_item(self, sk: str, item_id: str) -> dict:
        r = await self.run("get", "item", item_id, session_key=sk)
        if r["success"] and isinstance(r.get("data"), dict):
            return r["data"]
        return {}

    async def get_password(self, sk: str, item_id: str) -> str:
        r = await self.run("get", "password", item_id, session_key=sk)
        if r["success"] and r.get("data"):
            return str(r["data"])
        return ""

    async def get_totp(self, sk: str, item_id: str) -> str:
        r = await self.run("get", "totp", item_id, session_key=sk)
        if r["success"] and r.get("data"):
            return str(r["data"])
        return ""

    async def list_folders(self, sk: str) -> list:
        r = await self.run("list", "folders", session_key=sk)
        if r["success"] and isinstance(r.get("data"), list):
            return r["data"]
        return []

    async def sync(self, sk: str) -> bool:
        r = await self.run("sync", session_key=sk)
        return r["success"]


# ---------------------------------------------------------------------------
# Plugin class (Decky Loader entry point)
# ---------------------------------------------------------------------------

class Plugin:
    """Decky Loader plugin – Bitwarden integration."""
    api_version = 2

    async def _main(self) -> None:
        try:
            log.info("decky-bitwarden v0.3.0 loading…")
            self.bw = _BitwardenCLI()
            self.cfg = _Settings()
            self.session_key: Optional[str] = None
            await self.cfg.load()
            await self.bw.find_binary()
            log.info("decky-bitwarden loaded (bw=%s)", self.bw.bw_path)
        except Exception:
            with open("/tmp/decky_bitwarden_crash.log", "w") as f:
                f.write(traceback.format_exc())
            raise

    async def _unload(self) -> None:
        log.info("decky-bitwarden unloading…")
        if hasattr(self, "session_key") and self.session_key:
            try:
                await self.bw.lock()
            except Exception:
                pass
        self.session_key = None

    def _ok(self) -> None:
        if not hasattr(self, "bw"):
            raise RuntimeError("Plugin not initialised – see /tmp/decky_bitwarden_crash.log")

    # ---- CLI management --------------------------------------------------

    async def check_cli(self):
        debug_log("--- check_cli called by frontend ---")
        try:
            self._ok()
            debug_log("check_cli: plugin initialized, calling is_installed()")
            installed = await self.bw.is_installed()
            debug_log(f"check_cli: is_installed returned {installed}")
            return {"success": True, "data": installed}
        except Exception as e:
            debug_log(f"check_cli error: {e}")
            debug_log(traceback.format_exc())
            log.error("check_cli: %s", e)
            return {"success": False, "error": str(e)}

    async def generate_desktop_script(self):
        try:
            self._ok()
            desktop_path = "/home/deck/Desktop"
            if not os.path.isdir(desktop_path):
                desktop_path = "/home/deck"
            
            # Origen: el script dentro de nuestra carpeta de plugin
            plugin_dir = os.path.dirname(os.path.realpath(__file__))
            source_script = os.path.join(plugin_dir, "scripts", "install_bw_cli.sh")
            
            # Destino: el escritorio
            dest_script = os.path.join(desktop_path, "Instalar_Bitwarden_CLI.sh")
            
            import shutil
            shutil.copy2(source_script, dest_script)
                
            try:
                import stat
                st = os.stat(dest_script).st_mode
                os.chmod(dest_script, st | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)
            except Exception as chmod_err:
                log.error("Failed to chmod desktop script: %s", chmod_err)
                
            return {"success": True, "data": script_path}
        except Exception as e:
            log.error("generate_desktop_script error: %s", e)
            return {"success": False, "error": str(e)}

    # ---- Server ----------------------------------------------------------

    async def configure_server(self, url: str):
        try:
            self._ok()
            ok = await self.bw.configure_server(url)
            if ok:
                st = "self-hosted" if url else "cloud"
                await self.cfg.set("server_url", url)
                await self.cfg.set("last_server_type", st)
                return {"success": True}
            return {"success": False, "error": "Failed to configure server"}
        except Exception as e:
            return {"success": False, "error": str(e)}

    # ---- Auth ------------------------------------------------------------

    async def login(self, email: str, password: str):
        try:
            self._ok()
            sk = await self.bw.login(email, password)
            if sk:
                self.session_key = sk
                await self.cfg.set("email", email)
                return {"success": True, "data": {"status": "unlocked"}}
            return {"success": False, "error": "Login failed – check credentials"}
        except Exception as e:
            return {"success": False, "error": str(e)}

    async def unlock(self, password: str):
        try:
            self._ok()
            sk = await self.bw.unlock(password)
            if sk:
                self.session_key = sk
                return {"success": True, "data": {"status": "unlocked"}}
            return {"success": False, "error": "Unlock failed – wrong password?"}
        except Exception as e:
            return {"success": False, "error": str(e)}

    async def lock(self):
        try:
            self._ok()
            await self.bw.lock()
            self.session_key = None
            return {"success": True}
        except Exception as e:
            return {"success": False, "error": str(e)}

    async def get_status(self):
        try:
            self._ok()
            if self.session_key:
                return {"success": True, "data": "unlocked"}
            d = await self.bw.get_status()
            return {"success": True, "data": d.get("status", "unauthenticated")}
        except Exception as e:
            return {"success": False, "error": str(e)}

    # ---- Vault -----------------------------------------------------------

    async def list_items(self, search: str = "", folder_id: str = ""):
        if not self.session_key:
            return {"success": False, "error": "Vault is locked"}
        try:
            self._ok()
            items = await self.bw.list_items(
                self.session_key, search=search or None, folder_id=folder_id or None
            )
            out: List[Dict[str, Any]] = []
            for it in items:
                lg = it.get("login") or {}
                uris = lg.get("uris") or []
                out.append({
                    "id": it.get("id", ""),
                    "name": it.get("name", ""),
                    "username": lg.get("username", ""),
                    "hasTotp": bool(lg.get("totp")),
                    "uri": uris[0].get("uri", "") if uris else "",
                    "folderId": it.get("folderId"),
                    "type": it.get("type"),
                })
            return {"success": True, "data": out}
        except Exception as e:
            return {"success": False, "error": str(e)}

    async def get_item(self, item_id: str):
        if not self.session_key:
            return {"success": False, "error": "Vault is locked"}
        try:
            self._ok()
            it = await self.bw.get_item(self.session_key, item_id)
            if not it:
                return {"success": False, "error": "Not found"}
            lg = it.get("login") or {}
            uris = lg.get("uris") or []
            return {"success": True, "data": {
                "id": it.get("id", ""), "name": it.get("name", ""),
                "username": lg.get("username", ""),
                "hasTotp": bool(lg.get("totp")),
                "uri": uris[0].get("uri", "") if uris else "",
                "folderId": it.get("folderId"), "type": it.get("type"),
                "notes": it.get("notes", ""), "fields": it.get("fields", []),
            }}
        except Exception as e:
            return {"success": False, "error": str(e)}

    async def get_password(self, item_id: str):
        if not self.session_key:
            return {"success": False, "error": "Vault is locked"}
        try:
            self._ok()
            pw = await self.bw.get_password(self.session_key, item_id)
            return {"success": True, "data": pw} if pw else {"success": False, "error": "No password"}
        except Exception as e:
            return {"success": False, "error": str(e)}

    async def get_totp(self, item_id: str):
        if not self.session_key:
            return {"success": False, "error": "Vault is locked"}
        try:
            self._ok()
            code = await self.bw.get_totp(self.session_key, item_id)
            return {"success": True, "data": code} if code else {"success": False, "error": "No TOTP"}
        except Exception as e:
            return {"success": False, "error": str(e)}

    async def list_folders(self):
        if not self.session_key:
            return {"success": False, "error": "Vault is locked"}
        try:
            self._ok()
            folders = await self.bw.list_folders(self.session_key)
            out: List[Dict[str, Any]] = []
            for f in folders:
                out.append({"id": f.get("id", ""), "name": f.get("name", "")})
            return {"success": True, "data": out}
        except Exception as e:
            return {"success": False, "error": str(e)}

    # ---- Sync ------------------------------------------------------------

    async def sync(self):
        if not self.session_key:
            return {"success": False, "error": "Vault is locked"}
        try:
            self._ok()
            ok = await self.bw.sync(self.session_key)
            return {"success": ok}
        except Exception as e:
            return {"success": False, "error": str(e)}

    # ---- Clipboard -------------------------------------------------------

    async def copy_to_clipboard(self, text: str):
        try:
            import subprocess
            import os
            # Intentar primero como usuario deck con variables de entorno de Wayland
            env = os.environ.copy()
            env["XDG_RUNTIME_DIR"] = "/run/user/1000"
            env["WAYLAND_DISPLAY"] = "wayland-0"
            
            try:
                subprocess.run(
                    ["sudo", "-u", "deck", "wl-copy"],
                    input=text,
                    text=True,
                    env=env,
                    check=True,
                    capture_output=True
                )
                return {"success": True}
            except Exception:
                # Fallback sin sudo (por si acaso el plugin ya corre con el env correcto)
                subprocess.run(
                    ["wl-copy"],
                    input=text,
                    text=True,
                    check=True,
                    capture_output=True
                )
                return {"success": True}
        except Exception as e:
            return {"success": False, "error": str(e)}

    # ---- Settings --------------------------------------------------------

    async def get_settings(self):
        try:
            self._ok()
            return {"success": True, "data": await self.cfg.get_all()}
        except Exception as e:
            log.error("get_settings: %s", e)
            return {"success": False, "error": str(e)}

    async def save_settings(self, new_settings: Dict[str, Any]):
        try:
            self._ok()
            for k, v in new_settings.items():
                await self.cfg.set(k, v)
            return {"success": True}
        except Exception as e:
            return {"success": False, "error": str(e)}
