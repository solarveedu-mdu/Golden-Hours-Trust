import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Crown, ExternalLink, EyeOff, Pencil, Plus, Trash2, UserRound } from 'lucide-react';
import { ApiError } from '@/services/api';
import { FadeImg } from '@/components/ui/Img';
import { cn, imageUrl } from '@/utils';
import { adminApi } from '../api';
import { ResourceForm } from '../components/ResourceForm';
import { Btn, Drawer, PageHeader, Shimmer, Switch, useConfirm, useToast } from '../components/ui';
import { TEAM_SECTION_OPTIONS, teamDef } from '../resources';

type Section = 'LEADERSHIP' | 'BOARD' | 'TRAINER' | 'COORDINATOR';
interface Member {
  id: number;
  name: string;
  role: string;
  bio: string | null;
  photoUrl: string | null;
  section: Section;
  isFounder: boolean;
  isPublished: boolean;
  sortOrder: number;
  [k: string]: unknown;
}

const SECTION_HINT: Record<Section, string> = {
  LEADERSHIP: 'Leaders with photo, bio and social links — shown first on the About page.',
  BOARD: 'Portrait cards with name.',
  TRAINER: 'Portrait cards with name.',
  COORDINATOR: 'Portrait cards with name and district (enter the district in “Role / district”).',
};

/**
 * Team admin: people grouped by About-page section, as photo cards (like the website).
 * Add a person straight into a section, reorder with the arrows, hide/show with the switch.
 */
