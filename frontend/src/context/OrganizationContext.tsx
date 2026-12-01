import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { useApi } from '@/hooks/useApi';
import { api } from '@/services/api';
import type { Organization } from '@/types';

interface OrgState {
  org: Organization | undefined;
  loading: boolean;
  /** Reload organisation details (e.g. after the admin changes the logo). */
  refresh: () => void;
}

const OrganizationContext = createContext<OrgState>({ org: undefined, loading: true, refresh: () => undefined });

/**
 * Use the uploaded logo as the browser tab icon on every page — website and admin panel —
 * and as the home-screen icon. Without a logo the default heart icon from index.html stays.
 */
function useLogoFavicon(logoUrl: string | null) {
  useEffect(() => {
    if (!logoUrl) return;
    for (const rel of ['icon', 'apple-touch-icon']) {
      const link = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
      if (!link) continue;
      link.href = logoUrl;
      if (rel === 'icon') link.type = logoUrl.toLowerCase().split('?')[0].endsWith('.svg') ? 'image/svg+xml' : 'image/png';
    }
  }, [logoUrl]);
}

/** Loads organisation details once and shares them (header logo, footer, contact, SEO, donate page…). */
export function OrganizationProvider({ children }: { children: ReactNode }) {
  const { data, loading, refetch } = useApi('organization', api.organization);
  useLogoFavicon(data?.logoUrl ?? null);
  return <OrganizationContext.Provider value={{ org: data, loading, refresh: refetch }}>{children}</OrganizationContext.Provider>;
}

export const useOrganization = () => useContext(OrganizationContext);

/** Shown only until the organisation details have loaded. */
export const DEFAULT_SITE_NAME = 'Golden Hours Trust';
/** Placeholder written into built-in texts (SEO descriptions, fallbacks); replaced with the real name at runtime. */
export const TEMPLATE_SITE_NAME = 'Golden Heart Trust';

/** The website / organisation name, as set in Admin → About Us & Organisation → Organisation name. */
export function useSiteName() {
  const name = useContext(OrganizationContext).org?.name?.trim();
  return name || DEFAULT_SITE_NAME;
}
