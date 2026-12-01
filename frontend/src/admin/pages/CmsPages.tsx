import { FadeImg } from '@/components/ui/Img';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, ExternalLink, GripVertical, Home, Info, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { ApiError } from '@/services/api';
import { imageUrl } from '@/utils';
import { adminApi, type Page } from '../api';
import { ResourceForm, type FieldDef } from '../components/ResourceForm';
import { Btn, Card, Drawer, PageHeader, Pill, Shimmer, Switch, useConfirm, useToast } from '../components/ui';

export interface Section {
  id: number;
  page: string;
  key: string;
  label: string;
  title: string | null;
  subtitle: string | null;
  body: string | null;
  image: string | null;
  ctaLabel: string | null;
  ctaUrl: string | null;
  sortOrder: number;
  isPublished: boolean;
  updatedAt: string;
}

/** Which fields are editable for each kind of section (keeps forms relevant). */
const FIELDS: Record<string, FieldDef[]> = {
  slide: [
    { name: 'title', label: 'Headline', type: 'text', required: true },
    { name: 'subtitle', label: 'Supporting text', type: 'textarea', rows: 3 },
    { name: 'ctaLabel', label: 'Small caption (eyebrow)', type: 'text', hint: 'e.g. Education for everyone' },
    { name: 'image', label: 'Slide image', type: 'image', required: true, hint: 'Landscape, at least 1920px wide' },
    { name: 'isPublished', label: 'Show this slide', type: 'switch' },
  ],
  hero: [
    { name: 'body', label: 'Eyebrow label', type: 'text', hint: 'Small text above the heading' },
    { name: 'title', label: 'Heading', type: 'text', required: true },
    { name: 'subtitle', label: 'Description', type: 'textarea', rows: 3 },
    { name: 'image', label: 'Background image', type: 'image', required: true },
  ],
  cta: [
    { name: 'title', label: 'Heading', type: 'text' },
    { name: 'subtitle', label: 'Text', type: 'textarea', rows: 3 },
    { name: 'image', label: 'Background image', type: 'image' },
    { name: 'ctaLabel', label: 'Button label', type: 'text' },
    { name: 'ctaUrl', label: 'Button link', type: 'text', hint: 'e.g. /donate' },
    { name: 'isPublished', label: 'Show this section', type: 'switch' },
  ],
  heading: [
    { name: 'title', label: 'Section heading', type: 'text' },
    { name: 'subtitle', label: 'Intro text', type: 'textarea', rows: 3 },
    { name: 'isPublished', label: 'Show this section', type: 'switch' },
  ],
  about: [
    { name: 'subtitle', label: 'Eyebrow label', type: 'text' },
    { name: 'title', label: 'Heading', type: 'text' },
    { name: 'image', label: 'Main image', type: 'image' },
    { name: 'ctaLabel', label: 'Button label', type: 'text' },
    { name: 'ctaUrl', label: 'Button link', type: 'text' },
    { name: 'isPublished', label: 'Show this section', type: 'switch' },
  ],
  toggle: [{ name: 'isPublished', label: 'Show this section', type: 'switch' }],
};

const kindOf = (s: Section) =>
  s.key.startsWith('slide-') ? 'slide' : s.key === 'hero' ? (s.page === 'home' ? 'cta' : 'hero') : s.key === 'about' ? 'about' : ['volunteer_cta', 'donation_cta'].includes(s.key) ? 'cta' : s.key === 'impact_stats' ? 'toggle' : 'heading';

const PAGES: { page: string; label: string; path: string }[] = [
  { page: 'about', label: 'About Us', path: '/about' },
  { page: 'causes', label: 'Our Causes', path: '/causes' },
  { page: 'projects', label: 'Our Projects', path: '/projects' },
  { page: 'impact', label: 'Our Impact', path: '/impact' },
  { page: 'gallery', label: 'Gallery', path: '/gallery' },
  { page: 'events', label: 'Events', path: '/events' },
  { page: 'contact', label: 'Contact', path: '/contact' },
  { page: 'donate', label: 'Donate', path: '/donate' },
  { page: 'volunteer', label: 'Volunteer', path: '/volunteer' },
];