export default function TeamAdminPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const [tab, setTab] = useState<Section | 'ALL'>('ALL');
  const [editing, setEditing] = useState<Member | { new: Section } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['team', 'list', 'all'],
    queryFn: () => adminApi.list<Member>('/team', { page: 1, pageSize: 100, sort: 'sortOrder', order: 'asc' }),
  });
  const bySection = useMemo(() => {
    const m = Object.fromEntries(TEAM_SECTION_OPTIONS.map((o) => [o.value, [] as Member[]])) as Record<Section, Member[]>;
    for (const p of data?.items ?? []) (m[p.section] ?? m.LEADERSHIP).push(p);
    return m;
  }, [data]);

  const isNew = editing !== null && 'new' in editing;
  const editId = editing && !isNew ? (editing as Member).id : null;
  const detail = useQuery({ queryKey: ['team', 'detail', editId], queryFn: () => adminApi.get<Member>(`/team/${editId}`), enabled: editId !== null });

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['team'] });
    void qc.invalidateQueries({ queryKey: ['dashboard'] });
  };
  const fail = (e: unknown, msg: string) => toast(e instanceof ApiError ? e.message : msg, 'error');

  const save = async (payload: Record<string, unknown>) => {
    const res = isNew ? await adminApi.post('/team', payload) : await adminApi.put(`/team/${editId}`, payload);
    toast(res.message ?? 'Saved.');
    setEditing(null);
    refresh();
  };

  const remove = async (m: Member) => {
    if (!(await confirm({ title: 'Delete person?', message: `“${m.name}” will be removed from the About page permanently.`, confirmLabel: 'Delete', danger: true }))) return;
    try {
      await adminApi.del(`/team/${m.id}`);
      toast('Person deleted.');
      refresh();
    } catch (e) {
      fail(e, 'Delete failed.');
    }
  };

  const togglePublished = async (m: Member, v: boolean) => {
    try {
      await adminApi.put(`/team/${m.id}`, { isPublished: v });
      toast(v ? `${m.name} is visible on the website.` : `${m.name} is hidden.`);
      refresh();
    } catch (e) {
      fail(e, 'Update failed.');
    }
  };

  const move = async (list: Member[], m: Member, dir: -1 | 1) => {
    const ids = list.map((x) => x.id);
    const i = ids.indexOf(m.id);
    const j = i + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j]!, ids[i]!];
    try {
      await adminApi.post('/team/reorder', { ids });
      refresh();
    } catch (e) {
      fail(e, 'Reorder failed.');
    }
  };

  const sections = TEAM_SECTION_OPTIONS.filter((o) => tab === 'ALL' || o.value === tab);
  const total = data?.items.length ?? 0;
  const iconBtn = 'grid h-8 w-8 place-items-center rounded-lg text-forest transition-colors hover:bg-cream disabled:opacity-30';

  return (
    <>
      <PageHeader
        title="Team"
        description="Everyone shown on the About page. Add people into a section, upload their photo, and drag the order with the arrows — changes appear on the website as soon as you save."
        actions={
          <>
            <a href="/about" target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-forest/15 bg-white px-4 text-sm font-semibold text-forest">
              <ExternalLink className="h-4 w-4" aria-hidden /> View About page
            </a>
            <Btn onClick={() => setEditing({ new: tab === 'ALL' ? 'LEADERSHIP' : tab })}>
              <Plus className="h-4 w-4" aria-hidden /> Add person
            </Btn>
          </>
        }
      />

      {/* Section tabs */}
      <div role="tablist" aria-label="Team sections" className="mb-6 flex flex-wrap gap-2">
        {[{ value: 'ALL', label: 'All sections' }, ...TEAM_SECTION_OPTIONS].map((o) => {
          const count = o.value === 'ALL' ? total : bySection[o.value as Section]?.length ?? 0;
          const active = tab === o.value;
          return (
            <button
              key={o.value}
              role="tab"
              aria-selected={active}
              onClick={() => setTab(o.value as Section | 'ALL')}
              className={cn(
                'inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors',
                active ? 'bg-forest text-white' : 'bg-white text-forest ring-1 ring-forest/15 hover:bg-cream',
              )}
            >
              {o.label}
              <span className={cn('rounded-full px-2 py-0.5 text-xs', active ? 'bg-gold text-deep' : 'bg-cream text-forest')}>{count}</span>
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5">
          {Array.from({ length: 10 }).map((_, i) => (
            <Shimmer key={i} className="aspect-[3/4]" />
          ))}
        </div>
      ) : (
        <div className="space-y-10">
          {sections.map((s) => {
            const list = bySection[s.value as Section];
            return (
              <section key={s.value} aria-labelledby={`sec-${s.value}`} className="rounded-2xl bg-white p-5 ring-1 ring-forest/10 sm:p-6">
                <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h2 id={`sec-${s.value}`} className="font-display text-xl font-semibold text-forest">
                      {s.label} <span className="text-sm font-normal text-muted">({list.length})</span>
                    </h2>
                    <p className="text-xs text-muted">{SECTION_HINT[s.value as Section]}</p>
                  </div>
                  <Btn size="sm" variant="outline" onClick={() => setEditing({ new: s.value as Section })}>
                    <Plus className="h-4 w-4" aria-hidden /> Add to {s.label.replace(' (leaders)', '')}
                  </Btn>
                </header>

                <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
                  {list.map((m, i) => (
                    <li key={m.id} className={cn('group overflow-hidden rounded-xl bg-ivory ring-1 ring-forest/10 transition-shadow hover:shadow-lift', !m.isPublished && 'opacity-60')}>
                      <button type="button" onClick={() => setEditing(m)} className="relative block aspect-[3/4] w-full overflow-hidden bg-gradient-to-b from-forest-600 to-deep text-left" aria-label={`Edit ${m.name}`}>
                        {m.photoUrl ? (
                          <FadeImg src={imageUrl(m.photoUrl, 400)} alt="" loading="lazy" className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105" />
                        ) : (
                          <span className="absolute inset-0 grid place-items-center text-center text-xs font-semibold text-white/70">
                            <span>
                              <UserRound className="mx-auto mb-2 h-10 w-10 text-gold/70" aria-hidden />
                              Click to add photo
                            </span>
                          </span>
                        )}
                        <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-deep/90 to-transparent p-3 pt-10">
                          <span className="block truncate font-semibold text-white">{m.name}</span>
                          <span className="block truncate text-xs text-gold-light">{m.role}</span>
                        </span>
                        {m.isFounder && (
                          <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-gold px-2 py-0.5 text-[0.65rem] font-bold text-deep">
                            <Crown className="h-3 w-3" aria-hidden /> Founder
                          </span>
                        )}
                        {!m.isPublished && (
                          <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-charcoal/80 px-2 py-0.5 text-[0.65rem] font-bold text-white">
                            <EyeOff className="h-3 w-3" aria-hidden /> Hidden
                          </span>
                        )}
                      </button>
                      <div className="flex items-center justify-between gap-1 px-2 py-2">
                        <div className="flex">
                          <button className={iconBtn} disabled={i === 0} onClick={() => void move(list, m, -1)} aria-label={`Move ${m.name} earlier`}>
                            <ArrowLeft className="h-4 w-4" />
                          </button>
                          <button className={iconBtn} disabled={i === list.length - 1} onClick={() => void move(list, m, 1)} aria-label={`Move ${m.name} later`}>
                            <ArrowRight className="h-4 w-4" />
                          </button>
                        </div>
                        <div className="flex items-center gap-1">
                          <Switch checked={m.isPublished} onChange={(v) => void togglePublished(m, v)} label={`Show ${m.name} on website`} />
                          <button className={iconBtn} onClick={() => setEditing(m)} aria-label={`Edit ${m.name}`}>
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button className={`${iconBtn} text-red-600 hover:bg-red-50`} onClick={() => void remove(m)} aria-label={`Delete ${m.name}`}>
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                  <li>
                    <button
                      type="button"
                      onClick={() => setEditing({ new: s.value as Section })}
                      className="grid aspect-[3/4] w-full place-items-center rounded-xl border-2 border-dashed border-forest/20 text-sm font-semibold text-forest/70 transition-colors hover:border-gold hover:bg-gold/5 hover:text-forest"
                    >
                      <span className="text-center">
                        <Plus className="mx-auto mb-2 h-8 w-8" aria-hidden />
                        Add person
                      </span>
                    </button>
                  </li>
                </ul>
              </section>
            );
          })}
        </div>
      )}

      <Drawer
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={isNew ? 'Add person' : 'Edit person'}
        description={isNew ? TEAM_SECTION_OPTIONS.find((o) => o.value === (editing as { new: Section }).new)?.label : (editing as Member | null)?.name}
      >
        {editId !== null && detail.isLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Shimmer key={i} className="h-12" />
            ))}
          </div>
        ) : (
          editing && (
            <ResourceForm
              key={isNew ? `new-${(editing as { new: Section }).new}` : editId}
              fields={teamDef.fields as never}
              initial={isNew ? null : ((detail.data ?? editing) as Record<string, unknown>)}
              defaults={{ ...teamDef.defaults, section: isNew ? (editing as { new: Section }).new : 'LEADERSHIP', sortOrder: isNew ? (bySection[(editing as { new: Section }).new]?.length ?? 0) : 0 }}
              isEdit={!isNew}
              onSubmit={save}
              onCancel={() => setEditing(null)}
              submitLabel={isNew ? 'Add person' : 'Save changes'}
            />
          )
        )}
      </Drawer>
    </>
  );
}
