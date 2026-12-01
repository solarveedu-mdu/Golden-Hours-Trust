import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, ChevronDown, ExternalLink, GalleryHorizontalEnd, ImagePlus, RotateCcw, Trash2, Upload } from 'lucide-react';
import { api, ApiError } from '@/services/api';
import { useOrganization } from '@/context/OrganizationContext';
import type { EventsShowcase } from '@/types';
import { cn, imageUrl } from '@/utils';
import { adminApi } from '../api';
import { isVideoUrl } from '@/components/EventsCoverflow';
import { Btn, Switch, useToast } from './ui';

export const SHOWCASE_DEFAULTS: EventsShowcase = { enabled: true, eyebrow: 'Moments that matter', title: 'Our Events', source: 'auto', slides: [] };

const MAX_MB = 5;
const tileBtn = 'grid h-9 w-9 place-items-center rounded-lg bg-white/95 text-forest shadow-soft transition hover:bg-gold hover:text-deep disabled:pointer-events-none disabled:opacity-40';
const tileInput = 'w-full rounded-lg border border-forest/10 bg-ivory px-2.5 py-1.5 text-xs outline-none focus:border-gold focus:bg-white focus:ring-2 focus:ring-gold/20';

const input = 'w-full rounded-xl border border-forest/15 bg-white px-3.5 py-3 text-sm outline-none focus:border-gold focus:ring-4 focus:ring-gold/20';

