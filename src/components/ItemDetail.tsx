import { useState, useEffect, useRef, FC } from 'react';
import {
  PanelSection,
  PanelSectionRow,
  ButtonItem,
  Field,
  Focusable,
  DialogButton,
} from '@decky/ui';
import type { VaultItemDetail as VaultItemDetailType } from '../types/bitwarden';
import type { Notification } from '../hooks/useBitwarden';

interface ItemDetailProps {
  item: VaultItemDetailType;
  notification: Notification | null;
  onCopyPassword: (id: string) => void;
  onCopyUsername: (username: string) => void;
  onCopyTotp: (id: string) => void;
  onGetPassword: (id: string) => Promise<string | null>;
  onBack: () => void;
}

/** Floating toast (same as in VaultView, kept local for self-containment). */
const Toast: FC<{ notification: Notification | null }> = ({ notification }) => {
  if (!notification) return null;
  const bg = notification.type === 'success' ? '#1a9f4a' : '#c0392b';
  return (
    <div
      style={{
        position: 'fixed',
        bottom: '60px',
        left: '50%',
        transform: 'translateX(-50%)',
        background: bg,
        color: '#fff',
        padding: '8px 20px',
        borderRadius: '8px',
        fontSize: '0.9em',
        zIndex: 9999,
        pointerEvents: 'none',
        boxShadow: '0 4px 12px rgba(0,0,0,0.4)',
      }}
    >
      {notification.message}
    </div>
  );
};

export const ItemDetail: FC<ItemDetailProps> = ({
  item,
  notification,
  onCopyPassword,
  onCopyUsername,
  onCopyTotp,
  onGetPassword,
  onBack,
}) => {
  const [revealedPassword, setRevealedPassword] = useState<string | null>(null);
  const revealTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Clean up reveal timer on unmount.
  useEffect(() => {
    return () => {
      if (revealTimer.current) clearTimeout(revealTimer.current);
    };
  }, []);

  const handleRevealPassword = async () => {
    if (revealedPassword) {
      // Already revealed — hide immediately.
      setRevealedPassword(null);
      if (revealTimer.current) clearTimeout(revealTimer.current);
      return;
    }

    const pw = await onGetPassword(item.id);
    if (pw) {
      setRevealedPassword(pw);
      revealTimer.current = setTimeout(() => setRevealedPassword(null), 5000);
    }
  };

  return (
    <>
      <Toast notification={notification} />

      <PanelSection title={item.name}>
        {/* ---- Back button ---- */}
        <PanelSectionRow>
          <ButtonItem layout="below" onClick={onBack}>
            ← Back
          </ButtonItem>
        </PanelSectionRow>

        {/* ---- Username ---- */}
        {item.username && (
          <PanelSectionRow>
            <Field label="Username" bottomSeparator="standard">
              <Focusable
                style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                onActivate={() => {}}
              >
                <span style={{ flex: 1, wordBreak: 'break-all' }}>
                  {item.username}
                </span>
                <DialogButton
                  style={{ minWidth: 'auto', padding: '4px 10px' }}
                  onClick={() => onCopyUsername(item.username!)}
                >
                  📋
                </DialogButton>
              </Focusable>
            </Field>
          </PanelSectionRow>
        )}

        {/* ---- Password ---- */}
        <PanelSectionRow>
          <Field label="Password" bottomSeparator="standard">
            <Focusable
              style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
              onActivate={() => {}}
            >
              <span
                style={{
                  flex: 1,
                  fontFamily: 'monospace',
                  letterSpacing: revealedPassword ? '0' : '2px',
                  wordBreak: 'break-all',
                }}
              >
                {revealedPassword ?? '••••••••••••'}
              </span>
              <DialogButton
                style={{ minWidth: 'auto', padding: '4px 10px' }}
                onClick={handleRevealPassword}
              >
                {revealedPassword ? '🙈' : '👁️'}
              </DialogButton>
              <DialogButton
                style={{ minWidth: 'auto', padding: '4px 10px' }}
                onClick={() => onCopyPassword(item.id)}
              >
                📋
              </DialogButton>
            </Focusable>
          </Field>
        </PanelSectionRow>

        {/* ---- URI ---- */}
        {item.uri && (
          <PanelSectionRow>
            <Field label="URI" bottomSeparator="standard">
              <span style={{ wordBreak: 'break-all', opacity: 0.85 }}>
                {item.uri}
              </span>
            </Field>
          </PanelSectionRow>
        )}

        {/* ---- TOTP ---- */}
        {item.hasTotp && (
          <PanelSectionRow>
            <Field label="TOTP" bottomSeparator="standard">
              <DialogButton
                style={{ minWidth: 'auto', padding: '4px 14px' }}
                onClick={() => onCopyTotp(item.id)}
              >
                📋  Copy TOTP
              </DialogButton>
            </Field>
          </PanelSectionRow>
        )}

        {/* ---- Notes ---- */}
        {item.notes && (
          <PanelSectionRow>
            <Field label="Notes" bottomSeparator="standard">
              <span
                style={{
                  whiteSpace: 'pre-wrap',
                  opacity: 0.85,
                  fontSize: '0.9em',
                  maxHeight: '120px',
                  overflowY: 'auto',
                  display: 'block',
                }}
              >
                {item.notes}
              </span>
            </Field>
          </PanelSectionRow>
        )}

        {/* ---- Custom fields ---- */}
        {item.fields && item.fields.length > 0 && (
          <>
            {item.fields.map((field, idx) => (
              <PanelSectionRow key={idx}>
                <Field label={field.name} bottomSeparator="standard">
                  <span style={{ wordBreak: 'break-all' }}>
                    {field.type === 1 ? '••••••••' : field.value}
                  </span>
                </Field>
              </PanelSectionRow>
            ))}
          </>
        )}
      </PanelSection>
    </>
  );
};
