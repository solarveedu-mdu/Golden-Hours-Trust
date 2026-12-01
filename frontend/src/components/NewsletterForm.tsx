import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { api, ApiError } from '@/services/api';
import { useSpamGuard } from '@/hooks';
import { Honeypot } from './forms/Field';
import { Spinner } from './ui/Elements';
import { cn } from '@/utils';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Newsletter sign-up. Deliberately dependency-light (no form/validation libraries) because it
 * appears on every page — this keeps those libraries out of the homepage's initial JavaScript.
 */
export function NewsletterForm({ source = 'website', light = true }: { source?: string; light?: boolean }) {
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const guard = useSpamGuard();
  const id = `nl-${source}`;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const value = email.trim();
    if (!EMAIL_RE.test(value)) return setError('Please enter a valid email address');
    setError(null);
    setBusy(true);
    try {
      await api.newsletter({ email: value, source, ...guard.meta() });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? (err.fields.email ?? err.message) : 'Subscription failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative">
      <AnimatePresence mode="wait">
        {done ? (
          <motion.p
            key="done"
            role="status"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={cn('flex items-center gap-3 rounded-full px-6 py-4 font-semibold', light ? 'bg-white/10 text-white' : 'bg-forest/5 text-forest')}
          >
            <CheckCircle2 className="h-5 w-5 text-gold" aria-hidden /> Thank you! You are now subscribed.
          </motion.p>
        ) : (
          <motion.form key="form" onSubmit={submit} noValidate exit={{ opacity: 0, y: -10 }}>
            <Honeypot inputRef={guard.honeypotRef} />
            <div className={cn('flex flex-col gap-3 rounded-[28px] p-2 sm:flex-row sm:rounded-full', light ? 'bg-white/10 ring-1 ring-white/20' : 'bg-white ring-1 ring-forest/10')}>
              <label htmlFor={id} className="sr-only">
                Email address
              </label>
              <input
                id={id}
                type="email"
                autoComplete="email"
                placeholder="Your email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? `${id}-err` : undefined}
                className={cn('min-h-12 flex-1 bg-transparent px-5 outline-none', light ? 'text-white placeholder:text-white/55' : 'text-charcoal placeholder:text-muted')}
              />
              <motion.button
                whileTap={{ scale: 0.97 }}
                disabled={busy}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-gold px-7 font-semibold text-deep transition hover:bg-gold-light disabled:opacity-70"
              >
                {busy ? (
                  <Spinner />
                ) : (
                  <>
                    Subscribe <ArrowRight className="h-4 w-4" aria-hidden />
                  </>
                )}
              </motion.button>
            </div>
            {error && (
              <p id={`${id}-err`} role="alert" className={cn('mt-3 px-5 text-sm', light ? 'text-gold-light' : 'text-red-700')}>
                {error}
              </p>
            )}
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}
