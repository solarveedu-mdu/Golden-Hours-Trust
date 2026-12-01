import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, ChevronDown, ExternalLink, GalleryHorizontalEnd, Plus, Trash2 } from 'lucide-react';
import { ApiError } from '@/services/api';
import { useOrganization } from '@/context/OrganizationContext';
import type { EventsShowcase } from '@/types';
import { cn } from '@/utils';
import { adminApi } from '../api';
import { ImageField } from './ImageField';
import { Btn, Switch, useToast } from './ui';

export const SHOWCASE_DEFAULTS: EventsShowcase = { enabled: true, eyebrow: 'Moments that matter', title: 'Our Events', source: 'auto', slides: [] };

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

  const set = <K extends keyof EventsShowcase>(k: K, val: EventsShowcase[K]) => setV((o) => ({ ...o, [k]: val }));
  const setSlide = (i: number, patch: Partial<EventsShowcase['slides'][number]>) =>
    setV((o) => ({ ...o, slides: o.slides.map((s, j) => (j === i ? { ...s, ...patch } : s)) }));
  const moveSlide = (i: number, dir: -1 | 1) =>
    setV((o) => {
      const j = i + dir;
      if (j < 0 || j >= o.slides.length) return o;
      const slides = [...o.slides];
      [slides[i], slides[j]] = [slides[j]!, slides[i]!];
      return { ...o, slides };
    });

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

          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-forest">Photos</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  { k: 'auto', t: 'Automatic', d: 'Cover photos of all events, then Gallery images (up to 15).' },
                  { k: 'custom', t: 'Choose my own photos', d: 'Upload the photos below, with an optional title and link.' },
                ] as const
              ).map((o) => (
                <label
                  key={o.k}
                  className={cn('flex cursor-pointer gap-3 rounded-xl border p-4 transition-colors', v.source === o.k ? 'border-gold bg-gold/5 ring-2 ring-gold/30' : 'border-forest/15 hover:bg-ivory')}
                >
                  <input type="radio" name="showcase-source" className="mt-1 accent-[var(--color-forest)]" checked={v.source === o.k} onChange={() => set('source', o.k)} />
                  <span>
                    <span className="block text-sm font-semibold text-forest">{o.t}</span>
                    <span className="block text-xs text-muted">{o.d}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {v.source === 'custom' && (
            <div>
              <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
                {v.slides.map((s, i) => (
                  <li key={i} className="rounded-xl bg-ivory p-3 ring-1 ring-forest/10">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-gold-deep">Photo {i + 1}</span>
                      <span className="flex">
                        <button type="button" className="grid h-8 w-8 place-items-center rounded-lg text-forest hover:bg-cream disabled:opacity-30" disabled={i === 0} onClick={() => moveSlide(i, -1)} aria-label={`Move photo ${i + 1} up`}>
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button type="button" className="grid h-8 w-8 place-items-center rounded-lg text-forest hover:bg-cream disabled:opacity-30" disabled={i === v.slides.length - 1} onClick={() => moveSlide(i, 1)} aria-label={`Move photo ${i + 1} down`}>
                          <ArrowDown className="h-4 w-4" />
                        </button>
                        <button type="button" className="grid h-8 w-8 place-items-center rounded-lg text-red-600 hover:bg-red-50" onClick={() => setV((o) => ({ ...o, slides: o.slides.filter((_, j) => j !== i) }))} aria-label={`Remove photo ${i + 1}`}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </span>
                    </div>
                    <ImageField label="Photo" value={s.image || null} onChange={(url) => setSlide(i, { image: url ?? '' })} error={errors[`slides.${i}.image`]} hint="Landscape (3:2), e.g. 1500×1000" />
                    <input className={cn(input, 'mt-3')} placeholder="Title (shown under the photo)" maxLength={120} value={s.title} onChange={(e) => setSlide(i, { title: e.target.value })} aria-label={`Photo ${i + 1} title`} />
                    <input className={cn(input, 'mt-2')} placeholder="Link (optional) e.g. /events/health-camp" maxLength={300} value={s.link} onChange={(e) => setSlide(i, { link: e.target.value })} aria-label={`Photo ${i + 1} link`} />
                    {errors[`slides.${i}.link`] && <p className="mt-1 text-xs text-red-700">{errors[`slides.${i}.link`]}</p>}
                  </li>
                ))}
              </ul>
              <Btn type="button" variant="outline" size="sm" className="mt-4" disabled={v.slides.length >= 30} onClick={() => setV((o) => ({ ...o, slides: [...o.slides, { image: '', title: '', link: '' }] }))}>
                <Plus className="h-4 w-4" aria-hidden /> Add photo
              </Btn>
              {!v.slides.length && <p className="mt-2 text-xs text-muted">No photos yet — click “Add photo”. At least 2 are needed.</p>}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-forest/10 pt-4">
            <a href="/events" target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-forest/15 bg-white px-4 text-sm font-semibold text-forest">
              <ExternalLink className="h-4 w-4" aria-hidden /> View Events page
            </a>
            <Btn type="button" loading={saving} onClick={() => void save()}>
              Save slideshow
            </Btn>
          </div>
        </div>
      )}
    </section>
  );
}
