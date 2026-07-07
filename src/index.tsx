import { FC, useEffect } from 'react';
import {
  definePlugin,
  staticClasses,
  PanelSection,
  PanelSectionRow,
  Field,
  Spinner,
  ButtonItem,
} from '@decky/ui';
import { FaLock, FaLockOpen } from 'react-icons/fa';

import { useBitwarden } from './hooks/useBitwarden';
import { LoginView } from './components/LoginView';
import { VaultView } from './components/VaultView';
import { SettingsView } from './components/SettingsView';
import { ItemDetail } from './components/ItemDetail';
import { useAutoLock } from './hooks/useAutoLock';

const Content: FC = () => {
  const bw = useBitwarden();
  useAutoLock(); // handle session timeouts

  useEffect(() => {
    // Attempt init once on mount
    bw.init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (bw.vaultStatus === 'checking') {
    return (
      <PanelSection>
        <PanelSectionRow>
          <div style={{ display: 'flex', justifyContent: 'center', padding: '20px' }}>
            <Spinner />
          </div>
        </PanelSectionRow>
      </PanelSection>
    );
  }

  if (bw.vaultStatus === 'cli_missing') {
    return (
      <PanelSection title="Falta Bitwarden CLI">
        <PanelSectionRow>
          <Field>
            No se ha detectado el ejecutable 'bw'.
            Instala el CLI en '/home/deck/.local/bin/bw' o pulsa este botón.
          </Field>
        </PanelSectionRow>
        <PanelSectionRow>
          <ButtonItem onClick={bw.generateDesktopScript} disabled={bw.loading}>
            {bw.loading ? <Spinner width={16} height={16} /> : 'Generar Script Instalador'}
          </ButtonItem>
        </PanelSectionRow>
        {bw.scriptGenerated && (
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
  }

  if (bw.vaultStatus === 'unauthenticated' || bw.vaultStatus === 'locked') {
    return (
      <LoginView
        settings={bw.settings}
        loading={bw.loading}
        error={bw.error}
        vaultStatus={bw.vaultStatus}
        onLogin={bw.login}
        onUnlock={bw.unlock}
      />
    );
  }

  if (bw.vaultStatus === 'unlocked') {
    if (bw.currentItem) {
      return (
        <ItemDetail
          item={bw.currentItem}
          notification={bw.notification}
          loading={bw.loading}
          onBack={bw.clearCurrentItem}
          onCopyPassword={bw.copyPassword}
          onCopyUsername={bw.copyUsername}
          onCopyTotp={bw.copyTotp}
          onGetPassword={bw.getPassword}
          onGetTotp={bw.getTotp}
        />
      );
    }

    return (
      <>
        <VaultView
          items={bw.items}
          folders={bw.folders}
          loading={bw.loading}
          notification={bw.notification}
          onSearch={bw.listItems}
          onSelectItem={bw.getItem}
          onSync={bw.sync}
          onLock={bw.lock}
          onOpenSettings={() => {}} // TODO: implement settings routing
        />
        <SettingsView
          settings={bw.settings}
          loading={bw.loading}
          cliInstalled={true}
          scriptGenerated={bw.scriptGenerated}
          onSave={bw.saveSettings}
          onLogout={async () => { await bw.lock(); }}
          onBack={() => {}}
          onGenerateScript={bw.generateDesktopScript}
        />
      </>
    );
  }

  return null;
};

export default definePlugin((serverApi: any) => {
  // Optional: you can expose serverApi globally if needed
  return {
    title: <div className={staticClasses.Title}>Bitwarden</div>,
    content: <Content />,
    icon: <FaLock />,
    onDismount() {},
  };
});
