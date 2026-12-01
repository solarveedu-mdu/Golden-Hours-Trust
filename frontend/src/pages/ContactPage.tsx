import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Mail, MapPin, Phone, Send } from 'lucide-react';
import { Seo } from '@/components/ui/Seo';
import { PageHero } from '@/components/PageHero';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Elements';
import { Reveal, Stagger, StaggerItem } from '@/components/ui/Motion';
import { FormAlert, Honeypot, Input, Textarea } from '@/components/forms/Field';
import { applyServerErrors, emailField, nameField, optionalPhoneField } from '@/components/forms/schemas';
import { FacebookIcon, InstagramIcon, LinkedinIcon, WhatsappIcon, XIcon, YoutubeIcon } from '@/components/ui/SocialIcons';
import { useOrganization, useSiteName } from '@/context/OrganizationContext';
import { useSpamGuard } from '@/hooks';
import { api } from '@/services/api';
import { CONTACT_HERO } from '@/assets/images';
import { whatsappLink } from '@/utils';

const schema = z.object({
  fullName: nameField,
  email: emailField,
  phone: optionalPhoneField,
  subject: z.string().trim().min(3, 'Please add a subject').max(180),
  message: z.string().trim().min(10, 'Please write at least 10 characters').max(3000),
});
type Values = z.infer<typeof schema>;

const SOCIAL = [
  { key: 'facebook', icon: FacebookIcon, label: 'Facebook' },
  { key: 'instagram', icon: InstagramIcon, label: 'Instagram' },
  { key: 'x', icon: XIcon, label: 'X (Twitter)' },
  { key: 'youtube', icon: YoutubeIcon, label: 'YouTube' },
  { key: 'linkedin', icon: LinkedinIcon, label: 'LinkedIn' },
] as const;

