import { createContext, useContext } from 'react';
import type { PageSectionContent } from '@/services/api';

/**
 * Homepage CMS content, provided by HomePage. Sections read their editable heading/text/image
 * with useHomeSection(key) and fall back to built-in copy when empty. Used outside the homepage
 * (e.g. CTAs on the About page) the hook returns undefined, so defaults apply there too.
 */
export const HomeContentContext = createContext<Map<string, PageSectionContent> | null>(null);

export const useHomeSection = (key: string) => useContext(HomeContentContext)?.get(key);
