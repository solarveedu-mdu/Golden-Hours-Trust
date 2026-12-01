import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import { ApiError } from '@/services/api';
import { adminApi, type Page } from '../api';
import { DataTable, type Column, type FilterDef } from '../components/DataTable';
import { ResourceForm, type FieldDef } from '../components/ResourceForm';
import { Btn, Drawer, PageHeader, Shimmer, Switch, useConfirm, useToast } from '../components/ui';

export interface ResourceDef<T> {
  key: string;
  endpoint: string;
  title: string;
  singular: string;
  description?: string;
  columns: Column<T>[];
  fields: FieldDef[] | ((lookups: Lookups) => FieldDef[]);
  filters?: FilterDef[];
  defaults?: Record<string, unknown>;
  defaultSort?: { sort: string; order: 'asc' | 'desc' };
  /** Field toggled inline from the table (e.g. isPublished). */
  toggle?: { field: string; label: string };
  reorderable?: boolean;
  canCreate?: boolean;
  canDelete?: boolean;
  viewUrl?: (row: T) => string | null;
  extraActions?: (row: T) => ReactNode;
  searchPlaceholder?: string;
}

export interface Lookups {
  causes: { id: number; title: string }[];
  projects: { id: number; title: string }[];
  events: { id: number; title: string }[];
}

export const useLookups = () =>
  useQuery({ queryKey: ['lookups'], queryFn: () => adminApi.get<Lookups>('/lookups'), staleTime: 60_000 });

