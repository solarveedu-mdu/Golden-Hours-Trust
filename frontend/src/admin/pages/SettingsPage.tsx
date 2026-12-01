import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { KeyRound, Plus, Trash2 } from 'lucide-react';
import { ApiError } from '@/services/api';
import { applyServerErrors } from '@/components/forms/schemas';
import { FormAlert } from '@/components/forms/Field';
import { adminApi } from '../api';
import { Btn, Card, PageHeader, Shimmer, Switch, useToast } from '../components/ui';

/* eslint-disable @typescript-eslint/no-explicit-any */
const input = 'w-full rounded-xl border border-forest/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-gold focus:ring-4 focus:ring-gold/20';

function ImpactStatsForm({ initial }: { initial: any }) {
  const toast = useToast();
  const qc = useQueryClient();
  const { register, control, handleSubmit, reset, formState } = useForm<any>({ defaultValues: initial });
  const items = useFieldArray({ control, name: 'items' });
  useEffect(() => reset(initial), [initial, reset]);
  const save = handleSubmit(async (v) => {
    try {
      await adminApi.put('/settings/impact_stats', { ...v, items: v.items.map((i: any) => ({ ...i, value: Number(i.value) })) });
      toast('Impact statistics saved.');
      void qc.invalidateQueries({ queryKey: ['settings'] });
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Save failed.', 'error');
    }
  });
  return (
    <form onSubmit={save} noValidate className="space-y-4">
      <div className="flex items-center justify-between rounded-xl bg-champagne/30 p-3">
        <div>
          <p className="text-sm font-semibold text-forest">Figures are verified</p>
          <p className="text-xs text-muted">While off, the website labels these numbers as samples.</p>
        </div>
        <Controller control={control} name="verified" render={({ field }) => <Switch checked={!!field.value} onChange={field.onChange} label="Figures verified" />} />
      </div>
      <input className={input} placeholder="Note shown while unverified" aria-label="Note" {...register('note')} />
      <ul className="space-y-2">
        {items.fields.map((f, i) => (
          <li key={f.id} className="grid grid-cols-[1fr_110px_60px_auto] gap-2">
            <input className={input} aria-label={`Stat ${i + 1} label`} {...register(`items.${i}.label`)} />
            <input className={input} type="number" min={0} aria-label={`Stat ${i + 1} value`} {...register(`items.${i}.value`)} />
            <input className={input} aria-label={`Stat ${i + 1} suffix`} placeholder="+" {...register(`items.${i}.suffix`)} />
            <button type="button" onClick={() => items.remove(i)} className="grid h-11 w-11 place-items-center rounded-xl text-red-600 hover:bg-red-50" aria-label={`Remove stat ${i + 1}`}>
              <Trash2 className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ul>
      <div className="flex justify-between">
        <Btn type="button" variant="ghost" size="sm" onClick={() => items.append({ key: `stat-${Date.now()}`, label: '', value: 0, suffix: '' })}>
          <Plus className="h-4 w-4" /> Add statistic
        </Btn>
        <Btn type="submit" loading={formState.isSubmitting}>
          Save
        </Btn>
      </div>
    </form>
  );
}

function ImpactAreasForm({ initial }: { initial: any }) {
  const toast = useToast();
  const qc = useQueryClient();
  const { register, control, handleSubmit, reset, formState } = useForm<any>({ defaultValues: initial });
  const areas = useFieldArray({ control, name: 'areas' });
  useEffect(() => reset(initial), [initial, reset]);
  const save = handleSubmit(async (v) => {
    try {
      await adminApi.put('/settings/impact_areas', { ...v, areas: v.areas.map((a: any) => ({ ...a, value: Number(a.value) })) });
      toast('Impact areas saved.');
      void qc.invalidateQueries({ queryKey: ['settings'] });
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Save failed.', 'error');
    }
  });
  return (
    <form onSubmit={save} noValidate className="space-y-4">
      <div className="flex items-center justify-between rounded-xl bg-champagne/30 p-3">
        <div>
          <p className="text-sm font-semibold text-forest">Figures are verified</p>
          <p className="text-xs text-muted">Charts on the Impact page appear only when verified.</p>
        </div>
        <Controller control={control} name="verified" render={({ field }) => <Switch checked={!!field.value} onChange={field.onChange} label="Impact areas verified" />} />
      </div>
      <ul className="space-y-2">
        {areas.fields.map((f, i) => (
          <li key={f.id} className="grid grid-cols-1 gap-2 rounded-xl bg-ivory p-2 sm:grid-cols-[1fr_1fr_100px]">
            <input className={input} aria-label={`Area ${i + 1} title`} {...register(`areas.${i}.title`)} />
            <input className={input} aria-label={`Area ${i + 1} metric`} {...register(`areas.${i}.metric`)} />
            <input className={input} type="number" min={0} aria-label={`Area ${i + 1} value`} {...register(`areas.${i}.value`)} />
          </li>
        ))}
      </ul>
      <div className="flex justify-end">
        <Btn type="submit" loading={formState.isSubmitting}>
          Save
        </Btn>
      </div>
    </form>
  );
}

function PresetsForm({ initial }: { initial: number[] }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [value, setValue] = useState(initial.join(', '));
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          await adminApi.put('/settings/donation_presets', value.split(',').map((s) => Number(s.trim())).filter(Boolean));
          toast('Donation amounts saved.');
          void qc.invalidateQueries({ queryKey: ['settings'] });
        } catch (err) {
          toast(err instanceof ApiError ? err.message : 'Save failed.', 'error');
        } finally {
          setBusy(false);
        }
      }}
    >
      <label htmlFor="presets" className="block text-sm font-semibold text-forest">
        Preset amounts (₹), comma-separated
      </label>
      <input id="presets" className={input} value={value} onChange={(e) => setValue(e.target.value)} />
      <p className="text-xs text-muted">2–6 amounts within the server limits (DONATION_MIN_AMOUNT / DONATION_MAX_AMOUNT).</p>
      <div className="flex justify-end">
        <Btn type="submit" loading={busy}>
          Save
        </Btn>
      </div>
    </form>
  );
}

