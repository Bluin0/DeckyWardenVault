import { useState, FC } from 'react';
import {
  PanelSection,
  PanelSectionRow,
  ButtonItem,
  TextField,
  SliderField,
  Field,
  Spinner,
} from '@decky/ui';
import type { PluginSettings } from '../types/bitwarden';

interface SettingsViewProps {
  settings: PluginSettings;
  loading: boolean;
  cliInstalled: boolean;
  scriptGenerated: boolean;
  onSave: (s: Partial<PluginSettings>) => Promise<void>;
  onLogout: () => void;
  onBack: () => void;
  onGenerateScript: () => Promise<void>;
}

export const SettingsView: FC<SettingsViewProps> = ({
  settings,
  loading,
  cliInstalled,
  scriptGenerated,
  onSave,
  onLogout,
  onBack,
  onGenerateScript,
}) => {
  const [serverUrl, setServerUrl] = useState(settings.server_url);
  const [autoLock, setAutoLock] = useState(settings.auto_lock_minutes);

  const handleSave = async () => {
    await onSave({
      server_url: serverUrl,
      auto_lock_minutes: autoLock,
    });
  };

  return (
    <PanelSection title="Settings">
      {/* ---- Back ---- */}
      <PanelSectionRow>
        <ButtonItem layout="below" onClick={onBack}>
          ← Back
        </ButtonItem>
      </PanelSectionRow>

      {/* ---- Server URL ---- */}
      <PanelSectionRow>
        <TextField
          label="Server URL"
          value={serverUrl}
          placeholder="https://vault.bitwarden.com"
          onChange={(e) => setServerUrl(e.target.value)}
        />
      </PanelSectionRow>

      {/* ---- Auto-lock ---- */}
      <PanelSectionRow>
        <SliderField
          label="Auto-lock (minutes)"
          value={autoLock}
          min={1}
          max={30}
          step={1}
          showValue
          onChange={(val) => setAutoLock(val)}
        />
      </PanelSectionRow>

      {/* ---- Save ---- */}
      <PanelSectionRow>
        <ButtonItem layout="below" disabled={loading} onClick={handleSave}>
          {loading ? <Spinner width={16} height={16} /> : '💾  Save Settings'}
        </ButtonItem>
      </PanelSectionRow>

      {/* ---- CLI status ---- */}
      <PanelSectionRow>
        <Field label="Bitwarden CLI" bottomSeparator="standard">
          <span
            style={{
              color: cliInstalled ? '#1a9f4a' : '#c0392b',
              fontWeight: 600,
            }}
          >
            {cliInstalled ? '✅ Installed' : '❌ Not installed'}
          </span>
        </Field>
      </PanelSectionRow>

      {/* ---- Logout ---- */}
      <PanelSectionRow>
        <ButtonItem
          layout="below"
          onClick={onLogout}
          style={{
            backgroundColor: 'rgba(192, 57, 43, 0.15)',
            color: '#e74c3c',
          }}
        >
          🚪  Log Out
        </ButtonItem>
      </PanelSectionRow>

      {/* ---- Generate Install Script ---- */}
      <PanelSectionRow>
        <ButtonItem
          layout="below"
          onClick={onGenerateScript}
          disabled={loading}
        >
          🛠️ Generate Installer Script
        </ButtonItem>
      </PanelSectionRow>
      {scriptGenerated && (
        <PanelSectionRow>
          <Field>
            <div style={{ fontSize: '0.9em', color: '#ccc' }}>
              1. Ve al modo Escritorio<br/>
              2. Haz click derecho sobre "Instalar_Bitwarden_CLI.sh" en tu escritorio<br/>
              3. Selecciona "Ejecutar en Konsole"<br/>
              4. Vuelve al modo Gaming
            </div>
          </Field>
        </PanelSectionRow>
      )}
    </PanelSection>
  );
};
