import { useState, useEffect, useRef, FC } from 'react';
import { TextField } from '@decky/ui';

interface SearchBarProps {
  onSearch: (query: string) => void;
  placeholder?: string;
}

/**
 * Debounced search field.  Waits 300ms after the last keystroke before
 * invoking `onSearch` so we don't hammer the backend on every character.
 */
export const SearchBar: FC<SearchBarProps> = ({
  onSearch,
  placeholder = '🔍  Search vault…',
}) => {
  const [value, setValue] = useState('');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);

    timerRef.current = setTimeout(() => {
      onSearch(value);
    }, 300);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [value, onSearch]);

  return (
    <TextField
      label="Search"
      bShowClearAction
      value={value}
      placeholder={placeholder}
      onChange={(e) => setValue(e.target.value)}
    />
  );
};