function useSections(page?: string) {
  return useQuery({
    queryKey: ['cms', page ?? 'all'],
    queryFn: () => adminApi.list<Section>('/page-sections', { pageSize: 100, sort: 'sortOrder', order: 'asc', ...(page ? { pageName: page } : {}) }),
    select: (d: Page<Section>) => d.items,
  });
}

function useSectionEditor() {
  const qc = useQueryClient();
  const toast = useToast();
  const [editing, setEditing] = useState<Section | null>(null);
  const save = async (payload: Record<string, unknown>) => {
    await adminApi.put(`/page-sections/${editing!.id}`, payload);
    toast('Section saved. Changes are live on the website.');
    setEditing(null);
    void qc.invalidateQueries({ queryKey: ['cms'] });
  };
  const drawer = (
    <Drawer open={!!editing} onClose={() => setEditing(null)} title={`Edit: ${editing?.label ?? ''}`} description={editing ? `${editing.page} page` : undefined}>
      {editing && <ResourceForm fields={FIELDS[kindOf(editing)]!} initial={editing as unknown as Record<string, unknown>} isEdit onSubmit={save} onCancel={() => setEditing(null)} submitLabel="Save changes" />}
    </Drawer>
  );
  return { setEditing, drawer };
}

// ───────── Website CMS overview (all pages) ─────────

export function CmsOverviewPage() {
  const { data, isLoading } = useSections();
  const { setEditing, drawer } = useSectionEditor();
  const heroes = useMemo(() => new Map((data ?? []).filter((s) => s.key === 'hero' && s.page !== 'home').map((s) => [s.page, s])), [data]);

  return (
    <>
      <PageHeader title="Website CMS" description="Edit the header of every public page, the homepage layout and the About Us content." />
      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        <Link to="/admin/cms/home" className="group flex items-center gap-4 rounded-2xl bg-forest p-5 text-white shadow-soft transition-shadow hover:shadow-lift">
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-gold/20 text-gold">
            <Home className="h-6 w-6" aria-hidden />
          </span>
          <span>
            <span className="block font-semibold">Homepage</span>
            <span className="text-sm text-white/70">Hero slider, section order and section content</span>
          </span>
        </Link>
        <Link to="/admin/cms/about" className="group flex items-center gap-4 rounded-2xl bg-white p-5 shadow-soft ring-1 ring-forest/5 transition-shadow hover:shadow-lift">
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-cream text-gold-deep">
            <Info className="h-6 w-6" aria-hidden />
          </span>
          <span>
            <span className="block font-semibold text-forest">About Us & organisation</span>
            <span className="text-sm text-muted">Story, mission, values, timeline, contact & registration</span>
          </span>
        </Link>
      </div>

      <Link to="/admin/team" className="mb-6 flex items-center justify-between gap-4 rounded-2xl bg-white p-5 shadow-soft ring-1 ring-forest/5 transition-shadow hover:shadow-lift">
        <span className="flex items-center gap-4">
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-cream text-gold-deep">
            <Users className="h-6 w-6" aria-hidden />
          </span>
          <span>
            <span className="block font-semibold text-forest">Our People (Team)</span>
            <span className="text-sm text-muted">Founder and team names, roles, photos and introductions on the About page</span>
          </span>
        </span>
        <Pencil className="h-4 w-4 text-muted" aria-hidden />
      </Link>

      <h2 className="mb-3 font-sans text-base font-bold text-forest">Page headers</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {PAGES.map((p) => {
          const s = heroes.get(p.page);
          return (
            <article key={p.page} className="overflow-hidden rounded-2xl bg-white shadow-soft ring-1 ring-forest/5">
              <div className="relative aspect-[16/8] bg-cream">
                {isLoading ? (
                  <Shimmer className="h-full rounded-none" />
                ) : s?.image ? (
                  <FadeImg src={imageUrl(s.image, 600)} alt="" loading="lazy" className="h-full w-full object-cover" />
                ) : null}
                <div className="absolute inset-0 bg-gradient-to-t from-deep/85 to-transparent" />
                <div className="absolute inset-x-4 bottom-3 text-white">
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gold">{s?.body ?? p.label}</p>
                  <p className="line-clamp-1 font-display text-xl">{s?.title ?? '—'}</p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 p-3">
                <span className="text-sm font-semibold text-forest">{p.label}</span>
                <div className="flex gap-1">
                  <a href={`${p.path}?preview=1`} target="_blank" rel="noreferrer" className="grid h-9 w-9 place-items-center rounded-lg text-forest hover:bg-cream" aria-label={`Preview ${p.label}`}>
                    <ExternalLink className="h-4 w-4" />
                  </a>
                  <Btn size="sm" variant="outline" disabled={!s} onClick={() => s && setEditing(s)}>
                    <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit
                  </Btn>
                </div>
              </div>
            </article>
          );
        })}
      </div>
      {drawer}
    </>
  );
}