/** Generic CRUD screen driven by a ResourceDef. */
export function ResourcePage<T extends { id: number }>({ def }: { def: ResourceDef<T> }) {
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const [editing, setEditing] = useState<T | 'new' | null>(null);
  const needsLookups = typeof def.fields === 'function';
  const lookups = useLookups();
  const fields = useMemo(
    () => (typeof def.fields === 'function' ? (lookups.data ? def.fields(lookups.data) : null) : def.fields),
    [def, lookups.data],
  );

  // Load the full record when editing (list rows may be trimmed).
  const editId = editing && editing !== 'new' ? editing.id : null;
  const detail = useQuery({
    queryKey: [def.key, 'detail', editId],
    queryFn: () => adminApi.get<T>(`${def.endpoint}/${editId}`),
    enabled: editId !== null,
  });

  const invalidate = useCallback(() => {
    void qc.invalidateQueries({ queryKey: [def.key] });
    void qc.invalidateQueries({ queryKey: ['dashboard'] });
    void qc.invalidateQueries({ queryKey: ['lookups'] });
  }, [qc, def.key]);

  const save = async (payload: Record<string, unknown>) => {
    const res = editing === 'new' ? await adminApi.post<T>(def.endpoint, payload) : await adminApi.put<T>(`${def.endpoint}/${editId}`, payload);
    toast(res.message ?? 'Saved.');
    setEditing(null);
    invalidate();
  };

  const remove = async (row: T, label: string) => {
    const ok = await confirm({ title: `Delete ${def.singular.toLowerCase()}?`, message: `“${label}” will be permanently deleted. This cannot be undone.`, confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    try {
      await adminApi.del(`${def.endpoint}/${row.id}`);
      toast(`${def.singular} deleted.`);
      invalidate();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Delete failed.', 'error');
    }
  };

  // Optimistic publish toggle: update every cached list page immediately, roll back on error.
  const toggleMut = useMutation({
    mutationFn: ({ id, value }: { id: number; value: boolean }) => adminApi.put(`${def.endpoint}/${id}`, { [def.toggle!.field]: value }),
    onMutate: async ({ id, value }) => {
      await qc.cancelQueries({ queryKey: [def.key, 'list'] });
      const snapshot = qc.getQueriesData<Page<T>>({ queryKey: [def.key, 'list'] });
      qc.setQueriesData<Page<T>>({ queryKey: [def.key, 'list'] }, (old) =>
        old ? { ...old, items: old.items.map((r) => (r.id === id ? { ...r, [def.toggle!.field]: value } : r)) } : old,
      );
      return { snapshot };
    },
    onError: (e, _v, ctx) => {
      ctx?.snapshot.forEach(([k, d]) => qc.setQueryData(k, d));
      toast(e instanceof ApiError ? e.message : 'Update failed.', 'error');
    },
    onSuccess: (_d, v) => toast(v.value ? `${def.toggle!.label} on.` : `${def.toggle!.label} off.`),
    onSettled: invalidate,
  });

  const move = async (row: T, dir: -1 | 1) => {
    // Reorder within the currently loaded first page sorted by sortOrder.
    const pages = qc.getQueriesData<Page<T>>({ queryKey: [def.key, 'list'] });
    const list = pages.find(([, d]) => d?.items.some((r) => r.id === row.id))?.[1]?.items;
    if (!list) return;
    const ids = list.map((r) => r.id);
    const i = ids.indexOf(row.id);
    const j = i + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j]!, ids[i]!];
    try {
      await adminApi.post(`${def.endpoint}/reorder`, { ids });
      invalidate();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Reorder failed.', 'error');
    }
  };

  const labelOf = (row: T) => String((row as Record<string, unknown>).title ?? (row as Record<string, unknown>).name ?? (row as Record<string, unknown>).path ?? `#${row.id}`);

  const columns = useMemo<Column<T>[]>(() => {
    const cols = [...def.columns];
    if (def.toggle) {
      cols.push({
        key: '__toggle',
        header: def.toggle.label,
        mobile: 'meta',
        cell: (row) => (
          <span onClick={(e) => e.stopPropagation()}>
            <Switch
              checked={Boolean((row as Record<string, unknown>)[def.toggle!.field])}
              onChange={(v) => toggleMut.mutate({ id: row.id, value: v })}
              label={`${def.toggle!.label}: ${labelOf(row)}`}
            />
          </span>
        ),
      });
    }
    return cols;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [def]);

  const iconBtn = 'grid h-9 w-9 place-items-center rounded-lg text-forest transition-colors hover:bg-cream';

  return (
    <>
      <PageHeader
        title={def.title}
        description={def.description}
        actions={
          def.canCreate !== false && (
            <Btn onClick={() => setEditing('new')} disabled={needsLookups && !fields}>
              <Plus className="h-4 w-4" aria-hidden /> New {def.singular.toLowerCase()}
            </Btn>
          )
        }
      />
      <DataTable<T>
        queryKey={def.key}
        endpoint={def.endpoint}
        columns={columns}
        filters={def.filters}
        defaultSort={def.defaultSort}
        searchPlaceholder={def.searchPlaceholder ?? `Search ${def.title.toLowerCase()}…`}
        onRowClick={(row) => setEditing(row)}
        emptyTitle={`No ${def.title.toLowerCase()} yet`}
        emptyAction={def.canCreate !== false ? <Btn onClick={() => setEditing('new')}>Create the first one</Btn> : undefined}
        rowActions={(row) => (
          <>
            {def.reorderable && (
              <>
                <button className={iconBtn} onClick={() => void move(row, -1)} aria-label={`Move ${labelOf(row)} up`}>
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button className={iconBtn} onClick={() => void move(row, 1)} aria-label={`Move ${labelOf(row)} down`}>
                  <ArrowDown className="h-4 w-4" />
                </button>
              </>
            )}
            {def.viewUrl?.(row) && (
              <a className={iconBtn} href={def.viewUrl(row)!} target="_blank" rel="noreferrer" aria-label={`View ${labelOf(row)} on the website`}>
                <Eye className="h-4 w-4" />
              </a>
            )}
            {def.extraActions?.(row)}
            <button className={iconBtn} onClick={() => setEditing(row)} aria-label={`Edit ${labelOf(row)}`}>
              <Pencil className="h-4 w-4" />
            </button>
            {def.canDelete !== false && (
              <button className={`${iconBtn} text-red-600 hover:bg-red-50`} onClick={() => void remove(row, labelOf(row))} aria-label={`Delete ${labelOf(row)}`}>
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </>
        )}
      />

      <Drawer
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? `New ${def.singular.toLowerCase()}` : `Edit ${def.singular.toLowerCase()}`}
        description={editing && editing !== 'new' ? labelOf(editing) : undefined}
      >
        {!fields || (editId !== null && detail.isLoading) ? (
          <div className="space-y-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Shimmer key={i} className="h-12" />
            ))}
          </div>
        ) : (
          <ResourceForm
            fields={fields}
            initial={editing === 'new' ? null : ((detail.data ?? editing) as Record<string, unknown> | null)}
            defaults={def.defaults}
            isEdit={editing !== 'new'}
            onSubmit={save}
            onCancel={() => setEditing(null)}
            submitLabel={editing === 'new' ? `Create ${def.singular.toLowerCase()}` : 'Save changes'}
          />
        )}
      </Drawer>
    </>
  );
}
