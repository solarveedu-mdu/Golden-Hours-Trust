import { useCallback, useEffect, useRef, useState } from 'react';
import type { ApiResponse } from '@/types';

// Small in-memory cache so navigating back and forth feels instant.
const cache = new Map<string, { at: number; value: unknown }>();
const TTL = 2 * 60 * 1000;

// Public, non-preview responses are also kept in localStorage so a page refresh renders the
// last known content immediately (stale-while-revalidate) instead of waiting for the API.
const STORE_PREFIX = 'ght:api:';
const STORE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;
// Never persist admin previews or donor receipts (personal data).
const persistable = (key: string) => !key.includes('preview') && !key.startsWith('admin') && !key.startsWith('receipt');

function readStored(key: string): { at: number; value: unknown } | undefined {
  if (!persistable(key)) return undefined;
  try {
    const raw = localStorage.getItem(STORE_PREFIX + key);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as { at: number; value: unknown };
    if (Date.now() - parsed.at > STORE_MAX_AGE) return undefined;
    // Mark as stale (at: 0) so it is shown instantly but refreshed in the background.
    const entry = { at: 0, value: parsed.value };
    cache.set(key, entry);
    return entry;
  } catch {
    return undefined;
  }
}

function writeStored(key: string, value: unknown) {
  if (!persistable(key)) return;
  try {
    localStorage.setItem(STORE_PREFIX + key, JSON.stringify({ at: Date.now(), value }));
  } catch {
    /* quota exceeded / private mode — memory cache still works */
  }
}

/** Synchronous read of a cached response (memory or localStorage). */
export function peekCache<T>(key: string): T | undefined {
  return (cache.get(key) ?? readStored(key))?.value as T | undefined;
}

const inflight = new Map<string, Promise<unknown>>();

/**
 * Fetch a response into the cache ahead of time (e.g. the next page's CMS content when a link is
 * hovered), so the page renders with its content at once. Fresh cache hits are not refetched.
 */
export function prefetchApi<T>(key: string, fetcher: () => Promise<ApiResponse<T>>): Promise<T | undefined> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return Promise.resolve(hit.value as T);
  const running = inflight.get(key);
  if (running) return running as Promise<T | undefined>;
  const p = fetcher()
    .then((res) => {
      cache.set(key, { at: Date.now(), value: res.data });
      writeStored(key, res.data);
      return res.data;
    })
    .catch(() => peekCache<T>(key))
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

interface State<T> {
  data: T | undefined;
  loading: boolean;
  error: Error | null;
}

/**
 * Fetch data from the API with loading/error state, caching and race-condition safety.
 * @param key   unique cache key (include all parameters), or null to skip
 * @param fetcher returns the API envelope
 */
export function useApi<T>(key: string | null, fetcher: () => Promise<ApiResponse<T>>) {
  const cached = key ? ((cache.get(key) ?? readStored(key)) as { at: number; value: T } | undefined) : undefined;
  const [state, setState] = useState<State<T>>({
    data: cached?.value,
    loading: Boolean(key) && !cached,
    error: null,
  });
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    const hit = (cache.get(key) ?? readStored(key)) as { at: number; value: T } | undefined;
    if (hit && Date.now() - hit.at < TTL && nonce === 0) {
      setState({ data: hit.value, loading: false, error: null });
      return;
    }
    setState((s) => ({ data: hit?.value ?? (s.data as T | undefined), loading: !hit, error: null }));
    fetcherRef
      .current()
      .then((res) => {
        cache.set(key, { at: Date.now(), value: res.data });
        writeStored(key, res.data);
        if (!cancelled) setState({ data: res.data, loading: false, error: null });
      })
      .catch((error: Error) => {
        if (!cancelled) setState((s) => ({ data: s.data, loading: false, error }));
      });
    return () => {
      cancelled = true;
    };
  }, [key, nonce]);

  const refetch = useCallback(() => {
    if (key) cache.delete(key);
    setNonce((n) => n + 1);
  }, [key]);

  return { ...state, refetch };
}
