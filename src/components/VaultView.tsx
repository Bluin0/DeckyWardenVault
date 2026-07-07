import { useState, useCallback, FC } from 'react';
import {
  PanelSection,
  PanelSectionRow,
  ButtonItem,
  Field,
  Dropdown,
  Focusable,
  Spinner,
} from '@decky/ui';
import type { VaultItem, VaultFolder } from '../types/bitwarden';
import type { Notification } from '../hooks/useBitwarden';
import { SearchBar } from './SearchBar';

interface VaultViewProps {
  items: VaultItem[];
  folders: VaultFolder[];
  loading: boolean;
  notification: Notification | null;
  onSearch: (query: string, folderId?: string | null) => void;
  onSelectItem: (id: string) => void;
  onSync: () => void;
  onLock: () => void;
  onOpenSettings: () => void;
}

/** Floating toast notification. */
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
        animation: 'fadeIn 0.2s ease-out',
      }}
    >
      {notification.message}
    </div>
  );
};

export const VaultView: FC<VaultViewProps> = ({
  items,
  folders,
  loading,
  notification,
  onSearch,
  onSelectItem,
  onSync,
  onLock,
  onOpenSettings,
}) => {
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null);

  const folderOptions = [
    { data: null, label: 'All Folders' },
    ...folders.map((f) => ({ data: f.id, label: f.name })),
  ];

  const handleFolderChange = useCallback(
    (option: { data: string | null }) => {
      setSelectedFolder(option.data);
      onSearch('', option.data);
    },
    [onSearch],
  );

  const handleSearch = useCallback(
    (query: string) => {
      onSearch(query, selectedFolder);
    },
    [onSearch, selectedFolder],
  );

  return (
    <>
      <Toast notification={notification} />

      <PanelSection title="Vault">
        {/* ---- Search ---- */}
        <PanelSectionRow>
          <SearchBar onSearch={handleSearch} />
        </PanelSectionRow>

        {/* ---- Folder filter ---- */}
        {folders.length > 0 && (
          <PanelSectionRow>
            <Dropdown
              rgOptions={folderOptions}
              selectedOption={selectedFolder}
              onChange={handleFolderChange}
              strDefaultLabel="All Folders"
            />
          </PanelSectionRow>
        )}

        {/* ---- Item list ---- */}
        {loading ? (
          <PanelSectionRow>
            <Field label="">
              <Spinner width={24} height={24} />
            </Field>
          </PanelSectionRow>
        ) : items.length === 0 ? (
          <PanelSectionRow>
            <Field label="" bottomSeparator="none">
              <span style={{ opacity: 0.6, fontStyle: 'italic' }}>
                No items found
              </span>
            </Field>
          </PanelSectionRow>
        ) : (
          <Focusable
            style={{ maxHeight: '360px', overflowY: 'auto' }}
            onActivate={() => {}}
          >
            {items.map((item) => (
              <PanelSectionRow key={item.id}>
                <ButtonItem
                  layout="below"
                  description={
                    item.username ? (
                      <div
                        style={{
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          maxWidth: '100%',
                        }}
                      >
                        {item.username}
                      </div>
                    ) : undefined
                  }
                  onClick={() => onSelectItem(item.id)}
                >
                  <div
                    style={{
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      maxWidth: '100%',
                    }}
                  >
                    {item.name}
                  </div>
                </ButtonItem>
              </PanelSectionRow>
            ))}
          </Focusable>
        )}
      </PanelSection>

      {/* ---- Actions row ---- */}
      <PanelSection title="Actions">
        <PanelSectionRow>
          <ButtonItem layout="below" disabled={loading} onClick={onSync}>
            {loading ? <Spinner width={16} height={16} /> : '🔄  Sync Vault'}
          </ButtonItem>
        </PanelSectionRow>

        <PanelSectionRow>
          <ButtonItem layout="below" onClick={onLock}>
            🔒  Lock Vault
          </ButtonItem>
        </PanelSectionRow>

        <PanelSectionRow>
          <ButtonItem layout="below" onClick={onOpenSettings}>
            ⚙️  Settings
          </ButtonItem>
        </PanelSectionRow>
      </PanelSection>
    </>
  );
};
