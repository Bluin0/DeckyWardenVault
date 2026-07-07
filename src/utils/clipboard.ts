import { call } from '@decky/api';
import type { BackendResponse } from '../types/bitwarden';

/**
 * Copy text to the system clipboard via the Python backend.
 *
 * We go through the backend because the Steam Deck's embedded Chromium
 * doesn't reliably expose navigator.clipboard in the plugin context.
 *
 * @returns `true` if the backend confirmed the copy succeeded.
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  // 1. Try Steam's native internal clipboard API first
  try {
    const SteamClient = (window as any).SteamClient;
    if (SteamClient?.System?.Clipboard?.SetTextToClipboard) {
      SteamClient.System.Clipboard.SetTextToClipboard(text);
      return true;
    }
  } catch (e) {
    console.warn('[decky-bitwarden] SteamClient clipboard failed:', e);
  }

  // 2. Try the browser's native clipboard API
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) {
    console.warn('[decky-bitwarden] navigator.clipboard failed, falling back to backend:', e);
  }

  // Fallback to backend wl-copy
  try {
    const result = await call<{ text: string }, BackendResponse>('copy_to_clipboard', { text });
    return result?.success === true;
  } catch (err) {
    console.error('[decky-bitwarden] copyToClipboard backend failed:', err);
    return false;
  }
}
