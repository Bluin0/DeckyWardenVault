/**
 * TypeScript interfaces for the Decky Bitwarden plugin.
 */

/** A vault item as returned from listing the vault. */
export interface VaultItem {
  id: string;
  name: string;
  username?: string;
  hasTotp: boolean;
  uri?: string;
  folderId?: string | null;
  type: number;
  notes?: string;
}

/** Extended vault item with custom fields, returned when viewing a single item. */
export interface VaultItemDetail extends VaultItem {
  fields?: Array<{
    name: string;
    value: string;
    /** 0 = Text, 1 = Hidden, 2 = Boolean, 3 = Linked */
    type: number;
  }>;
}

/** A vault folder. */
export interface VaultFolder {
  id: string;
  name: string;
}

/** Possible states of the vault / CLI. */
export type VaultStatus =
  | 'unauthenticated'
  | 'locked'
  | 'unlocked'
  | 'loading'
  | 'cli_missing';

/** Persisted plugin settings. */
export interface PluginSettings {
  server_url: string;
  email: string;
  auto_lock_minutes: number;
  last_server_type: 'cloud' | 'selfhosted';
}

/** Generic wrapper around every backend response. */
export interface BackendResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
}
