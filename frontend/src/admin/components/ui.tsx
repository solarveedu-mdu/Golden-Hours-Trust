import { createContext, forwardRef, useCallback, useContext, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, Loader2, X, XCircle } from 'lucide-react';
import { useBodyScrollLock } from '@/hooks';
import { cn } from '@/utils';

// ───────── Toasts ─────────

type ToastKind = 'success' | 'error' | 'info';
interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
}
const ToastContext = createContext<(message: string, kind?: ToastKind) => void>(() => undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((message: string, kind: ToastKind = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-3), { id, kind, message }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 6000 : 3500);
  }, []);
  const Icon = { success: CheckCircle2, error: XCircle, info: Info };
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-4 bottom-4 z-[300] flex flex-col items-center gap-2 sm:inset-x-auto sm:right-6 sm:items-end" aria-live="polite">
        <AnimatePresence>
          {toasts.map((t) => {
            const I = Icon[t.kind];
            return (
              <motion.div
                key={t.id}
                layout
                initial={{ opacity: 0, y: 16, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: 40 }}
                role={t.kind === 'error' ? 'alert' : 'status'}
                className={cn(
                  'pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl px-4 py-3 text-sm shadow-lift ring-1',
                  t.kind === 'error' ? 'bg-white text-red-800 ring-red-200' : 'bg-forest text-white ring-white/10',
                )}
              >
                <I className={cn('mt-0.5 h-4 w-4 shrink-0', t.kind === 'error' ? 'text-red-600' : 'text-gold')} aria-hidden />
                <span className="flex-1">{t.message}</span>
                <button onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))} aria-label="Dismiss" className="opacity-60 hover:opacity-100">
                  <X className="h-4 w-4" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}
// eslint-disable-next-line react-refresh/only-export-components
export const useToast = () => useContext(ToastContext);

// ───────── Drawer / modal ─────────

/** Side drawer on desktop, bottom sheet style on mobile. Focus-managed, Esc to close. */
export function Drawer({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  width = 'max-w-2xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  width?: string;
}) {
  const id = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  useBodyScrollLock(open);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const t = setTimeout(() => panelRef.current?.querySelector<HTMLElement>('input,textarea,select,button')?.focus(), 50);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, [open, onClose]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[200]">
          <motion.div className="absolute inset-0 bg-deep/50 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={id}
            className={cn('absolute inset-y-0 right-0 flex w-full flex-col bg-ivory shadow-2xl', width)}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 34, stiffness: 320 }}
          >
            <header className="flex items-start justify-between gap-4 border-b border-forest/10 bg-white px-5 py-4 sm:px-7">
              <div className="min-w-0">
                <h2 id={id} className="truncate font-sans text-lg font-bold text-forest">
                  {title}
                </h2>
                {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
              </div>
              <button onClick={onClose} className="grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-cream" aria-label="Close panel">
                <X className="h-5 w-5" />
              </button>
            </header>
            <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-6 sm:px-7">{children}</div>
            {footer && <footer className="flex flex-wrap justify-end gap-3 border-t border-forest/10 bg-white px-5 py-4 sm:px-7">{footer}</footer>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

// ───────── Confirm dialog ─────────

interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
}
const ConfirmContext = createContext<(o: ConfirmOptions) => Promise<boolean>>(async () => false);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null);
  const confirm = useCallback((o: ConfirmOptions) => new Promise<boolean>((resolve) => setState({ ...o, resolve })), []);
  const close = (v: boolean) => {
    state?.resolve(v);
    setState(null);
  };
  const okRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!state) return;
    okRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {createPortal(
        <AnimatePresence>
          {state && (
            <motion.div className="fixed inset-0 z-[250] grid place-items-center bg-deep/50 p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <motion.div
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="confirm-title"
                aria-describedby="confirm-msg"
                className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl"
                initial={{ scale: 0.95, y: 10 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.95, opacity: 0 }}
              >
                <div className="flex gap-4">
                  <span className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-full', state.danger ? 'bg-red-50 text-red-600' : 'bg-cream text-gold-deep')}>
                    <AlertTriangle className="h-5 w-5" aria-hidden />
                  </span>
                  <div>
                    <h2 id="confirm-title" className="font-sans text-lg font-bold text-forest">
                      {state.title}
                    </h2>
                    <p id="confirm-msg" className="mt-1 text-sm text-muted">
                      {state.message}
                    </p>
                  </div>
                </div>
                <div className="mt-6 flex justify-end gap-3">
                  <Btn variant="ghost" onClick={() => close(false)}>
                    Cancel
                  </Btn>
                  <Btn ref={okRef} variant={state.danger ? 'danger' : 'primary'} onClick={() => close(true)}>
                    {state.confirmLabel ?? 'Confirm'}
                  </Btn>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </ConfirmContext.Provider>
  );
}
// eslint-disable-next-line react-refresh/only-export-components
export const useConfirm = () => useContext(ConfirmContext);

// ───────── Buttons (compact admin variants) ─────────


type BtnVariant = 'primary' | 'gold' | 'ghost' | 'outline' | 'danger';
export const Btn = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; loading?: boolean; size?: 'sm' | 'md' }>(
  ({ variant = 'primary', loading, size = 'md', className, children, disabled, ...rest }, ref) => (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl font-semibold transition-[background-color,color,box-shadow,transform] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-60',
        size === 'sm' ? 'min-h-9 px-3 text-xs' : 'min-h-11 px-4 text-sm',
        {
          primary: 'bg-forest text-white hover:bg-emerald',
          gold: 'bg-gold text-deep hover:bg-gold-light',
          ghost: 'text-forest hover:bg-forest/5',
          outline: 'border border-forest/15 bg-white text-forest hover:border-forest/40',
          danger: 'bg-red-600 text-white hover:bg-red-700',
        }[variant],
        className,
      )}
      {...rest}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  ),
);
Btn.displayName = 'Btn';

