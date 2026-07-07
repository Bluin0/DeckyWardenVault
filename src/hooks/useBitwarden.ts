import { useState, useEffect, useCallback, useRef } from 'react';
import { call } from '@decky/api';
import type {
  VaultStatus,
  VaultItem,
  VaultItemDetail,
  VaultFolder,
  PluginSettings,
  BackendResponse,
} from '../types/bitwarden';
import { copyToClipboard } from '../utils/clipboard';

export interface Notification {
  message: string;
  type: 'success' | 'error';
}

export interface UseBitwardenReturn {
  // ---- state ----
  vaultStatus: VaultStatus;
  items: VaultItem[];
  folders: VaultFolder[];
  currentItem: VaultItemDetail | null;
  settings: PluginSettings;
  loading: boolean;
  error: string | null;
  notification: Notification | null;

  // ---- actions ----
  checkCli: () => Promise<boolean>;
  generateDesktopScript: () => Promise<void>;
  configureServer: (url: string) => Promise<void>;
  login: (email: string, password: string, serverUrl?: string) => Promise<void>;
  unlock: (password: string) => Promise<void>;
  lock: () => Promise<void>;
  listItems: (search?: string, folderId?: string | null) => Promise<void>;
  getItem: (id: string) => Promise<void>;
  getPassword: (id: string) => Promise<string | null>;
  getTotp: (id: string) => Promise<string | null>;
  copyPassword: (id: string) => Promise<void>;
  copyUsername: (username: string) => Promise<void>;
  copyTotp: (id: string) => Promise<void>;
  listFolders: () => Promise<void>;
  sync: () => Promise<void>;
  loadSettings: () => Promise<void>;
  saveSettings: (s: Partial<PluginSettings>) => Promise<void>;
  clearCurrentItem: () => void;
  clearError: () => void;
}

const DEFAULT_SETTINGS: PluginSettings = {
  server_url: '',
  email: '',
  auto_lock_minutes: 5,
  last_server_type: 'cloud',
};

/**
 * Main hook that manages all Bitwarden plugin state and backend interactions.
 */