/** Admin → Events: settings for the “Our Events” stacked photo carousel on the Events page. */
export function EventsShowcaseCard() {
  const qc = useQueryClient();
  const toast = useToast();
  const { refresh } = useOrganization();
  const settings = useQuery({ queryKey: ['settings'], queryFn: () => adminApi.get<Record<string, unknown>>('/settings') });
  const [v, setV] = useState<EventsShowcase>(SHOWCASE_DEFAULTS);
  const [open, setOpen] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const saved = settings.data?.events_showcase as EventsShowcase | undefined;
    if (saved) setV({ ...SHOWCASE_DEFAULTS, ...saved });
  }, [settings.data]);

  // The photos “Automatic” mode shows on the website (same rules as the Events page).
  const autoQuery = useQuery({
    queryKey: ['showcase-auto-photos'],
    queryFn: async () => {
      const [events, gallery] = await Promise.all([api.events({ when: 'all' }), api.gallery({ type: 'IMAGE', limit: 24 })]);
      const seen = new Set<string>();
      return [
        ...events.data.filter((e) => e.image).map((e) => ({ image: e.image, title: e.title, link: `/events/${e.slug}` })),
        ...gallery.data.filter((g) => !isVideoUrl(g.url)).map((g) => ({ image: g.url, title: g.title, link: '' })),
      ]
        .filter((s) => !seen.has(s.image) && seen.add(s.image))
        .slice(0, 15);
    },
    enabled: v.source === 'auto',
    staleTime: 60_000,
  });
  const autoSlides = autoQuery.data ?? [];
  const autoLoading = autoQuery.isLoading;

  type Slide = EventsShowcase['slides'][number];
  /** What the grid shows: your own list, or the automatic photos. */
  const shown: Slide[] = v.source === 'custom' ? v.slides : autoSlides;
  /** Every edit works on your own list; the first edit copies the automatic photos into it. */
  const edit = (fn: (list: Slide[]) => Slide[]) =>
    setV((o) => ({ ...o, source: 'custom', slides: fn(o.source === 'custom' ? o.slides : autoSlides.map((x) => ({ ...x }))) }));
  const patchAt = (i: number, patch: Partial<Slide>) => edit((l) => l.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const removeAt = (i: number) => edit((l) => l.filter((_, j) => j !== i));
  const moveTo = (i: number, dir: -1 | 1) =>
    edit((l) => {
      const j = i + dir;
      if (j < 0 || j >= l.length) return l;
      const next = [...l];
      [next[i], next[j]] = [next[j]!, next[i]!];
      return next;
    });
  const resetToAuto = () => setV((o) => ({ ...o, source: 'auto', slides: [] }));

  // Upload: replace photo i, or add a new photo at the end.
  const fileRef = useRef<HTMLInputElement>(null);
  const target = useRef<number | 'new'>('new');
  const [uploading, setUploading] = useState<number | 'new' | null>(null);
  const [progress, setProgress] = useState(0);
  const pick = (t: number | 'new') => {
    target.current = t;
    fileRef.current?.click();
  };
  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\/(jpeg|png|webp|avif)$/.test(file.type)) return toast('Please choose a JPG, PNG, WebP or AVIF image.', 'error');
    if (file.size > MAX_MB * 1024 * 1024) return toast(`Image must be under ${MAX_MB} MB.`, 'error');
    const t = target.current;
    setUploading(t);
    setProgress(0);
    try {
      const { url } = await adminApi.upload(file, setProgress);
      if (t === 'new') edit((l) => [...l, { image: url, title: '', link: '' }]);
      else patchAt(t, { image: url });
      toast('Photo uploaded. Click “Save slideshow” to publish.');
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploading(null);
    }
  };

  const set = <K extends keyof EventsShowcase>(k: K, val: EventsShowcase[K]) => setV((o) => ({ ...o, [k]: val }));
  const savedJson = JSON.stringify({ ...SHOWCASE_DEFAULTS, ...((settings.data?.events_showcase as EventsShowcase | undefined) ?? {}) });
  const dirty = settings.isSuccess && JSON.stringify(v) !== savedJson;

  const save = async () => {
    setErrors({});
    const slides = v.slides.filter((s) => s.image);
    if (v.source === 'custom' && slides.length < 2) {
      toast('Add at least 2 photos for your own slideshow (or choose “Automatic”).', 'error');
      return;
    }
    setSaving(true);
    try {
      await adminApi.put('/settings/events_showcase', { ...v, slides });
      setV((o) => ({ ...o, slides }));
      toast('“Our Events” slideshow saved.');
      void qc.invalidateQueries({ queryKey: ['settings'] });
      refresh();
    } catch (e) {
      if (e instanceof ApiError) {
        setErrors(e.fields ?? {});
        toast(e.message, 'error');
      } else toast('Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="mb-8 overflow-hidden rounded-2xl bg-white ring-1 ring-forest/10">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-4 px-5 py-4 text-left sm:px-6">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-forest text-gold">
          <GalleryHorizontalEnd className="h-5 w-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-lg font-semibold text-forest">“Our Events” photo slideshow</span>
          <span className="block text-xs text-muted">
            The stacked photo carousel at the top of the Events page ·{' '}
            {!v.enabled ? 'Hidden' : v.source === 'auto' ? 'Automatic photos' : `${v.slides.length} custom photos`}
          </span>
        </span>
        <ChevronDown className={cn('h-5 w-5 text-forest transition-transform', open && 'rotate-180')} aria-hidden />
      </button>

      {open && (
        <div className="space-y-5 border-t border-forest/10 px-5 py-5 sm:px-6">
          <div className="flex items-center justify-between gap-4 rounded-xl border border-forest/10 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-forest">Show slideshow on the Events page</p>
              <p className="text-xs text-muted">Turn off to hide the whole “Our Events” section.</p>
            </div>
            <Switch checked={v.enabled} onChange={(x) => set('enabled', x)} label="Show slideshow" />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-forest">Small heading</span>
              <input className={input} value={v.eyebrow} maxLength={60} onChange={(e) => set('eyebrow', e.target.value)} placeholder="Moments that matter" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-forest">Title</span>
              <input className={input} value={v.title} maxLength={80} onChange={(e) => set('title', e.target.value)} placeholder="Our Events" />
            </label>
          </div>

          {/* Photos: one editable grid. Editing the automatic photos turns them into your own list. */}
          <div className="rounded-xl bg-ivory p-4 ring-1 ring-forest/10">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-forest">
                  Photos ({shown.length}){' '}
                  <span className={cn('ml-1 rounded-full px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wider', v.source === 'auto' ? 'bg-forest/10 text-forest' : 'bg-gold/20 text-gold-deep')}>
                    {v.source === 'auto' ? 'Automatic' : 'Your own photos'}
                  </span>
                </p>
                <p className="text-xs text-muted">
                  {v.source === 'auto'
                    ? 'Taken from event cover photos and the Gallery. Hover a photo to replace, remove or move it, or add your own.'
                    : 'Hover a photo to replace, remove or move it. Titles and links are optional.'}
                </p>
              </div>
              {v.source === 'custom' && (
                <button type="button" onClick={resetToAuto} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-forest hover:bg-cream">
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Back to automatic photos
                </button>
              )}
            </div>

            {v.source === 'auto' && autoLoading ? (
              <p className="text-xs text-muted">Loading photos…</p>
            ) : (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
                {shown.map((s, i) => (
                  <li key={`${i}-${s.image}`} className="overflow-hidden rounded-xl bg-white shadow-soft ring-1 ring-forest/10">
                    <div className="group relative aspect-[3/2] bg-cream">
                      {s.image && <img src={imageUrl(s.image, 400)} alt="" loading="lazy" className="h-full w-full object-cover" />}
                      <span className="absolute left-2 top-2 grid h-6 min-w-6 place-items-center rounded-full bg-deep/80 px-1.5 text-[0.7rem] font-bold text-white">{i + 1}</span>
                      {uploading === i && <span className="absolute inset-0 grid place-items-center bg-deep/60 text-sm font-semibold text-white">Uploading… {progress}%</span>}
                      <div className="absolute inset-0 flex items-center justify-center gap-1.5 bg-deep/55 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
                        <button type="button" onClick={() => moveTo(i, -1)} disabled={i === 0} className={tileBtn} aria-label={`Move photo ${i + 1} earlier`}>
                          <ArrowLeft className="h-4 w-4" />
                        </button>
                        <button type="button" onClick={() => pick(i)} className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-gold px-3 text-xs font-semibold text-deep shadow-soft transition hover:bg-gold-light" aria-label={`Replace photo ${i + 1}`}>
                          <Upload className="h-4 w-4" /> Replace
                        </button>
                        <button type="button" onClick={() => removeAt(i)} className={cn(tileBtn, 'hover:bg-red-600 hover:text-white')} aria-label={`Remove photo ${i + 1}`}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                        <button type="button" onClick={() => moveTo(i, 1)} disabled={i === shown.length - 1} className={tileBtn} aria-label={`Move photo ${i + 1} later`}>
                          <ArrowRight className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                    <div className="space-y-1.5 p-2">
                      <input className={tileInput} placeholder="Title (optional)" maxLength={120} value={s.title} onChange={(e) => patchAt(i, { title: e.target.value })} aria-label={`Photo ${i + 1} title`} />
                      <input className={tileInput} placeholder="Link (optional) /events/…" maxLength={300} value={s.link} onChange={(e) => patchAt(i, { link: e.target.value })} aria-label={`Photo ${i + 1} link`} />
                      {(errors[`slides.${i}.link`] || errors[`slides.${i}.image`]) && <p className="text-[0.7rem] text-red-700">{errors[`slides.${i}.link`] || errors[`slides.${i}.image`]}</p>}
                    </div>
                  </li>
                ))}
                {shown.length < 30 && (
                  <li>
                    <button
                      type="button"
                      onClick={() => pick('new')}
                      className="grid aspect-[3/2] w-full place-items-center rounded-xl border-2 border-dashed border-forest/20 text-sm font-semibold text-forest/70 transition-colors hover:border-gold hover:bg-gold/5 hover:text-forest"
                    >
                      <span className="text-center">
                        {uploading === 'new' ? (
                          <>Uploading… {progress}%</>
                        ) : (
                          <>
                            <ImagePlus className="mx-auto mb-1.5 h-7 w-7" aria-hidden />
                            Add photo
                          </>
                        )}
                      </span>
                    </button>
                  </li>
                )}
              </ul>
            )}
            <p className="mt-3 text-xs text-muted">Landscape photos (3:2, e.g. 1500×1000) fit best · JPG, PNG, WebP or AVIF · up to {MAX_MB} MB.</p>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="sr-only" tabIndex={-1} onChange={(e) => void onFile(e)} />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-forest/10 pt-4">
            <a href="/events" target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-forest/15 bg-white px-4 text-sm font-semibold text-forest">
              <ExternalLink className="h-4 w-4" aria-hidden /> View Events page
            </a>
            {dirty && <span className="mr-auto rounded-full bg-gold/20 px-3 py-1 text-xs font-semibold text-gold-deep">Unsaved changes</span>}
            <Btn type="button" loading={saving} onClick={() => void save()}>
              Save slideshow
            </Btn>
          </div>
        </div>
      )}
    </section>
  );
}
