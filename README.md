# 🔐 Bitwarden Vault for Steam Deck

Access your Bitwarden password vault directly from Steam Deck Gaming Mode via [Decky Loader](https://github.com/SteamDeckHomebrew/decky-loader).

## Features

- 🔍 **Search your vault** — Quickly find logins, notes, and cards by name or URI
- 📋 **Copy credentials** — Copy usernames, passwords, and TOTP codes to clipboard with one tap
- 🏠 **Self-hosted support** — Works with both Bitwarden Cloud and self-hosted servers (Vaultwarden)
- ⏱️ **Auto-lock** — Configurable auto-lock timer clears your session after inactivity (default: 5 minutes)
- 🔑 **TOTP codes** — View and copy two-factor authentication codes directly from the plugin
- 🗂️ **Browse by folder** — Navigate your vault organized by folders
- 🎮 **Native Steam Deck UI** — Designed to feel like a native Gaming Mode feature

## Prerequisites

- Steam Deck (or Linux PC running Steam in Gaming Mode)
- [Decky Loader](https://github.com/SteamDeckHomebrew/decky-loader) installed
- A [Bitwarden](https://bitwarden.com/) account (Cloud or self-hosted)

## Installation

### Via Decky Plugin Store (Recommended)

1. Open the Quick Access Menu in Gaming Mode
2. Navigate to the Decky plugin store (🛒 icon)
3. Search for **"Bitwarden Vault"**
4. Click **Install**

### Manual Installation

1. Download the latest release from the [Releases](https://github.com/marc/decky-bitwarden/releases) page
2. Extract the archive to `~/homebrew/plugins/decky-bitwarden/`
3. Restart Decky Loader (or reboot your Steam Deck)

```bash
# Example manual install
mkdir -p ~/homebrew/plugins/decky-bitwarden
cp -r ./decky-bitwarden/* ~/homebrew/plugins/decky-bitwarden/
```

## How It Works

This plugin uses the official [Bitwarden CLI](https://bitwarden.com/help/cli/) (`bw`) under the hood to communicate with your vault. The CLI binary is bundled with the plugin and runs locally on your Steam Deck.

**Architecture:**

```
Steam Deck UI (React) ←→ Python Backend ←→ Bitwarden CLI (bw) ←→ Bitwarden Server
```

1. The **frontend** (TypeScript/React) renders the UI inside Decky's Quick Access panel
2. The **backend** (Python) manages the Bitwarden CLI subprocess, session state, and settings
3. The **Bitwarden CLI** handles all encryption, authentication, and server communication

## Security

Security is a top priority for this plugin:

- 🔒 **Master password is never stored** — It is used only to unlock your vault and is immediately discarded
- 🧠 **Session key in memory only** — The session key is held in the Python process memory and never written to disk
- ⏱️ **Auto-lock** — Your vault automatically locks after a configurable period of inactivity (default: 5 minutes)
- 🔐 **No plaintext secrets on disk** — All vault data is decrypted on-the-fly and never cached
- 🛡️ **Root flag** — The plugin runs with root privileges only because the Bitwarden CLI requires it for secure keyring access on SteamOS

## Building from Source

### Requirements

- [Node.js](https://nodejs.org/) 18+
- [pnpm](https://pnpm.io/) package manager

### Build Steps

```bash
# Clone the repository
git clone https://github.com/marc/decky-bitwarden.git
cd decky-bitwarden

# Install dependencies
pnpm install

# Build the plugin
pnpm run build
```

The built plugin will be in the `dist/` directory. Copy the entire project folder to `~/homebrew/plugins/decky-bitwarden/` on your Steam Deck.

### Development

```bash
# Watch mode for development (auto-rebuilds on file changes)
pnpm run watch
```

For a full development setup, refer to the [Decky Loader Plugin Development Wiki](https://wiki.deckbrew.xyz/en/loader-dev/development).

## Configuration

Open the plugin settings from the Decky Quick Access panel:

| Setting | Description | Default |
|---------|-------------|---------|
| Server URL | Your Bitwarden/Vaultwarden server URL | *(Bitwarden Cloud)* |
| Email | Your Bitwarden account email | — |
| Auto-lock | Minutes of inactivity before vault locks | 5 minutes |

## Troubleshooting

- **"Bitwarden CLI not found"** — The CLI binary should be bundled in the `bin/` directory. Re-install the plugin.
- **"Login failed"** — Verify your email and master password. For self-hosted servers, check the server URL.
- **Vault not syncing** — Try locking and unlocking your vault to force a fresh sync.

## License

This project is licensed under the [GNU General Public License v2.0](https://www.gnu.org/licenses/old-licenses/gpl-2.0.en.html) — see the [LICENSE](LICENSE) file for details.

## Credits

- [Decky Loader](https://github.com/SteamDeckHomebrew/decky-loader) — Plugin framework for Steam Deck
- [Bitwarden](https://bitwarden.com/) — Open-source password manager
- [Bitwarden CLI](https://github.com/bitwarden/clients) — Command-line interface for Bitwarden
