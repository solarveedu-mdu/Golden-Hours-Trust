import { useLocation } from 'react-router-dom';
import { SITE_URL } from '@/utils';
import { DEFAULT_SITE_NAME, useOrganization } from '@/context/OrganizationContext';

interface SeoProps {
  title: string;
  description: string;
  image?: string;
  type?: 'website' | 'article';
  noindex?: boolean;
  /** Optional JSON-LD object(s) for this page. */
  jsonLd?: object | object[];
}

/**
 * Per-page SEO. React 19 hoists <title>, <meta> and <link> elements into <head> automatically.
 * The site name comes from Admin → About Us & Organisation, so renaming the organisation there
 * updates every page title and description.
 */
export function Seo({ title, description, image = '/og-image.jpg', type = 'website', noindex, jsonLd }: SeoProps) {
  const { pathname } = useLocation();
  const { org } = useOrganization();
  const SITE_NAME = org?.name?.trim() || DEFAULT_SITE_NAME;
  // Admin → SEO Settings overrides (by exact path) take precedence over page defaults.
  const override = org?.seo?.[pathname];
  if (override) {
    title = override.title;
    description = override.description;
    image = override.ogImage ?? image;
    noindex = noindex || override.noindex;
  }
  // Page defaults are written with the default name; show the admin-set name instead.
  const rename = (s: string) => (SITE_NAME === DEFAULT_SITE_NAME ? s : s.split(DEFAULT_SITE_NAME).join(SITE_NAME));
  title = rename(title);
  description = rename(description);
  if (jsonLd) jsonLd = JSON.parse(rename(JSON.stringify(jsonLd))) as object | object[];
  const url = `${SITE_URL}${pathname === '/' ? '' : pathname}`;
  const fullTitle =
    title === SITE_NAME ? `${SITE_NAME} — Together, We Can Make a Difference` : title.includes(SITE_NAME) ? title : `${title} | ${SITE_NAME}`;
  const img = image.startsWith('http') ? image : `${SITE_URL}${image}`;

  return (
    <>
      <title>{fullTitle}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={url || '/'} />
      {noindex && <meta name="robots" content="noindex, nofollow" />}

      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:type" content={type} />
      <meta property="og:url" content={url} />
      <meta property="og:image" content={img} />
      <meta property="og:locale" content="en_IN" />

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={img} />

      {jsonLd && <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>}
    </>
  );
}
