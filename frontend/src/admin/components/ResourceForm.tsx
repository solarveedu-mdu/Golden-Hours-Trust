import { useEffect, useState } from 'react';
import { Controller, useFieldArray, useForm, type Control, type FieldValues } from 'react-hook-form';
import { Plus, Trash2 } from 'lucide-react';
import { applyServerErrors } from '@/components/forms/schemas';
import { FormAlert } from '@/components/forms/Field';
import { cn } from '@/utils';
import { ImageField } from './ImageField';
import { Btn, Switch } from './ui';

export type FieldType = 'text' | 'textarea' | 'number' | 'date' | 'datetime' | 'select' | 'switch' | 'image' | 'list' | 'email' | 'password' | 'url';

export interface FieldDef {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  hint?: string;
  placeholder?: string;
  options?: { value: string; label: string }[];
  /** Grid span on wide forms. */
  full?: boolean;
  rows?: number;
  min?: number;
  max?: number;
  /** Only shown when creating / editing. */
  only?: 'create' | 'edit';
}

const control =
  'w-full rounded-xl border border-forest/15 bg-white px-3.5 py-3 text-sm text-charcoal outline-none transition focus:border-gold focus:ring-4 focus:ring-gold/20 aria-[invalid=true]:border-red-400';

/** Convert API values to form-friendly values (dates → input strings, null → ''). */
export function toFormValues(fields: FieldDef[], row: Record<string, unknown> | null, defaults: Record<string, unknown> = {}) {
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    const v = row ? row[f.name] : defaults[f.name];
    if (f.type === 'date') out[f.name] = typeof v === 'string' ? v.slice(0, 10) : '';
    else if (f.type === 'datetime') {
      if (typeof v === 'string') {
        const d = new Date(v);
        out[f.name] = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
      } else out[f.name] = '';
    } else if (f.type === 'switch') out[f.name] = Boolean(v ?? defaults[f.name] ?? false);
    else if (f.type === 'list') out[f.name] = (Array.isArray(v) ? v : []).map((value: string) => ({ value }));
    else if (f.type === 'image') out[f.name] = v ?? null;
    else if (f.type === 'password') out[f.name] = '';
    else out[f.name] = v === null || v === undefined ? '' : String(v);
  }
  return out;
}

/** Convert form values back to the API payload. */
function toPayload(fields: FieldDef[], values: Record<string, unknown>, isEdit: boolean) {
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    if ((f.only === 'create' && isEdit) || (f.only === 'edit' && !isEdit)) continue;
    const v = values[f.name];
    if (f.type === 'list') out[f.name] = ((v as { value: string }[]) ?? []).map((x) => x.value.trim()).filter(Boolean);
    else if (f.type === 'datetime') out[f.name] = v ? new Date(String(v)).toISOString() : null;
    else if (f.type === 'number') out[f.name] = v === '' ? (f.required ? v : null) : Number(v);
    else if (f.type === 'password') {
      if (v) out[f.name] = v;
    } else out[f.name] = v;
  }
  return out;
}

