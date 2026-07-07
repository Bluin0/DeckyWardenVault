import { useState, FC } from 'react';
import {
  PanelSection,
  PanelSectionRow,
  ButtonItem,
  TextField,
  ToggleField,
  Spinner,
  Field,
} from '@decky/ui';
import type { PluginSettings } from '../types/bitwarden';

interface LoginViewProps {
  settings: PluginSettings;
  loading: boolean;
  error: string | null;
  vaultStatus: 'unauthenticated' | 'locked';
  onLogin: (email: string, password: string, serverUrl?: string) => Promise<void>;
  onUnlock: (password: string) => Promise<void>;
}

export const LoginView: FC<LoginViewProps> = ({
  settings,
  loading,
  error,
  vaultStatus,
  onLogin,
  onUnlock,
}) => {
  const [selfHosted, setSelfHosted] = useState(
    settings.last_server_type === 'selfhosted',
  );
  const [serverUrl, setServerUrl] = useState(settings.server_url);
  const [email, setEmail] = useState(settings.email);
  const [password, setPassword] = useState('');

  const isLocked = vaultStatus === 'locked';

  const handleSubmit = async () => {
    if (!password) return;
    if (isLocked) {
      await onUnlock(password);
    } else {
      if (!email) return;
      await onLogin(email, password, selfHosted ? serverUrl : undefined);
    }
  };

  return (
    <PanelSection title={isLocked ? "Unlock Vault" : "Bitwarden Login"}>
      {/* ---------- server toggle (only for login) ---------- */}
      {!isLocked && (
        <PanelSectionRow>
          <ToggleField
            label="Self-hosted server"
            checked={selfHosted}
            onChange={(val) => setSelfHosted(val)}
          />
        </PanelSectionRow>
      )}

      {!isLocked && selfHosted && (
        <PanelSectionRow>
          <TextField
            label="Server URL"
            value={serverUrl}
            placeholder="https://vault.example.com"
            onChange={(e) => setServerUrl(e.target.value)}
          />
        </PanelSectionRow>
      )}

      {/* ---------- credentials ---------- */}
      {!isLocked && (
        <PanelSectionRow>
          <TextField
            label="Email"
            value={email}
            placeholder="user@example.com"
            onChange={(e) => setEmail(e.target.value)}
          />
        </PanelSectionRow>
      )}

      <PanelSectionRow>
        <TextField
          label="Master Password"
          value={password}
          placeholder="Password"
          onChange={(e) => setPassword(e.target.value)}
        />
      </PanelSectionRow>

      {/* ---------- error ---------- */}
      {error && (
        <PanelSectionRow>
          <Field label="Error" bottomSeparator="none">
            <span style={{ color: '#ff4444', fontSize: '0.85em' }}>{error}</span>
          </Field>
        </PanelSectionRow>
      )}

      {/* ---------- login/unlock button ---------- */}
      <PanelSectionRow>
        <ButtonItem
          layout="below"
          disabled={loading || !password || (!isLocked && !email)}
          onClick={handleSubmit}
        >
          {loading ? <Spinner width={16} height={16} /> : (isLocked ? 'Unlock' : 'Log In')}
        </ButtonItem>
      </PanelSectionRow>
    </PanelSection>
  );
};
