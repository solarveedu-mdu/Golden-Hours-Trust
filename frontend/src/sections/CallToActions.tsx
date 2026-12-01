import { motion } from 'framer-motion';
import { HandHeart, HeartHandshake, Sparkles } from 'lucide-react';
import { ButtonLink } from '@/components/ui/Button';
import { Img } from '@/components/ui/Img';
import { ParallaxLayer, Reveal, TextReveal } from '@/components/ui/Motion';
import { DONATE_IMAGE, VOLUNTEER_IMAGE } from '@/assets/images';
import { useHomeSection } from './home/homeContent';

/** Full-bleed CTA background: horizontal reveal on entry, then scroll parallax (desktop). */
function ParallaxBg({ src }: { src: string }) {
  return (
    <ParallaxLayer strength={10} className="-z-10">
      <Img src={src} alt="" variant="volunteer" className="h-full w-full object-cover" />
    </ParallaxLayer>
  );
}

export function VolunteerCTA() {
  const c = useHomeSection('volunteer_cta');
  return (
    <section className="relative isolate overflow-hidden py-28 sm:py-36" aria-labelledby="volunteer-cta">
      <ParallaxBg src={c?.image || VOLUNTEER_IMAGE} />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-deep/95 via-forest/85 to-forest/40" aria-hidden />
      <div className="container-page">
        <div className="max-w-2xl" id="volunteer-cta">
          <Reveal>
            <span className="eyebrow eyebrow-light">Become a Volunteer</span>
          </Reveal>
          <TextReveal accent="text-gold-sheen" text={c?.title || 'Be the Reason Someone Smiles Today.'} className="mt-6 text-5xl font-semibold text-white sm:text-6xl" />
          <Reveal delay={0.2}>
            <p className="mt-6 text-lg leading-relaxed text-white/80">
              {c?.subtitle ||
                'Share your time, skills and compassion. Whether you can teach, organise, design, heal or simply lend a hand — there is a place for you in our volunteer family.'}
            </p>
          </Reveal>
          <Reveal delay={0.3}>
            <ButtonLink to={c?.ctaUrl || '/volunteer'} size="lg" className="mt-10" icon={<HandHeart className="h-5 w-5" />}>
              {c?.ctaLabel || 'Join Our Volunteer Team'}
            </ButtonLink>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

export function DonationCTA() {
  const c = useHomeSection('donation_cta');
  return (
    <section className="section" aria-labelledby="donate-cta">
      <div className="container-page">
        <Reveal>
          <div className="grain relative isolate overflow-hidden rounded-[2.5rem] bg-forest px-8 py-16 sm:px-16 sm:py-20 lg:py-24">
            <ParallaxBg src={c?.image || DONATE_IMAGE} />
            <div className="absolute inset-0 -z-10 bg-gradient-to-br from-forest via-forest/95 to-deep/80" aria-hidden />
            <motion.div
              aria-hidden
              className="absolute -right-20 -top-20 -z-10 h-80 w-80 rounded-full border border-gold/20"
              animate={{ rotate: 360 }}
              transition={{ duration: 60, repeat: Infinity, ease: 'linear' }}
            />
            <div className="grid items-center gap-10 lg:grid-cols-[1.4fr_1fr]">
              <div id="donate-cta">
                <span className="eyebrow eyebrow-light">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden /> Make a donation
                </span>
                <TextReveal accent="text-gold-sheen" text={c?.title || 'Your Small Contribution Can Create a Big Change.'} className="mt-6 text-4xl font-semibold text-white sm:text-5xl lg:text-6xl" />
                <p className="mt-6 max-w-xl text-lg text-white/75">
                  {c?.subtitle || 'Every rupee is used with care and accountability — for education, healthcare, nutrition and dignified livelihoods.'}
                </p>
              </div>
              <div className="flex flex-col gap-4 sm:flex-row lg:flex-col lg:items-end">
                <ButtonLink to={c?.ctaUrl || '/donate'} size="lg" icon={<HeartHandshake className="h-5 w-5" />}>
                  {c?.ctaLabel || 'Donate Now'}
                </ButtonLink>
                <ButtonLink to="/about" size="lg" variant="outline-light">
                  Support Our Mission
                </ButtonLink>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