// ───────── Homepage CMS: slider + section order ─────────

export function HomepageCmsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const { data, isLoading } = useSections('home');
  const { setEditing, drawer } = useSectionEditor();
  const slides = useMemo(() => (data ?? []).filter((s) => s.key.startsWith('slide-')), [data]);
  const sections = useMemo(() => (data ?? []).filter((s) => !s.key.startsWith('slide-') && s.key !== 'hero'), [data]);
  const [dragId, setDragId] = useState<number | null>(null);

  // Optimistic reorder / publish so the UI responds instantly.
  const reorder = useMutation({
    mutationFn: (ids: number[]) => adminApi.post('/page-sections/reorder', { ids }),
    onMutate: async (ids) => {
      await qc.cancelQueries({ queryKey: ['cms', 'home'] });
      const prev = qc.getQueryData<Page<Section>>(['cms', 'home']);
      if (prev) {
        const byId = new Map(prev.items.map((s) => [s.id, s]));
        const moved = ids.map((id, i) => ({ ...byId.get(id)!, sortOrder: i }));
        const rest = prev.items.filter((s) => !ids.includes(s.id));
        qc.setQueryData(['cms', 'home'], { ...prev, items: [...moved, ...rest].sort((a, b) => a.sortOrder - b.sortOrder) });
      }
      return { prev };
    },
    onError: (e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(['cms', 'home'], ctx.prev);
      toast(e instanceof ApiError ? e.message : 'Reorder failed.', 'error');
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['cms'] }),
  });

  const publish = useMutation({
    mutationFn: ({ id, v }: { id: number; v: boolean }) => adminApi.put(`/page-sections/${id}`, { isPublished: v }),
    onMutate: async ({ id, v }) => {
      const prev = qc.getQueryData<Page<Section>>(['cms', 'home']);
      if (prev) qc.setQueryData(['cms', 'home'], { ...prev, items: prev.items.map((s) => (s.id === id ? { ...s, isPublished: v } : s)) });
      return { prev };
    },
    onError: (e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(['cms', 'home'], ctx.prev);
      toast(e instanceof ApiError ? e.message : 'Update failed.', 'error');
    },
    onSuccess: (_d, v) => toast(v.v ? 'Section published.' : 'Section hidden.'),
    onSettled: () => qc.invalidateQueries({ queryKey: ['cms'] }),
  });

  const move = (list: Section[], index: number, dir: -1 | 1, offset = 0) => {
    const ids = list.map((s) => s.id);
    const j = index + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[index], ids[j]] = [ids[j]!, ids[index]!];
    // Slides keep their own order range after the main sections.
    reorder.mutate(offset ? [...(sections.map((s) => s.id)), ...ids] : [...ids, ...slides.map((s) => s.id)]);
  };

  const onDrop = (targetId: number) => {
    if (dragId === null || dragId === targetId) return;
    const ids = sections.map((s) => s.id);
    const from = ids.indexOf(dragId);
    const to = ids.indexOf(targetId);
    if (from < 0 || to < 0) return;
    ids.splice(to, 0, ids.splice(from, 1)[0]!);
    reorder.mutate([...ids, ...slides.map((s) => s.id)]);
    setDragId(null);
  };

  const addSlide = async () => {
    try {
      await adminApi.post('/page-sections/slides');
      toast('Slide added — edit it and switch it on to publish.');
      void qc.invalidateQueries({ queryKey: ['cms'] });
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Could not add slide.', 'error');
    }
  };
  const deleteSlide = async (s: Section) => {
    if (!(await confirm({ title: 'Delete slide?', message: `“${s.title}” will be removed from the slider.`, confirmLabel: 'Delete', danger: true }))) return;
    try {
      await adminApi.del(`/page-sections/${s.id}`);
      toast('Slide deleted.');
      void qc.invalidateQueries({ queryKey: ['cms'] });
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Delete failed.', 'error');
    }
  };

  const iconBtn = 'grid h-9 w-9 place-items-center rounded-lg text-forest hover:bg-cream disabled:opacity-30';

  return (
    <>
      <PageHeader
        title="Homepage"
        description="Manage the hero slider and the order and content of homepage sections. Use Preview to check unpublished changes."
        actions={
          <a href="/?preview=1" target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-forest/15 bg-white px-4 text-sm font-semibold text-forest">
            <ExternalLink className="h-4 w-4" aria-hidden /> Preview homepage
          </a>
        }
      />

      <Card
        title="Hero slider"
        action={
          <Btn size="sm" onClick={() => void addSlide()}>
            <Plus className="h-4 w-4" aria-hidden /> Add slide
          </Btn>
        }
      >
        {isLoading ? (
          <Shimmer className="h-40" />
        ) : (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {slides.map((s, i) => (
              <li key={s.id} className="overflow-hidden rounded-2xl ring-1 ring-forest/10">
                <div className="relative aspect-video bg-cream">
                  {s.image && <FadeImg src={imageUrl(s.image, 500)} alt="" loading="lazy" className="h-full w-full object-cover" />}
                  <div className="absolute inset-0 bg-gradient-to-t from-deep/80 to-transparent" />
                  <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-bold text-forest">{i + 1}</span>
                  {!s.isPublished && <span className="absolute right-2 top-2"><Pill value="DRAFT" label="Hidden" /></span>}
                  <p className="absolute inset-x-3 bottom-2 line-clamp-2 font-display text-lg leading-tight text-white">{s.title}</p>
                </div>
                <div className="flex items-center justify-between gap-1 bg-white p-2">
                  <Switch checked={s.isPublished} onChange={(v) => publish.mutate({ id: s.id, v })} label={`Show slide ${i + 1}`} />
                  <div className="flex">
                    <button className={iconBtn} disabled={i === 0} onClick={() => move(slides, i, -1, 1)} aria-label={`Move slide ${i + 1} earlier`}>
                      <ArrowUp className="h-4 w-4 -rotate-90" />
                    </button>
                    <button className={iconBtn} disabled={i === slides.length - 1} onClick={() => move(slides, i, 1, 1)} aria-label={`Move slide ${i + 1} later`}>
                      <ArrowDown className="h-4 w-4 -rotate-90" />
                    </button>
                    <button className={iconBtn} onClick={() => setEditing(s)} aria-label={`Edit slide ${i + 1}`}>
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button className={`${iconBtn} text-red-600 hover:bg-red-50`} onClick={() => void deleteSlide(s)} aria-label={`Delete slide ${i + 1}`}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Homepage sections" className="mt-6">
        <p className="mb-4 text-sm text-muted">Drag to reorder (or use the arrows). Hidden sections are not shown to visitors.</p>
        {isLoading ? (
          <Shimmer className="h-80" />
        ) : (
          <ol className="space-y-2">
            {sections.map((s, i) => (
              <li
                key={s.id}
                draggable
                onDragStart={() => setDragId(s.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => onDrop(s.id)}
                className={`flex items-center gap-3 rounded-xl border bg-white p-3 transition-shadow ${dragId === s.id ? 'border-gold shadow-lift' : 'border-forest/10'} ${s.isPublished ? '' : 'opacity-60'}`}
              >
                <GripVertical className="hidden h-5 w-5 shrink-0 cursor-grab text-muted sm:block" aria-hidden />
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-cream text-xs font-bold text-forest">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-forest">{s.label}</p>
                  <p className="truncate text-xs text-muted">{s.title ?? 'Uses live data'}</p>
                </div>
                <Switch checked={s.isPublished} onChange={(v) => publish.mutate({ id: s.id, v })} label={`Show ${s.label}`} />
                <div className="flex shrink-0">
                  <button className={iconBtn} disabled={i === 0} onClick={() => move(sections, i, -1)} aria-label={`Move ${s.label} up`}>
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button className={iconBtn} disabled={i === sections.length - 1} onClick={() => move(sections, i, 1)} aria-label={`Move ${s.label} down`}>
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button className={iconBtn} onClick={() => setEditing(s)} aria-label={`Edit ${s.label}`}>
                    <Pencil className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ol>
        )}
      </Card>
      {drawer}
    </>
  );
}
