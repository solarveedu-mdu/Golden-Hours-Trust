import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Controller, FormProvider, useFieldArray, useForm, useFormContext } from 'react-hook-form';
import { ExternalLink, Plus, Trash2, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { applyServerErrors } from '@/components/forms/schemas';
import { FormAlert } from '@/components/forms/Field';
import { adminApi } from '../api';
import { Btn, Card, PageHeader, Shimmer, Switch, useToast } from '../components/ui';
import { ImageField } from '../components/ImageField';
import { HeartMark, LogoTile, splitSiteName } from '@/components/Logo';
import { DEFAULT_SITE_NAME, useOrganization } from '@/context/OrganizationContext';

/** Live preview of the header logo while editing (same tile and two-line wordmark as the website, scaled down). */
function LogoPreview({ url, name, showName, textClass }: { url: string | null; name: string; showName: boolean; textClass: string }) {
  const { main, sub } = splitSiteName(name.trim() || DEFAULT_SITE_NAME);
  return (
    <>
      {url ? <LogoTile url={url} size="sm" alt="Logo preview" /> : <HeartMark className="h-9 w-9 rounded-xl" />}
      {(showName || !url) && (
        <span className="min-w-0 leading-none">
          <span className={`block truncate font-display text-base font-bold ${textClass}`}>{main}</span>
          {sub && <span className="mt-1 block text-[0.55rem] font-bold uppercase tracking-[0.35em] text-gold">{sub}</span>}
        </span>
      )}
    </>
  );
}

/* eslint-disable @typescript-eslint/no-explicit-any */
type Org = Record<string, any>;

const input = 'w-full rounded-xl border border-forest/15 bg-white px-3.5 py-3 text-sm outline-none focus:border-gold focus:ring-4 focus:ring-gold/20 aria-[invalid=true]:border-red-400';

/** Text field bound to the surrounding form (module-level so inputs are never remounted). */
function F({ name, label, textarea, rows = 4, hint, type = 'text' }: { name: string; label: string; textarea?: boolean; rows?: number; hint?: string; type?: string }) {
  const { register, formState } = useFormContext<Org>();
  const e = name.split('.').reduce<any>((o, k) => o?.[k], formState.errors)?.message as string | undefined;
  const id = `o-${name}`;
  return (
    <div className={textarea ? 'sm:col-span-2' : ''}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-forest">
        {label}
      </label>
      {textarea ? <textarea id={id} rows={rows} className={input} aria-invalid={!!e} {...register(name)} /> : <input id={id} type={type} className={input} aria-invalid={!!e} {...register(name)} />}
      {e ? <p className="mt-1 text-xs text-red-700">{e}</p> : hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

/** About Us + organisation profile editor (story, mission, values, timeline, contact, registration). */
export default function AboutCmsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const { data, isLoading } = useQuery({ queryKey: ['organization'], queryFn: () => adminApi.get<Org>('/organization') });
  const methods = useForm<Org>();
  const { register, control, handleSubmit, reset, setError, formState } = methods;
  const values = useFieldArray({ control, name: 'coreValues' });
  const timeline = useFieldArray({ control, name: 'timeline' });
  const topBarItems = useFieldArray({ control, name: 'topBar.items' });
  const [formError, setFormError] = useState<string | null>(null);
  const { refresh: refreshSite } = useOrganization();
  const settings = useQuery({ queryKey: ['settings'], queryFn: () => adminApi.get<Record<string, any>>('/settings') });
  const [showName, setShowName] = useState(true);
  useEffect(() => {
    if (settings.data) setShowName(settings.data.branding?.showNameWithLogo !== false);
  }, [settings.data]);

  useEffect(() => {
    if (data) reset({ ...data, logoUrl: data.logoUrl ?? null, foundedYear: data.foundedYear ?? '', latitude: data.latitude ?? '', longitude: data.longitude ?? '', socialLinks: { facebook: '', instagram: '', x: '', youtube: '', linkedin: '', ...data.socialLinks }, topBar: { enabled: false, text: '', items: [], ...data.topBar } });
  }, [data, reset]);

  const onSubmit = handleSubmit(async (v) => {
    setFormError(null);
    try {
      const nulls = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x === '' ? null : x]));
      await adminApi.put('/organization', { ...nulls, socialLinks: v.socialLinks, topBar: v.topBar });
      if ((settings.data?.branding?.showNameWithLogo !== false) !== showName) {
        await adminApi.put('/settings/branding', { showNameWithLogo: showName });
        void qc.invalidateQueries({ queryKey: ['settings'] });
      }
      toast('Organisation details saved.');
      void qc.invalidateQueries({ queryKey: ['organization'] });
      refreshSite(); // logo & details update across the site and admin immediately
    } catch (e) {
      setFormError(applyServerErrors(e, setError));
    }
  });

  if (isLoading || !data) return <Shimmer className="h-[600px]" />;

  return (
    <FormProvider {...methods}>
    <form onSubmit={onSubmit} noValidate>
      <PageHeader
        title="About Us & Organisation"
        description="Content for the About page, footer, contact page, receipts and structured data."
        actions={
          <>
            <Link to="/admin/team" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-forest/15 bg-white px-4 text-sm font-semibold text-forest">
              <Users className="h-4 w-4" aria-hidden /> Our People (Team)
            </Link>
            <a href="/about" target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-forest/15 bg-white px-4 text-sm font-semibold text-forest">
              <ExternalLink className="h-4 w-4" aria-hidden /> View page
            </a>
            <Btn type="submit" loading={formState.isSubmitting}>
              Save changes
            </Btn>
          </>
        }
      />
      {formError && <div className="mb-4"><FormAlert type="error">{formError}</FormAlert></div>}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card title="Logo & branding" className="xl:col-span-2">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-[1.2fr_1fr]">
            <Controller
              control={control}
              name="logoUrl"
              render={({ field, fieldState }) => (
                <ImageField
                  label="Company logo"
                  fit="contain"
                  value={field.value as string | null}
                  onChange={field.onChange}
                  error={fieldState.error?.message}
                  hint="PNG with transparent background works best (wide or square, at least 400px)."
                />
              )}
            />
            <div className="space-y-4">
              <div>
                <p className="mb-2 text-sm font-semibold text-forest">Preview</p>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { bg: 'bg-deep', text: 'text-white', label: 'On photo header' },
                    { bg: 'bg-ivory ring-1 ring-forest/10', text: 'text-forest', label: 'On light header' },
                  ].map((p) => (
                    <div key={p.label}>
                      <div className={`flex h-20 min-w-0 items-center justify-center gap-2.5 overflow-hidden rounded-xl px-3 ${p.bg}`}>
                        <LogoPreview url={methods.watch('logoUrl') as string | null} name={String(methods.watch('name') ?? '')} showName={showName} textClass={p.text} />
                      </div>
                      <p className="mt-1 text-center text-xs text-muted">{p.label}</p>
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between gap-4 rounded-xl border border-forest/10 px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-forest">Show name next to logo</p>
                  <p className="text-xs text-muted">Turn off if your logo already contains the name.</p>
                </div>
                <Switch checked={showName} onChange={setShowName} label="Show name next to logo" />
              </div>
              <p className="text-xs text-muted">Used in the website header, footer, mobile menu, admin panel, sign-in page and browser tab.</p>
            </div>
          </div>
        </Card>

        <Card
          title="Top bar (above the menu)"
          className="xl:col-span-2"
          action={<Btn type="button" size="sm" variant="outline" onClick={() => topBarItems.append({ label: '', value: '' })}><Plus className="h-4 w-4" /> Add number</Btn>}
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4 rounded-xl border border-forest/10 px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-forest">Show top bar</p>
                <p className="text-xs text-muted">The red strip at the very top of every page (certification + Darpan / 80G / CSR numbers).</p>
              </div>
              <Controller control={control} name="topBar.enabled" render={({ field }) => <Switch checked={!!field.value} onChange={field.onChange} label="Show top bar" />} />
            </div>
            <F name="topBar.text" label="Certification text" hint='e.g. "An ISO 9001 : 2015 Certified Organization" — an ISO badge is shown when the text mentions ISO' />
            <div>
              <p className="mb-1.5 text-sm font-semibold text-forest">Registration numbers</p>
              <ul className="space-y-3">
                {topBarItems.fields.map((f, i) => (
                  <li key={f.id} className="grid grid-cols-1 gap-2 rounded-xl bg-ivory p-3 sm:grid-cols-[1fr_2fr_auto]">
                    <input aria-label={`Number ${i + 1} label`} placeholder="Label (e.g. Darpan ID)" className={input} {...register(`topBar.items.${i}.label`)} />
                    <input aria-label={`Number ${i + 1} value`} placeholder="Number (e.g. TN/2021/0290618)" className={input} {...register(`topBar.items.${i}.value`)} />
                    <button type="button" onClick={() => topBarItems.remove(i)} className="grid h-11 w-11 place-items-center rounded-xl text-red-600 hover:bg-red-50" aria-label={`Remove number ${i + 1}`}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
              {!topBarItems.fields.length && <p className="text-xs text-muted">No numbers yet — click “Add number”.</p>}
            </div>
          </div>
        </Card>

        <Card title="Introduction & story">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <F name="name" label="Website / organisation name" hint="Shown in the header logo, footer, page titles, admin panel, emails, receipts and Razorpay checkout" />
            <F name="tagline" label="Tagline" />
            <F name="shortDescription" label="Short description (footer)" textarea rows={2} />
            <F name="about" label="About introduction" textarea />
            <F name="story" label="Our story" textarea rows={7} hint="Separate paragraphs with a blank line" />
            <F name="foundedYear" label="Founded year" type="number" />
          </div>
        </Card>
        <Card title="Mission & vision">
          <div className="grid grid-cols-1 gap-4">
            <F name="mission" label="Mission" textarea />
            <F name="vision" label="Vision" textarea />
          </div>
        </Card>

        <Card title="Core values" action={<Btn type="button" size="sm" variant="outline" onClick={() => values.append({ title: '', description: '' })}><Plus className="h-4 w-4" /> Add</Btn>}>
          <ul className="space-y-3">
            {values.fields.map((f, i) => (
              <li key={f.id} className="grid grid-cols-1 gap-2 rounded-xl bg-ivory p-3 sm:grid-cols-[1fr_2fr_auto]">
                <input aria-label={`Value ${i + 1} title`} placeholder="Title" className={input} {...register(`coreValues.${i}.title`)} />
                <input aria-label={`Value ${i + 1} description`} placeholder="Description" className={input} {...register(`coreValues.${i}.description`)} />
                <button type="button" onClick={() => values.remove(i)} className="grid h-11 w-11 place-items-center rounded-xl text-red-600 hover:bg-red-50" aria-label={`Remove value ${i + 1}`}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Timeline" action={<Btn type="button" size="sm" variant="outline" onClick={() => timeline.append({ year: '', title: '', description: '' })}><Plus className="h-4 w-4" /> Add</Btn>}>
          <ul className="space-y-3">
            {timeline.fields.map((f, i) => (
              <li key={f.id} className="grid grid-cols-1 gap-2 rounded-xl bg-ivory p-3 sm:grid-cols-[90px_1fr_auto]">
                <input aria-label={`Milestone ${i + 1} year`} placeholder="Year" className={input} {...register(`timeline.${i}.year`)} />
                <input aria-label={`Milestone ${i + 1} title`} placeholder="Title" className={input} {...register(`timeline.${i}.title`)} />
                <button type="button" onClick={() => timeline.remove(i)} className="grid h-11 w-11 place-items-center rounded-xl text-red-600 hover:bg-red-50" aria-label={`Remove milestone ${i + 1}`}>
                  <Trash2 className="h-4 w-4" />
                </button>
                <textarea aria-label={`Milestone ${i + 1} description`} placeholder="Description" rows={2} className={`${input} sm:col-span-3`} {...register(`timeline.${i}.description`)} />
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Contact details">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <F name="email" label="Official email" type="email" />
            <F name="phone" label="Phone" />
            <F name="whatsapp" label="WhatsApp number" hint="With country code — shows the WhatsApp button" />
            <F name="addressLine" label="Address" />
            <F name="city" label="City" />
            <F name="state" label="State" />
            <F name="postalCode" label="PIN code" />
            <F name="country" label="Country" />
            <F name="latitude" label="Latitude" hint="Optional, for an exact map pin" />
            <F name="longitude" label="Longitude" />
          </div>
        </Card>

        <Card title="Social media">
          <div className="grid grid-cols-1 gap-4">
            {(['facebook', 'instagram', 'x', 'youtube', 'linkedin'] as const).map((k) => (
              <F key={k} name={`socialLinks.${k}`} label={k === 'x' ? 'X (Twitter)' : k.charAt(0).toUpperCase() + k.slice(1)} type="url" />
            ))}
          </div>
        </Card>

        <Card title="Registration & tax exemption" className="xl:col-span-2">
          <p className="mb-4 rounded-xl bg-champagne/30 p-3 text-sm text-charcoal">
            Only mark details as verified after checking them against official documents. Verified details appear publicly on the About page and on donation receipts.
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <F name="registrationType" label="Registration type" hint="e.g. Registered Public Charitable Trust" />
            <F name="registrationNumber" label="Registration number" />
            <F name="pan" label="Organisation PAN" />
            <div className="flex items-center justify-between rounded-xl border border-forest/10 px-4 py-3">
              <span className="text-sm font-semibold text-forest">Registration verified</span>
              <Controller control={control} name="registrationVerified" render={({ field }) => <Switch checked={!!field.value} onChange={field.onChange} label="Registration verified" />} />
            </div>
            <F name="taxExemptionDetails" label="Tax exemption details" textarea rows={3} hint="e.g. 80G approval number and validity" />
            <div className="flex items-center justify-between rounded-xl border border-forest/10 px-4 py-3">
              <span className="text-sm font-semibold text-forest">Tax exemption verified</span>
              <Controller control={control} name="taxExemptionVerified" render={({ field }) => <Switch checked={!!field.value} onChange={field.onChange} label="Tax exemption verified" />} />
            </div>
          </div>
        </Card>
      </div>
      <div className="sticky bottom-4 mt-6 flex justify-end">
        <Btn type="submit" loading={formState.isSubmitting} className="shadow-lift">
          Save changes
        </Btn>
      </div>
    </form>
    </FormProvider>
  );
}