function PurposesForm({ initial }: { initial: string[] }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [value, setValue] = useState(initial.join('\n'));
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          await adminApi.put('/settings/donation_purposes', value.split('\n').map((s) => s.trim()).filter(Boolean));
          toast('Donation purposes saved.');
          void qc.invalidateQueries({ queryKey: ['settings'] });
        } catch (err) {
          toast(err instanceof ApiError ? err.message : 'Save failed.', 'error');
        } finally {
          setBusy(false);
        }
      }}
    >
      <label htmlFor="purposes" className="block text-sm font-semibold text-forest">
        Donation purposes, one per line
      </label>
      <textarea id="purposes" rows={8} className={input} value={value} onChange={(e) => setValue(e.target.value)} />
      <p className="text-xs text-muted">Shown on the donate page and enforced by the server. The first entry is the default. Past donations keep their purpose.</p>
      <div className="flex justify-end">
        <Btn type="submit" loading={busy}>
          Save
        </Btn>
      </div>
    </form>
  );
}

function PasswordForm() {
  const toast = useToast();
  const { register, handleSubmit, reset, setError, formState } = useForm<{ currentPassword: string; newPassword: string; confirm: string }>();
  const [formError, setFormError] = useState<string | null>(null);
  const save = handleSubmit(async (v) => {
    setFormError(null);
    if (v.newPassword !== v.confirm) return setError('confirm', { message: 'Passwords do not match' });
    try {
      await adminApi.put('/auth/password', { currentPassword: v.currentPassword, newPassword: v.newPassword });
      toast('Password updated. Other devices have been signed out.');
      reset();
    } catch (e) {
      setFormError(applyServerErrors(e, setError));
    }
  });
  const e = formState.errors;
  return (
    <form onSubmit={save} noValidate className="space-y-3" id="password">
      {formError && <FormAlert type="error">{formError}</FormAlert>}
      {(
        [
          ['currentPassword', 'Current password', 'current-password'],
          ['newPassword', 'New password', 'new-password'],
          ['confirm', 'Confirm new password', 'new-password'],
        ] as const
      ).map(([name, label, ac]) => (
        <div key={name}>
          <label htmlFor={`pw-${name}`} className="mb-1 block text-sm font-semibold text-forest">
            {label}
          </label>
          <input id={`pw-${name}`} type="password" autoComplete={ac} className={input} aria-invalid={!!e[name]} {...register(name, { required: `${label} is required` })} />
          {e[name] && <p className="mt-1 text-xs text-red-700">{e[name]?.message}</p>}
        </div>
      ))}
      <p className="text-xs text-muted">At least 10 characters with upper-case, lower-case and a number.</p>
      <div className="flex justify-end">
        <Btn type="submit" loading={formState.isSubmitting}>
          <KeyRound className="h-4 w-4" aria-hidden /> Update password
        </Btn>
      </div>
    </form>
  );
}

export default function SettingsPage() {
  const { data, isLoading } = useQuery({ queryKey: ['settings'], queryFn: () => adminApi.get<Record<string, any>>('/settings') });
  return (
    <>
      <PageHeader title="Settings" description="Website figures, donation options and your account." />
      {isLoading || !data ? (
        <Shimmer className="h-96" />
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <Card title="Impact statistics (homepage counters)">
            <ImpactStatsForm initial={data.impact_stats ?? { verified: false, items: [] }} />
          </Card>
          <Card title="Impact areas (Impact page)">
            <ImpactAreasForm initial={data.impact_areas ?? { verified: false, areas: [] }} />
          </Card>
          <Card title="Donation amounts">
            <PresetsForm initial={data.donation_presets ?? [100, 500, 1000, 2000]} />
          </Card>
          <Card title="Donation purposes">
            <PurposesForm initial={data.donation_purposes ?? []} />
          </Card>
          <Card title="Change your password">
            <PasswordForm />
          </Card>
        </div>
      )}
    </>
  );
}
