import { memo, useEffect, useMemo, useState, type ReactNode } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { useDebounced } from '@/hooks';
import { cn } from '@/utils';
import { adminApi, type ListParams, type Page } from '../api';
import { Empty, Shimmer } from './ui';

export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** Server-side sort field (must be whitelisted by the API). */
  sortKey?: string;
  className?: string;
  /** How the column appears in the mobile card view. */
  mobile?: 'title' | 'subtitle' | 'meta' | 'hidden';
}

export interface FilterDef {
  key: string;
  label: string;
  options: { value: string; label: string }[];
}

interface Props<T> {
  /** Base query key; params are appended so each page/filter combination is cached. */
  queryKey: string;
  endpoint: string;
  columns: Column<T>[];
  filters?: FilterDef[];
  dateRange?: boolean;
  searchPlaceholder?: string;
  defaultSort?: { sort: string; order: 'asc' | 'desc' };
  extraParams?: ListParams;
  rowActions?: (row: T) => ReactNode;
  onRowClick?: (row: T) => void;
  toolbar?: (params: ListParams) => ReactNode;
  emptyTitle?: string;
  emptyAction?: ReactNode;
  pageSize?: number;
}

function DataTableInner<T extends { id: number }>({
  queryKey,
  endpoint,
  columns,
  filters = [],
  dateRange,
  searchPlaceholder = 'Search…',
  defaultSort,
  extraParams,
  rowActions,
  onRowClick,
  toolbar,
  emptyTitle = 'Nothing here yet',
  emptyAction,
  pageSize = 20,
}: Props<T>) {
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim(), 350);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState(defaultSort);
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  // Reset to page 1 whenever the result set changes.
  useEffect(() => setPage(1), [q, filterValues, from, to, sort]);

  const params: ListParams = useMemo(
    () => ({ page, pageSize, q, sort: sort?.sort, order: sort?.order, from, to, ...filterValues, ...extraParams }),
    [page, pageSize, q, sort, from, to, filterValues, extraParams],
  );

  const { data, isLoading, isFetching, isError, refetch } = useQuery({
    queryKey: [queryKey, 'list', params],
    queryFn: () => adminApi.list<T>(endpoint, params),
    placeholderData: keepPreviousData, // no flashing between pages
  });

  const toggleSort = (key: string) =>
    setSort((s) => (s?.sort === key ? { sort: key, order: s.order === 'asc' ? 'desc' : 'asc' } : { sort: key, order: 'desc' }));

  const title = columns.find((c) => c.mobile === 'title') ?? columns[0]!;
  const subtitle = columns.find((c) => c.mobile === 'subtitle');
  const metas = columns.filter((c) => c !== title && c !== subtitle && c.mobile !== 'hidden');
  const result = data as Page<T> | undefined;

  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-soft ring-1 ring-forest/5">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 border-b border-forest/5 p-4 lg:flex-row lg:items-center">
        <div className="relative flex-1 lg:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="min-h-11 w-full rounded-xl border border-forest/10 bg-ivory pl-10 pr-9 text-sm outline-none focus:border-gold focus:ring-4 focus:ring-gold/20"
          />
          {search && (
            <button onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-muted" aria-label="Clear search">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {filters.map((f) => (
            <select
              key={f.key}
              aria-label={f.label}
              value={filterValues[f.key] ?? ''}
              onChange={(e) => setFilterValues((v) => ({ ...v, [f.key]: e.target.value }))}
              className="min-h-11 rounded-xl border border-forest/10 bg-white px-3 text-sm outline-none focus:border-gold"
            >
              <option value="">{f.label}: All</option>
              {f.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          ))}
          {dateRange && (
            <>
              <input type="date" aria-label="From date" value={from} onChange={(e) => setFrom(e.target.value)} className="min-h-11 rounded-xl border border-forest/10 px-3 text-sm" />
              <input type="date" aria-label="To date" value={to} onChange={(e) => setTo(e.target.value)} className="min-h-11 rounded-xl border border-forest/10 px-3 text-sm" />
            </>
          )}
          {toolbar?.(params)}
        </div>
      </div>

      {/* Loading bar for background refetches */}
      <div className={cn('h-0.5 bg-gold transition-opacity', isFetching && !isLoading ? 'animate-pulse opacity-100' : 'opacity-0')} aria-hidden />

      {isLoading ? (
        <div className="space-y-3 p-4" role="status" aria-label="Loading">
          {Array.from({ length: 6 }).map((_, i) => (
            <Shimmer key={i} className="h-12" />
          ))}
        </div>
      ) : isError ? (
        <Empty title="Could not load data" action={<button onClick={() => refetch()} className="font-semibold text-forest underline">Retry</button>} />
      ) : !result?.items.length ? (
        <Empty title={q || Object.values(filterValues).some(Boolean) ? 'No results match your filters' : emptyTitle} action={emptyAction} />
      ) : (
        <>
          {/* Desktop / tablet table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-ivory/70 text-xs uppercase tracking-wider text-muted">
                <tr>
                  {columns.map((c) => (
                    <th key={c.key} scope="col" className={cn('whitespace-nowrap px-4 py-3 font-semibold', c.className)} aria-sort={sort?.sort === c.sortKey ? (sort?.order === 'asc' ? 'ascending' : 'descending') : undefined}>
                      {c.sortKey ? (
                        <button onClick={() => toggleSort(c.sortKey!)} className="inline-flex items-center gap-1 uppercase hover:text-forest">
                          {c.header}
                          {sort?.sort === c.sortKey && (sort.order === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}
                        </button>
                      ) : (
                        c.header
                      )}
                    </th>
                  ))}
                  {rowActions && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className={cn('divide-y divide-forest/5 transition-opacity', isFetching && 'opacity-70')}>
                {result.items.map((row) => (
                  <tr key={row.id} onClick={onRowClick ? () => onRowClick(row) : undefined} className={cn('align-middle transition-colors hover:bg-ivory/60', onRowClick && 'cursor-pointer')}>
                    {columns.map((c) => (
                      <td key={c.key} className={cn('px-4 py-3', c.className)}>
                        {c.cell(row)}
                      </td>
                    ))}
                    {rowActions && (
                      <td className="px-4 py-2 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center justify-end gap-1">{rowActions(row)}</div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile card view */}
          <ul className={cn('divide-y divide-forest/5 md:hidden', isFetching && 'opacity-70')}>
            {result.items.map((row) => (
              <li key={row.id} className="p-4">
                <div className={cn('flex items-start justify-between gap-3', onRowClick && 'cursor-pointer')} onClick={onRowClick ? () => onRowClick(row) : undefined}>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-forest">{title.cell(row)}</div>
                    {subtitle && <div className="mt-0.5 text-sm text-muted">{subtitle.cell(row)}</div>}
                  </div>
                  {rowActions && (
                    <div className="flex shrink-0 items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      {rowActions(row)}
                    </div>
                  )}
                </div>
                {metas.length > 0 && (
                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                    {metas.map((c) => (
                      <div key={c.key} className="min-w-0">
                        <dt className="text-muted">{c.header}</dt>
                        <dd className="mt-0.5 truncate text-charcoal">{c.cell(row)}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </li>
            ))}
          </ul>

          {/* Pagination */}
          <nav className="flex flex-col items-center justify-between gap-3 border-t border-forest/5 px-4 py-3 text-sm sm:flex-row" aria-label="Pagination">
            <p className="text-muted">
              Showing <strong className="text-forest">{(result.page - 1) * result.pageSize + 1}</strong>–
              <strong className="text-forest">{Math.min(result.page * result.pageSize, result.total)}</strong> of{' '}
              <strong className="text-forest">{result.total}</strong>
            </p>
            <div className="flex items-center gap-2">
              <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="grid h-10 w-10 place-items-center rounded-xl border border-forest/10 disabled:opacity-40" aria-label="Previous page">
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="min-w-20 text-center text-muted">
                Page {result.page} / {Math.max(result.pages, 1)}
              </span>
              <button disabled={page >= result.pages} onClick={() => setPage((p) => p + 1)} className="grid h-10 w-10 place-items-center rounded-xl border border-forest/10 disabled:opacity-40" aria-label="Next page">
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </nav>
        </>
      )}
    </div>
  );
}

export const DataTable = memo(DataTableInner) as typeof DataTableInner;
