import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { SITE_URL } from '@/utils';

export interface Crumb {
  label: string;
  to?: string;
}

/** Visible breadcrumb trail + BreadcrumbList structured data. */
export function Breadcrumbs({ items, light = true }: { items: Crumb[]; light?: boolean }) {
  const all: Crumb[] = [{ label: 'Home', to: '/' }, ...items];
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: all.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.label,
      ...(c.to ? { item: `${SITE_URL}${c.to}` } : {}),
    })),
  };
  return (
    <nav aria-label="Breadcrumb">
      <ol className={`flex flex-wrap items-center gap-1.5 text-sm ${light ? 'text-white/70' : 'text-muted'}`}>
        {all.map((c, i) => (
          <li key={i} className="flex items-center gap-1.5">
            {i > 0 && <ChevronRight aria-hidden className="h-3.5 w-3.5 opacity-60" />}
            {c.to && i < all.length - 1 ? (
              <Link to={c.to} className={`transition-colors ${light ? 'hover:text-gold' : 'hover:text-forest'}`}>
                {c.label}
              </Link>
            ) : (
              <span aria-current="page" className={light ? 'text-white' : 'text-forest'}>
                {c.label}
              </span>
            )}
          </li>
        ))}
      </ol>
      <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
    </nav>
  );
}
