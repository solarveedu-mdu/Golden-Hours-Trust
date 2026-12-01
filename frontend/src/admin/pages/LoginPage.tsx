import { FadeImg } from '@/components/ui/Img';
import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Eye, EyeOff, Lock } from 'lucide-react';
import { ApiError } from '@/services/api';
import { FormAlert } from '@/components/forms/Field';
import { imageUrl } from '@/utils';
import { HERO_IMAGE } from '@/assets/images';
import { useAuth } from '../auth';
import { LogoMark } from '@/components/Logo';
import { Btn } from '../components/ui';
import { useSiteName } from '@/context/OrganizationContext';

export default function LoginPage() {
  const { user, login } = useAuth();
  const siteName = useSiteName();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/admin';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={from} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email || !password) return setError('Please enter your email and password.');
    setError(null);
    setBusy(true);
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  const input =
    'min-h-12 w-full rounded-xl border border-forest/15 bg-ivory/60 px-4 text-sm text-charcoal outline-none transition-colors placeholder:text-muted/70 focus:border-gold focus:bg-white focus:ring-4 focus:ring-gold/20';

  return (
    <main className="grid min-h-screen grid-cols-1 bg-ivory font-sans lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-deep lg:block">
        <div className="absolute inset-0 opacity-40"><FadeImg src={imageUrl(HERO_IMAGE, 1200)} alt="" className="h-full w-full object-cover" /></div>
        <div className="absolute inset-0 bg-gradient-to-t from-deep via-deep/60 to-transparent" />
        <div className="absolute bottom-0 p-12 text-white">
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-gold">{siteName}</p>
          <p className="mt-4 max-w-md font-display text-5xl leading-tight">Every update here reaches someone who needs it.</p>
        </div>
      </div>
      <div className="relative flex items-center justify-center overflow-hidden px-5 py-10 sm:px-8">
        {/* Soft brand glow behind the card */}
        <div aria-hidden className="pointer-events-none absolute -top-32 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-gold/20 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-40 -right-24 h-80 w-80 rounded-full bg-forest/10 blur-3xl" />
        <motion.form
          onSubmit={submit}
          noValidate
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="relative w-full max-w-md rounded-3xl bg-white/90 p-7 shadow-[0_24px_60px_-28px_rgb(10_36_26/0.35)] ring-1 ring-forest/5 backdrop-blur sm:p-10"
          aria-labelledby="login-title"
        >
          <div className="flex flex-col items-center text-center">
            <LogoMark size="lg" />
            <p className="mt-4 text-[0.7rem] font-bold uppercase tracking-[0.3em] text-gold-deep">{siteName}</p>
            <h1 id="login-title" className="mt-2 font-sans text-2xl font-bold text-forest sm:text-[1.7rem]">
              Sign in to the dashboard
            </h1>
            <p className="mt-1.5 text-sm text-muted">Authorised staff only.</p>
          </div>
          <div className="mt-8 space-y-5">
            {error && <FormAlert type="error">{error}</FormAlert>}
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-forest">
                Email
              </label>
              <input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className={input} required />
            </div>
            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-semibold text-forest">
                Password
              </label>
              <div className="relative">
                <input id="password" type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={`${input} pr-12`} required />
                <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-muted hover:text-forest" aria-label={show ? 'Hide password' : 'Show password'}>
                  {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <Btn type="submit" loading={busy} className="mt-2 w-full">
              <Lock className="h-4 w-4" aria-hidden /> Sign in
            </Btn>
          </div>
          <div className="mt-8 border-t border-forest/10 pt-6 text-center text-sm">
            <a href="/" className="inline-flex items-center gap-1.5 font-semibold text-forest transition-colors hover:text-gold-deep">
              <ArrowLeft className="h-4 w-4" aria-hidden /> Back to website
            </a>
          </div>
        </motion.form>
      </div>
    </main>
  );
}