// ───────── Small pieces ─────────

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn('relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-50', checked ? 'bg-emerald' : 'bg-forest/20')}
    >
      <span className={cn('inline-block h-5 w-5 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-[22px]' : 'translate-x-0.5')} />
    </button>
  );
}

const PILL: Record<string, string> = {
  SUCCESS: 'bg-emerald/10 text-emerald',
  CAPTURED: 'bg-emerald/10 text-emerald',
  PROCESSED: 'bg-emerald/10 text-emerald',
  LIVE: 'bg-emerald/10 text-emerald',
  AUTHORIZED: 'bg-sky-50 text-sky-800',
  PENDING: 'bg-champagne/50 text-gold-deep',
  REFUNDED: 'bg-violet-50 text-violet-800',
  PARTIALLY_REFUNDED: 'bg-violet-50 text-violet-800',
  IGNORED: 'bg-forest/5 text-muted',
  TEST: 'bg-amber-100 text-amber-900',
  ACTIVE: 'bg-emerald/10 text-emerald',
  ACCEPTED: 'bg-emerald/10 text-emerald',
  RESOLVED: 'bg-emerald/10 text-emerald',
  SUBSCRIBED: 'bg-emerald/10 text-emerald',
  CONFIRMED: 'bg-emerald/10 text-emerald',
  PUBLISHED: 'bg-emerald/10 text-emerald',
  FAILED: 'bg-red-50 text-red-700',
  DECLINED: 'bg-red-50 text-red-700',
  CANCELLED: 'bg-red-50 text-red-700',
  UNSUBSCRIBED: 'bg-forest/5 text-muted',
  DRAFT: 'bg-forest/5 text-muted',
  COMPLETED: 'bg-forest/10 text-forest',
  CREATED: 'bg-champagne/50 text-gold-deep',
  UPCOMING: 'bg-champagne/50 text-gold-deep',
  RECEIVED: 'bg-champagne/50 text-gold-deep',
  NEW: 'bg-champagne/50 text-gold-deep',
  CONTACTED: 'bg-sky-50 text-sky-800',
  IN_PROGRESS: 'bg-sky-50 text-sky-800',
  WAITLISTED: 'bg-sky-50 text-sky-800',
  SAMPLE: 'bg-champagne/50 text-gold-deep',
  SUPER_ADMIN: 'bg-gold/20 text-gold-deep',
  EDITOR: 'bg-forest/5 text-forest',
};
export function Pill({ value, label }: { value: string; label?: string }) {
  return (
    <span className={cn('inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide', PILL[value] ?? 'bg-forest/5 text-forest')}>
      {label ?? value.replace(/_/g, ' ').toLowerCase()}
    </span>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="font-sans text-2xl font-bold tracking-tight text-forest sm:text-[1.7rem]">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ children, className, title, action }: { children: ReactNode; className?: string; title?: string; action?: ReactNode }) {
  return (
    <section className={cn('rounded-2xl bg-white p-5 shadow-soft ring-1 ring-forest/5 sm:p-6', className)}>
      {title && (
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-sans text-base font-bold text-forest">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Shimmer({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-xl bg-forest/[0.06]', className)} aria-hidden />;
}

export function Empty({ title, message, action }: { title: string; message?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-cream text-gold-deep">
        <Info className="h-5 w-5" aria-hidden />
      </span>
      <p className="mt-2 font-semibold text-forest">{title}</p>
      {message && <p className="max-w-sm text-sm text-muted">{message}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export const fmtINR = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);
export const fmtDate = (iso?: string | null, withTime = false) =>
  iso
    ? new Intl.DateTimeFormat('en-IN', withTime ? { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' } : { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso))
    : '—';
