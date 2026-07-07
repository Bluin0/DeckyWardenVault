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
  try {
    const result = await call<[string], BackendResponse>('copy_to_clipboard', text);
    return result?.success === true;
  } catch (err) {
    console.error('[decky-bitwarden] copyToClipboard failed:', err);
    return false;
  }
}
