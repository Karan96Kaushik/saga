import { useCallback, useState } from 'react';

function read(key: string, fallback: boolean): boolean {
  try {
    const value = window.localStorage.getItem(key);
    return value === null ? fallback : value === '1';
  } catch {
    return fallback;
  }
}

/** A boolean UI preference kept in localStorage, so a collapsed panel stays collapsed across reloads. */
export function useStoredToggle(key: string, fallback = false): [boolean, (next: boolean | ((current: boolean) => boolean)) => void] {
  const [value, setValue] = useState(() => (typeof window === 'undefined' ? fallback : read(key, fallback)));

  const update = useCallback(
    (next: boolean | ((current: boolean) => boolean)) => {
      setValue((current) => {
        const resolved = typeof next === 'function' ? next(current) : next;
        try {
          window.localStorage.setItem(key, resolved ? '1' : '0');
        } catch {
          // Private mode or storage full: the toggle still works for this visit.
        }
        return resolved;
      });
    },
    [key],
  );

  return [value, update];
}