function ListField({ control: ctl, name, label }: { control: Control<FieldValues>; name: string; label: string }) {
  const { fields, append, remove } = useFieldArray({ control: ctl, name });
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold text-forest">{label}</legend>
      <div className="space-y-2">
        {fields.map((f, i) => (
          <div key={f.id} className="flex gap-2">
            <Controller control={ctl} name={`${name}.${i}.value`} render={({ field }) => <input {...field} aria-label={`${label} ${i + 1}`} className={control} />} />
            <button type="button" onClick={() => remove(i)} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-red-600 hover:bg-red-50" aria-label={`Remove ${label} ${i + 1}`}>
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
      <button type="button" onClick={() => append({ value: '' })} className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-forest hover:text-gold-deep">
        <Plus className="h-4 w-4" aria-hidden /> Add item
      </button>
    </fieldset>
  );
}

/**
 * Config-driven create/edit form. Server-side validation is authoritative: field errors from
 * the API (422) are mapped back onto the matching inputs.
 */
export function ResourceForm({
  fields,
  initial,
  defaults,
  isEdit,
  onSubmit,
  onCancel,
  submitLabel = 'Save',
  formId,
}: {
  fields: FieldDef[];
  initial: Record<string, unknown> | null;
  defaults?: Record<string, unknown>;
  isEdit: boolean;
  onSubmit: (payload: Record<string, unknown>) => Promise<void>;
  onCancel?: () => void;
  submitLabel?: string;
  formId?: string;
}) {
  const visible = fields.filter((f) => !((f.only === 'create' && isEdit) || (f.only === 'edit' && !isEdit)));
  const {
    register,
    handleSubmit,
    control: ctl,
    reset,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<FieldValues>({ defaultValues: toFormValues(fields, initial, defaults) });
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => reset(toFormValues(fields, initial, defaults)), [initial, fields, defaults, reset]);

  const submit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await onSubmit(toPayload(fields, values, isEdit));
    } catch (e) {
      setFormError(applyServerErrors(e, setError));
    }
  });

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (!isDirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [isDirty]);

  const err = (n: string) => errors[n]?.message as string | undefined;

  return (
    <form id={formId} onSubmit={submit} noValidate className="space-y-5">
      {formError && <FormAlert type="error">{formError}</FormAlert>}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        {visible.map((f) => {
          const id = `f-${f.name}`;
          const span = f.full || ['textarea', 'image', 'list'].includes(f.type) ? 'sm:col-span-2' : '';
          if (f.type === 'image') {
            return (
              <div key={f.name} className={span}>
                <Controller
                  control={ctl}
                  name={f.name}
                  rules={f.required ? { required: `${f.label} is required` } : undefined}
                  render={({ field }) => <ImageField label={f.label} value={field.value as string | null} onChange={field.onChange} error={err(f.name)} required={f.required} hint={f.hint} />}
                />
              </div>
            );
          }
          if (f.type === 'list') {
            return (
              <div key={f.name} className={span}>
                <ListField control={ctl} name={f.name} label={f.label} />
              </div>
            );
          }
          if (f.type === 'switch') {
            return (
              <div key={f.name} className={cn('flex items-center justify-between gap-4 rounded-xl border border-forest/10 bg-white px-4 py-3', span)}>
                <div>
                  <p className="text-sm font-semibold text-forest">{f.label}</p>
                  {f.hint && <p className="text-xs text-muted">{f.hint}</p>}
                  {err(f.name) && <p className="text-xs text-red-700">{err(f.name)}</p>}
                </div>
                <Controller control={ctl} name={f.name} render={({ field }) => <Switch checked={Boolean(field.value)} onChange={field.onChange} label={f.label} />} />
              </div>
            );
          }
          const common = {
            id,
            'aria-invalid': Boolean(err(f.name)),
            'aria-describedby': err(f.name) ? `${id}-err` : f.hint ? `${id}-hint` : undefined,
            className: control,
            placeholder: f.placeholder,
            ...register(f.name, f.required && !(f.type === 'password' && isEdit) ? { required: `${f.label} is required` } : undefined),
          };
          return (
            <div key={f.name} className={span}>
              <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-forest">
                {f.label} {f.required && !(f.type === 'password' && isEdit) && <span className="text-gold-deep">*</span>}
              </label>
              {f.type === 'textarea' ? (
                <textarea rows={f.rows ?? 4} {...common} />
              ) : f.type === 'select' ? (
                <select {...common}>
                  {!f.required && <option value="">— None —</option>}
                  {f.options?.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type={{ text: 'text', number: 'number', date: 'date', datetime: 'datetime-local', email: 'email', password: 'password', url: 'url' }[f.type as 'text']}
                  min={f.min}
                  max={f.max}
                  autoComplete={f.type === 'password' ? 'new-password' : 'off'}
                  {...common}
                />
              )}
              {err(f.name) ? (
                <p id={`${id}-err`} role="alert" className="mt-1.5 text-xs text-red-700">
                  {err(f.name)}
                </p>
              ) : f.hint ? (
                <p id={`${id}-hint`} className="mt-1.5 text-xs text-muted">
                  {f.hint}
                </p>
              ) : null}
            </div>
          );
        })}
      </div>
      {!formId && (
        <div className="flex justify-end gap-3 pt-2">
          {onCancel && (
            <Btn type="button" variant="ghost" onClick={onCancel}>
              Cancel
            </Btn>
          )}
          <Btn type="submit" loading={isSubmitting}>
            {submitLabel}
          </Btn>
        </div>
      )}
      {formId && <input type="hidden" data-submitting={isSubmitting} />}
    </form>
  );
}