export default function ContactPage() {
  const { org } = useOrganization();
  const siteName = useSiteName();
  const [done, setDone] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const guard = useSpamGuard();
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  const onSubmit = async (v: Values) => {
    setFormError(null);
    try {
      const res = await api.contact({ ...v, phone: v.phone || undefined, ...guard.meta() });
      setDone(res.data.referenceId);
      reset();
      guard.reset();
    } catch (e) {
      setFormError(applyServerErrors(e, setError));
    }
  };

  const c = org?.contact;
  const mapQuery = c?.latitude && c.longitude ? `${c.latitude},${c.longitude}` : c?.hasAddress ? c.address : null;
  const socials = SOCIAL.filter((s) => org?.socialLinks?.[s.key]);

  const cards = [
    { icon: MapPin, title: 'Visit us', body: c?.hasAddress ? c.address : 'Office address will be published soon.' },
    { icon: Phone, title: 'Call us', body: c?.phone ?? 'Phone number will be published soon.', href: c?.phone ? `tel:${c.phone.replace(/\s/g, '')}` : undefined },
    { icon: Mail, title: 'Email us', body: c?.email ?? '—', href: c?.email ? `mailto:${c.email}` : undefined },
  ];

  return (
    <>
      <Seo title="Contact Us" description="Get in touch with Golden Heart Trust in Madurai — questions, partnerships, volunteering or donations. We'd love to hear from you." />
      <PageHero
        cms="contact"
        eyebrow="Contact"
        title="We'd love to hear from you."
        description="Questions, partnerships, ideas or a story to share — visit us in Madurai or reach out and our team will respond as soon as possible."
        image={CONTACT_HERO}
        imageAlt="Two hands held together in support"
        crumbs={[{ label: 'Contact' }]}
        compact
      />

      <section className="section">
        <div className="container-page">
          <Stagger className="grid gap-6 md:grid-cols-3">
            {cards.map((card) => (
              <StaggerItem key={card.title} className="card group p-8">
                <span className="grid h-14 w-14 place-items-center rounded-2xl bg-cream text-gold-deep transition-colors duration-500 group-hover:bg-forest group-hover:text-gold">
                  <card.icon className="h-6 w-6" aria-hidden />
                </span>
                <h2 className="mt-6 text-2xl font-semibold">{card.title}</h2>
                {card.href ? (
                  <a href={card.href} className="mt-2 block break-words text-muted transition-colors hover:text-forest">
                    {card.body}
                  </a>
                ) : (
                  <p className="mt-2 text-muted">{card.body}</p>
                )}
              </StaggerItem>
            ))}
          </Stagger>

          <div className="mt-16 grid gap-10 lg:grid-cols-[1.3fr_1fr]">
            <Reveal className="card p-8 sm:p-12">
              <h2 className="text-4xl font-semibold">Send us a message</h2>
              <p className="mt-2 text-muted">Fields marked * are required.</p>
              <AnimatePresence mode="wait">
                {done ? (
                  <motion.div key="done" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-10 text-center" role="status">
                    <CheckCircle2 className="mx-auto h-14 w-14 text-gold-deep" aria-hidden />
                    <h3 className="mt-5 text-3xl font-semibold">Message sent — thank you!</h3>
                    <p className="mt-2 text-muted">
                      Your reference is <strong className="font-mono text-forest">{done}</strong>. We've emailed you a copy.
                    </p>
                    <Button variant="outline" className="mt-8" onClick={() => setDone(null)}>
                      Send another message
                    </Button>
                  </motion.div>
                ) : (
                  <motion.form key="form" onSubmit={handleSubmit(onSubmit)} noValidate className="mt-8 grid gap-5" exit={{ opacity: 0 }}>
                    <Honeypot inputRef={guard.honeypotRef} />
                    {formError && <FormAlert type="error">{formError}</FormAlert>}
                    <div className="grid gap-5 sm:grid-cols-2">
                      <Input label="Full name" required autoComplete="name" error={errors.fullName?.message} {...register('fullName')} />
                      <Input label="Email" type="email" required autoComplete="email" error={errors.email?.message} {...register('email')} />
                    </div>
                    <div className="grid gap-5 sm:grid-cols-2">
                      <Input label="Mobile number" type="tel" autoComplete="tel" error={errors.phone?.message} {...register('phone')} />
                      <Input label="Subject" required error={errors.subject?.message} {...register('subject')} />
                    </div>
                    <Textarea label="Message" required rows={6} error={errors.message?.message} {...register('message')} />
                    <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-xs text-muted">We use your details only to respond to your enquiry.</p>
                      <Button type="submit" size="lg" disabled={isSubmitting} icon={isSubmitting ? <Spinner /> : <Send className="h-5 w-5" />}>
                        {isSubmitting ? 'Sending…' : 'Send Message'}
                      </Button>
                    </div>
                  </motion.form>
                )}
              </AnimatePresence>
            </Reveal>

            <div className="flex flex-col gap-6">
              <Reveal direction="left" className="card min-h-80 flex-1 overflow-hidden">
                {mapQuery ? (
                  <iframe
                    title={`${siteName} location on Google Maps`}
                    src={`https://www.google.com/maps?q=${encodeURIComponent(mapQuery)}&output=embed`}
                    className="h-full min-h-80 w-full border-0"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    allowFullScreen
                  />
                ) : (
                  <div className="grid h-full min-h-80 place-items-center bg-[radial-gradient(circle_at_30%_30%,var(--color-cream),var(--color-ivory))] p-10 text-center">
                    <div>
                      <MapPin className="mx-auto h-10 w-10 text-gold-deep" aria-hidden />
                      <p className="mt-4 font-display text-2xl text-forest">Map coming soon</p>
                      <p className="mt-2 text-sm text-muted">A Google Map will appear here once the office address is published.</p>
                    </div>
                  </div>
                )}
              </Reveal>

              {c?.whatsapp && (
                <Reveal direction="left" className="card flex items-center justify-between gap-4 bg-[#25D366]/10 p-6">
                  <div className="flex items-center gap-4">
                    <WhatsappIcon className="h-10 w-10 text-[#128C7E]" />
                    <div>
                      <p className="font-semibold text-forest">Chat on WhatsApp</p>
                      <p className="text-sm text-muted">Quick questions? Message us.</p>
                    </div>
                  </div>
                  <ButtonLink to={whatsappLink(c.whatsapp, `Hello ${siteName}, I would like to know more about your work.`)} external size="sm" variant="forest">
                    Chat
                  </ButtonLink>
                </Reveal>
              )}

              {socials.length > 0 && (
                <Reveal direction="left" className="card p-6">
                  <p className="font-semibold text-forest">Follow our journey</p>
                  <ul className="mt-4 flex gap-3">
                    {socials.map(({ key, icon: Icon, label }) => (
                      <li key={key}>
                        <a
                          href={org!.socialLinks[key]}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={label}
                          className="grid h-11 w-11 place-items-center rounded-full bg-cream text-forest transition hover:bg-forest hover:text-gold"
                        >
                          <Icon className="h-4 w-4" />
                        </a>
                      </li>
                    ))}
                  </ul>
                </Reveal>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
