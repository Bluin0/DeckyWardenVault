import { useEffect, useRef, useCallback } from 'react';

/**
 * Hook that automatically locks the vault after a period of inactivity.
 *
 * @param lockTimeoutMinutes  Idle minutes before the vault locks (0 = disabled).
 * @param onLock              Callback invoked when the timeout expires.
 * @returns `resetTimer` — call this on meaningful user interactions to restart the countdown.
 */
export function useAutoLock(
  lockTimeoutMinutes: number,
  onLock: () => void,
): { resetTimer: () => void } {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onLockRef = useRef(onLock);

  // Keep callback ref up-to-date without re-running the effect.
  useEffect(() => {
    onLockRef.current = onLock;
  }, [onLock]);

  const clearExistingTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const startTimer = useCallback(() => {
    clearExistingTimer();
    if (lockTimeoutMinutes <= 0) return;

    timerRef.current = setTimeout(() => {
      console.log('[decky-bitwarden] Auto-lock timeout reached, locking vault.');
      onLockRef.current();
    }, lockTimeoutMinutes * 60 * 1000);
  }, [lockTimeoutMinutes, clearExistingTimer]);

  /** Call this on user interactions to restart the countdown. */
  const resetTimer = useCallback(() => {
    startTimer();
  }, [startTimer]);

  // Start/restart the timer when the timeout setting changes.
  useEffect(() => {
    startTimer();
    return clearExistingTimer;
  }, [startTimer, clearExistingTimer]);

  // Listen for global interaction events to auto-reset.
  useEffect(() => {
    if (lockTimeoutMinutes <= 0) return;

    const handler = () => resetTimer();
    const events: Array<keyof WindowEventMap> = [
      'pointerdown',
      'keydown',
      'gamepadconnected',
    ];

    events.forEach((evt) => window.addEventListener(evt, handler, { passive: true }));
    return () => {
      events.forEach((evt) => window.removeEventListener(evt, handler));
    };
  }, [lockTimeoutMinutes, resetTimer]);

  return { resetTimer };
}
