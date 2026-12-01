import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type RefObject, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, Check, CheckCircle2 } from 'lucide-react';
import { cn } from '@/utils';

const control =
  'w-full rounded-2xl border bg-white px-4 py-3.5 text-[15px] text-charcoal shadow-[inset_0_1px_2px_rgb(0_0_0/0.03)] outline-none transition placeholder:text-muted/60 focus:border-gold focus:ring-4 focus:ring-gold/20 disabled:opacity-60';

interface FieldShellProps {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  id: string;
  children: ReactNode;
  className?: string;
}

function FieldShell({ label, error, hint, required, id, children, className }: FieldShellProps) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-2 block text-sm font-semibold text-forest">
        {label} {required ? <span className="text-gold-deep" aria-hidden>*</span> : <span className="font-normal text-muted">(optional)</span>}
      </label>
      {children}
      <AnimatePresence initial={false}>
        {error ? (
          <motion.p
            id={`${id}-error`}
            role="alert"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-2 flex items-center gap-1.5 text-sm text-red-700"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden /> {error}
          </motion.p>
        ) : hint ? (
          <p id={`${id}-hint`} className="mt-2 text-xs text-muted">
            {hint}
          </p>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

type Base = { label: string; error?: string; hint?: string; className?: string };

export const Input = forwardRef<HTMLInputElement, Base & InputHTMLAttributes<HTMLInputElement>>(
  ({ label, error, hint, className, required, ...props }, ref) => {
    const id = useId();
    return (
      <FieldShell label={label} error={error} hint={hint} required={required} id={id} className={className}>
        <input
          ref={ref}
          id={id}
          aria-invalid={Boolean(error)}
          aria-required={required}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          className={cn(control, error ? 'border-red-400' : 'border-forest/15')}
          {...props}
        />
      </FieldShell>
    );
  },
);
Input.displayName = 'Input';

export const Textarea = forwardRef<HTMLTextAreaElement, Base & TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ label, error, hint, className, required, ...props }, ref) => {
    const id = useId();
    return (
      <FieldShell label={label} error={error} hint={hint} required={required} id={id} className={className}>
        <textarea
          ref={ref}
          id={id}
          rows={5}
          aria-invalid={Boolean(error)}
          aria-required={required}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          className={cn(control, 'resize-y', error ? 'border-red-400' : 'border-forest/15')}
          {...props}
        />
      </FieldShell>
    );
  },
);
Textarea.displayName = 'Textarea';

export const Select = forwardRef<HTMLSelectElement, Base & SelectHTMLAttributes<HTMLSelectElement> & { options: readonly string[]; placeholder?: string }>(
  ({ label, error, hint, className, required, options, placeholder, ...props }, ref) => {
    const id = useId();
    return (
      <FieldShell label={label} error={error} hint={hint} required={required} id={id} className={className}>
        <select
          ref={ref}
          id={id}
          aria-invalid={Boolean(error)}
          aria-required={required}
          aria-describedby={error ? `${id}-error` : undefined}
          className={cn(
            control,
            "appearance-none bg-[url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='none' stroke='%23123B2A' stroke-width='2'%3E%3Cpath d='m4 6 4 4 4-4'/%3E%3C/svg%3E\")] bg-[right_1rem_center] bg-no-repeat pr-10",
            error ? 'border-red-400' : 'border-forest/15',
          )}
          {...props}
        >
          {placeholder && <option value="">{placeholder}</option>}
          {options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      </FieldShell>
    );
  },
);
Select.displayName = 'Select';

export const Checkbox = forwardRef<HTMLInputElement, { label: ReactNode; error?: string } & InputHTMLAttributes<HTMLInputElement>>(
  ({ label, error, ...props }, ref) => {
    const id = useId();
    return (
      <div>
        <label htmlFor={id} className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-charcoal">
          <span className="relative mt-0.5 grid h-5 w-5 shrink-0 place-items-center">
            <input ref={ref} id={id} type="checkbox" className="peer absolute inset-0 cursor-pointer appearance-none rounded-md border border-forest/30 bg-white transition checked:border-forest checked:bg-forest" aria-invalid={Boolean(error)} {...props} />
            <Check className="pointer-events-none relative h-3.5 w-3.5 text-gold opacity-0 peer-checked:opacity-100" aria-hidden />
          </span>
          <span>{label}</span>
        </label>
        {error && (
          <p role="alert" className="mt-2 flex items-center gap-1.5 text-sm text-red-700">
            <AlertCircle className="h-4 w-4" aria-hidden /> {error}
          </p>
        )}
      </div>
    );
  },
);
Checkbox.displayName = 'Checkbox';

/** Multi-select pill group (skills, interests…). */
export function ChipGroup({
  label,
  options,
  value,
  onChange,
  error,
  required,
}: {
  label: string;
  options: readonly string[];
  value: string[];
  onChange: (v: string[]) => void;
  error?: string;
  required?: boolean;
}) {
  const id = useId();
  const toggle = (o: string) => onChange(value.includes(o) ? value.filter((v) => v !== o) : [...value, o]);
  return (
    <fieldset aria-describedby={error ? `${id}-error` : undefined}>
      <legend className="mb-3 block text-sm font-semibold text-forest">
        {label} {required && <span className="text-gold-deep" aria-hidden>*</span>}
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = value.includes(o);
          return (
            <motion.button
              key={o}
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={() => toggle(o)}
              aria-pressed={on}
              className={cn(
                'inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition',
                on ? 'border-forest bg-forest text-white' : 'border-forest/15 bg-white text-charcoal hover:border-gold',
              )}
            >
              {on && <Check className="h-3.5 w-3.5 text-gold" aria-hidden />}
              {o}
            </motion.button>
          );
        })}
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-2 flex items-center gap-1.5 text-sm text-red-700">
          <AlertCircle className="h-4 w-4" aria-hidden /> {error}
        </p>
      )}
    </fieldset>
  );
}

/** Off-screen honeypot field — real users never see or fill it. */
export function Honeypot({ inputRef }: { inputRef: RefObject<HTMLInputElement | null> }) {
  return (
    <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', top: 'auto', width: 1, height: 1, overflow: 'hidden' }}>
      <label>
        Leave this field empty
        <input ref={inputRef} type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
      </label>
    </div>
  );
}

export function FormAlert({ type, children }: { type: 'error' | 'success'; children: ReactNode }) {
  return (
    <motion.div
      role={type === 'error' ? 'alert' : 'status'}
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        'flex items-start gap-3 rounded-2xl px-5 py-4 text-sm',
        type === 'error' ? 'border border-red-200 bg-red-50 text-red-800' : 'border border-forest/15 bg-forest/5 text-forest',
      )}
    >
      {type === 'error' ? <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />}
      <div>{children}</div>
    </motion.div>
  );
}