export function useBitwarden(): UseBitwardenReturn {
  const [vaultStatus, setVaultStatus] = useState<VaultStatus>('loading');
  const [items, setItems] = useState<VaultItem[]>([]);
  const [folders, setFolders] = useState<VaultFolder[]>([]);
  const [currentItem, setCurrentItem] = useState<VaultItemDetail | null>(null);
  const [settings, setSettings] = useState<PluginSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notification, setNotification] = useState<Notification | null>(null);
  const [scriptGenerated, setScriptGenerated] = useState<boolean>(false);

  const notificationTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ------------------------------------------------------------------ helpers

  const showNotification = useCallback((message: string, type: 'success' | 'error') => {
    if (notificationTimer.current) clearTimeout(notificationTimer.current);
    setNotification({ message, type });
    notificationTimer.current = setTimeout(() => setNotification(null), 3000);
  }, []);

  const clearError = useCallback(() => setError(null), []);
  const clearCurrentItem = useCallback(() => setCurrentItem(null), []);

  async function backend<T = any>(method: string, ...args: any[]): Promise<T | undefined> {
    const res: BackendResponse<T> = await (call as any)(method, ...args);
    if (!res.success) {
      throw new Error(res.error ?? 'Unknown backend error');
    }
    return res.data;
  }

  // ----------------------------------------------------------------- actions

  const checkCli = useCallback(async (): Promise<boolean> => {
    try {
      const installed = await backend<boolean>('check_cli');
      if (!installed) {
        setVaultStatus('cli_missing');
        return false;
      }
      return true;
    } catch (err: any) {
      console.error('[decky-bitwarden] checkCli error:', err);
      setError(`Backend error: ${err.message || String(err)}`);
      setVaultStatus('cli_missing');
      return false;
    }
  }, []);



  const generateDesktopScript = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const path = await backend<string>('generate_desktop_script');
      setScriptGenerated(true);
      showNotification(`Script created on Desktop`, 'success');
    } catch (e: any) {
      setError(e.message);
      showNotification('Failed to generate script', 'error');
    } finally {
      setLoading(false);
    }
  }, [showNotification]);

  const getStatus = useCallback(async () => {
    try {
      const status = await backend<VaultStatus>('get_status');
      if (status) setVaultStatus(status);
      return status;
    } catch {
      setVaultStatus('unauthenticated');
      return 'unauthenticated' as VaultStatus;
    }
  }, []);

  const configureServer = useCallback(async (url: string) => {
    setLoading(true);
    setError(null);
    try {
      await backend('configure_server', url);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const login = useCallback(async (email: string, password: string, serverUrl?: string) => {
    setLoading(true);
    setError(null);
    try {
      if (serverUrl) {
        await backend('configure_server', serverUrl);
      }
      await backend('login', email, password);
      setVaultStatus('unlocked');
      showNotification('Logged in', 'success');
    } catch (e: any) {
      setError(e.message);
      showNotification('Login failed', 'error');
    } finally {
      setLoading(false);
    }
  }, [showNotification]);

  const unlock = useCallback(async (password: string) => {
    setLoading(true);
    setError(null);
    try {
      await backend('unlock', password);
      setVaultStatus('unlocked');
      showNotification('Vault unlocked', 'success');
    } catch (e: any) {
      setError(e.message);
      showNotification('Unlock failed', 'error');
    } finally {
      setLoading(false);
    }
  }, [showNotification]);

  const lock = useCallback(async () => {
    try {
      await backend('lock');
    } catch {
      // best-effort
    }
    setVaultStatus('locked');
    setItems([]);
    setCurrentItem(null);
  }, []);

  const listItems = useCallback(async (search?: string, folderId?: string | null) => {
    setLoading(true);
    try {
      const data = await backend<VaultItem[]>('list_items', search ?? '', folderId ?? null);
      setItems(data ?? []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const getItem = useCallback(async (id: string) => {
    setLoading(true);
    try {
      const data = await backend<VaultItemDetail>('get_item', id);
      if (data) setCurrentItem(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const getPassword = useCallback(async (id: string): Promise<string | null> => {
    try {
      const pw = await backend<string>('get_password', id);
      return pw ?? null;
    } catch (e: any) {
      setError(e.message);
      return null;
    }
  }, []);

  const getTotp = useCallback(async (id: string): Promise<string | null> => {
    try {
      const totp = await backend<string>('get_totp', id);
      return totp ?? null;
    } catch (e: any) {
      setError(e.message);
      return null;
    }
  }, []);

  const copyPassword = useCallback(async (id: string) => {
    const pw = await getPassword(id);
    if (pw) {
      const ok = await copyToClipboard(pw);
      showNotification(ok ? 'Password copied' : 'Copy failed', ok ? 'success' : 'error');
    }
  }, [getPassword, showNotification]);

  const copyUsername = useCallback(async (username: string) => {
    const ok = await copyToClipboard(username);
    showNotification(ok ? 'Username copied' : 'Copy failed', ok ? 'success' : 'error');
  }, [showNotification]);

  const copyTotp = useCallback(async (id: string) => {
    const code = await getTotp(id);
    if (code) {
      const ok = await copyToClipboard(code);
      showNotification(ok ? 'TOTP copied' : 'Copy failed', ok ? 'success' : 'error');
    } else {
      showNotification('No TOTP available', 'error');
    }
  }, [getTotp, showNotification]);

  const listFolders = useCallback(async () => {
    try {
      const data = await backend<VaultFolder[]>('list_folders');
      setFolders(data ?? []);
    } catch (e: any) {
      setError(e.message);
    }
  }, []);

  const sync = useCallback(async () => {
    setLoading(true);
    try {
      await backend('sync');
      showNotification('Vault synced', 'success');
      // Reload items & folders after sync.
      await Promise.all([listItems(), listFolders()]);
    } catch (e: any) {
      setError(e.message);
      showNotification('Sync failed', 'error');
    } finally {
      setLoading(false);
    }
  }, [listItems, listFolders, showNotification]);

  const loadSettings = useCallback(async () => {
    try {
      const data = await backend<PluginSettings>('get_settings');
      if (data) setSettings((prev) => ({ ...prev, ...data }));
    } catch {
      // ignore — use defaults
    }
  }, []);

  const saveSettings = useCallback(async (s: Partial<PluginSettings>) => {
    setLoading(true);
    try {
      await backend('save_settings', s);
      setSettings((prev) => ({ ...prev, ...s }));
      showNotification('Settings saved', 'success');
    } catch (e: any) {
      setError(e.message);
      showNotification('Save failed', 'error');
    } finally {
      setLoading(false);
    }
  }, [showNotification]);

  // --------------------------------------------------------------- lifecycle

  useEffect(() => {
    let active = true;
    (async () => {
      await loadSettings();
      const hasCli = await checkCli();
      if (hasCli && active) {
        const status = await getStatus();
        if (status === 'unlocked' && active) {
          await Promise.all([listItems(), listFolders()]);
        }
      }
    })();

    // Check for CLI every 10 seconds if it's currently missing
    const interval = setInterval(async () => {
      try {
        const res: BackendResponse<boolean> = await (call as any)('check_cli');
        if (res.success && res.data) {
          clearInterval(interval);
          if (active) {
            setVaultStatus('unauthenticated');
            await getStatus();
          }
        }
      } catch {
        // ignore errors during background poll
      }
    }, 10000);

    return () => {
      active = false;
      clearInterval(interval);
      if (notificationTimer.current) clearTimeout(notificationTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const init = useCallback(async () => {
    const cliOk = await checkCli();
    if (cliOk) {
      await getStatus();
      await loadSettings();
    }
  }, [checkCli, getStatus, loadSettings]);

  return {
    vaultStatus,
    items,
    folders,
    currentItem,
    settings,
    loading,
    error,
    notification,
    scriptGenerated,

    init,
    checkCli,
    generateDesktopScript,
    configureServer,
    login,
    unlock,
    lock,
    listItems,
    getItem,
    getPassword,
    getTotp,
    copyPassword,
    copyUsername,
    copyTotp,
    listFolders,
    sync,
    loadSettings,
    saveSettings,
    clearCurrentItem,
    clearError,
  };
}
