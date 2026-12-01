import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MailX, CheckCircle2 } from 'lucide-react';
import { Seo } from '@/components/ui/Seo';
import { Button, ButtonLink } from '@/components/ui/Button';
import { FormAlert } from '@/components/forms/Field';
import { Spinner } from '@/components/ui/Elements';
import { api, ApiError } from '@/services/api';

/** Newsletter unsubscribe — requires an explicit click (prevents link scanners from unsubscribing people). */
export default function UnsubscribePage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [state, setState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [error, setError] = useState('');

  const confirm = async () => {
    setState('loading');
    try {
      await api.unsubscribe(token);
      setState('done');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong.');
      setState('error');
    }
  };

  return (
    <>
      <Seo title="Unsubscribe" description="Unsubscribe from the Golden Heart Trust newsletter." noindex />
      <section className="grid min-h-screen place-items-center bg-gradient-to-b from-forest to-ivory px-5 pb-20 pt-header">
        <div className="card w-full max-w-lg p-10 text-center">
          {state === 'done' ? (
            <>
              <CheckCircle2 className="mx-auto h-14 w-14 text-gold-deep" aria-hidden />
              <h1 className="mt-6 text-4xl font-semibold">You have been unsubscribed</h1>
              <p className="mt-3 text-muted">You will no longer receive our newsletter. Thank you for your support.</p>
              <ButtonLink to="/" className="mt-8">
                Back to Home
              </ButtonLink>
            </>
          ) : (
            <>
              <MailX className="mx-auto h-14 w-14 text-gold-deep" aria-hidden />
              <h1 className="mt-6 text-4xl font-semibold">Unsubscribe from our newsletter?</h1>
              <p className="mt-3 text-muted">We'll be sorry to see you go. You can subscribe again at any time.</p>
              {state === 'error' && (
                <div className="mt-6 text-left">
                  <FormAlert type="error">{error}</FormAlert>
                </div>
              )}
              {!token ? (
                <div className="mt-6 text-left">
                  <FormAlert type="error">This unsubscribe link is incomplete. Please use the link from your email.</FormAlert>
                </div>
              ) : (
                <Button className="mt-8" onClick={confirm} disabled={state === 'loading'} icon={state === 'loading' ? <Spinner /> : undefined}>
                  Confirm unsubscribe
                </Button>
              )}
            </>
          )}
        </div>
      </section>
    </>
  );
}
