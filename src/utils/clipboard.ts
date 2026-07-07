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
  let copySuccess = false;

  try {
    // Use the proven input simulation method for gaming mode
    const tempInput = document.createElement('input');
    tempInput.value = text;
    tempInput.style.position = 'absolute';
    tempInput.style.left = '-9999px';
    document.body.appendChild(tempInput);

    // Focus and select the text
    tempInput.focus();
    tempInput.select();

    // Try copying using execCommand first (most reliable in gaming mode)
    try {
      if (document.execCommand('copy')) {
        copySuccess = true;
      }
    } catch (e) {
      // If execCommand fails, try navigator.clipboard as fallback
      try {
        if (navigator?.clipboard?.writeText) {
          await navigator.clipboard.writeText(text);
          copySuccess = true;
        }
      } catch (clipboardError) {
        console.error('[decky-bitwarden] Both copy methods failed:', e, clipboardError);
      }
    }

    // Clean up
    document.body.removeChild(tempInput);
    
    // SteamClient Fallback if both fail
    if (!copySuccess) {
      const SteamClient = (window as any).SteamClient;
      if (SteamClient?.System?.Clipboard?.SetTextToClipboard) {
        SteamClient.System.Clipboard.SetTextToClipboard(text);
        copySuccess = true;
      }
    }

  } catch (err) {
    console.error('[decky-bitwarden] copyToClipboard fatal error:', err);
  }

  // Fallback to backend wl-copy if everything in frontend failed
  if (!copySuccess) {
    try {
      const result = await call<{ text: string }, BackendResponse>('copy_to_clipboard', { text });
      copySuccess = result?.success === true;
    } catch (err) {
      console.error('[decky-bitwarden] copyToClipboard backend failed:', err);
    }
  }

  return copySuccess;
}
