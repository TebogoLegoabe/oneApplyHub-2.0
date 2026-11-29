import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * Filters kept in the URL query string, so links can be shared and survive refreshes and
 * back/forward. `defaults` (a module-level constant) lists every key with its default value;
 * defaults are left out of the URL. Any change other than `page` returns to the first page.
 */
export const useQueryFilters = (defaults) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const defaultsRef = useRef(defaults);

  const values = useMemo(() => Object.fromEntries(
    Object.entries(defaultsRef.current).map(([key, fallback]) => [key, searchParams.get(key) ?? fallback]),
  ), [searchParams]);

  const update = useCallback((patch) => {
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      Object.entries(patch).forEach(([key, value]) => {
        if (value == null || value === '' || String(value) === String(defaultsRef.current[key])) next.delete(key);
        else next.set(key, String(value));
      });
      if (!('page' in patch)) next.delete('page');
      return next;
    }, { replace: true });
  }, [setSearchParams]);

  return [values, update];
};

/**
 * A search box that commits to the URL after a pause. It only takes the committed value back
 * when that really differs, so a trailing space the student is still typing isn't wiped.
 */
export const useDebouncedSearch = (value, commit, delay = 400) => {
  const [draft, setDraft] = useState(value);
  const timer = useRef(null);
  const commitRef = useRef(commit);
  commitRef.current = commit;

  useEffect(() => { setDraft((current) => (current.trim() === value ? current : value)); }, [value]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const change = useCallback((next) => {
    setDraft(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => commitRef.current(next.trim()), delay);
  }, [delay]);
  const reset = useCallback(() => { clearTimeout(timer.current); setDraft(''); }, []);

  return [draft, change, reset];
};
