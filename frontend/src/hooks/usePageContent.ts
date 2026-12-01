import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useApi } from './useApi';
import { api, type PageSectionContent } from '@/services/api';

/** True when the URL has ?preview=1 (admins previewing unpublished CMS content). */
export function usePreviewMode() {
  const [params] = useSearchParams();
  return params.get('preview') === '1';
}

/**
 * CMS content for a public page. Returns a lookup by section key plus the ordered list.
 * Components fall back to their built-in copy when a field is empty or the API is unavailable.
 */
export function usePageContent(page: string | null) {
  const preview = usePreviewMode();
  const { data, loading } = useApi(page ? `page:${page}:${preview ? 'preview' : 'live'}` : null, () => api.page(page!, preview));
  return useMemo(() => {
    const sections = data?.sections ?? [];
    const byKey = new Map<string, PageSectionContent>(sections.map((s) => [s.key, s]));
    return { sections, get: (key: string) => byKey.get(key), loaded: Boolean(data), loading, preview: Boolean(data?.preview) };
  }, [data, loading]);
}
