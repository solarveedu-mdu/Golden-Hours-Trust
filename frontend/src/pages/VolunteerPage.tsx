import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarHeart, CheckCircle2, GraduationCap, HandHeart, Lock, Sparkles, Users } from 'lucide-react';
import { Seo } from '@/components/ui/Seo';
import { PageHero } from '@/components/PageHero';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Elements';
import { Reveal, Stagger, StaggerItem } from '@/components/ui/Motion';
import { Checkbox, ChipGroup, FormAlert, Honeypot, Input, Select, Textarea } from '@/components/forms/Field';
import { applyServerErrors, emailField, nameField, phoneField } from '@/components/forms/schemas';
import { useSpamGuard } from '@/hooks';
import { api } from '@/services/api';
import { VOLUNTEER_IMAGE } from '@/assets/images';
import { useSiteName } from '@/context/OrganizationContext';

const SKILLS = ['Teaching / tutoring', 'Healthcare / medical', 'Event management', 'Photography / video', 'Design', 'Social media', 'Fundraising', 'IT / technology', 'Counselling', 'Logistics', 'Languages / translation', 'General support'] as const;
const INTERESTS = ['Education', 'Healthcare', 'Food Distribution', 'Women Empowerment', 'Child Welfare', 'Environment', 'Community Development', 'Events'] as const;
const AVAILABILITY = ['Weekdays', 'Weekends', 'Weekdays & weekends', 'Occasional / events only', 'Remote / online'] as const;
const GENDERS = ['Female', 'Male', 'Non-binary', 'Prefer not to say'] as const;

const maxDob = (() => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 18);
  return d.toISOString().slice(0, 10);
})();

const schema = z.object({
  fullName: nameField,
  email: emailField,
  phone: phoneField,
  dateOfBirth: z
    .string()
    .min(1, 'Please enter your date of birth')
    .refine((d) => d <= maxDob, 'Volunteers must be at least 18 years old'),
  gender: z.union([z.literal(''), z.enum(GENDERS)]).optional(),
  address: z.string().trim().min(5, 'Please enter your address').max(255),
  city: z.string().trim().min(2, 'Please enter your city').max(100),
  occupation: z.string().trim().min(2, 'Please enter your occupation').max(120),
  skills: z.array(z.string()).min(1, 'Please select at least one skill'),
  interests: z.array(z.string()).min(1, 'Please select at least one area of interest'),
  availability: z.enum(AVAILABILITY, { error: 'Please choose your availability' }),
  message: z.string().trim().max(1500).optional(),
  consent: z.literal(true, { error: 'Please agree to the privacy notice to continue' }),
});
type Values = z.input<typeof schema>;
type Parsed = z.output<typeof schema>;

const PERKS = [
  { icon: Users, title: 'Be part of a community', text: 'Work alongside kind, committed people who share your values.' },
  { icon: GraduationCap, title: 'Learn & grow', text: 'Gain hands-on experience and new skills while helping others.' },
  { icon: CalendarHeart, title: 'Flexible commitment', text: 'Weekdays, weekends, events or remote — choose what suits you.' },
  { icon: Sparkles, title: 'See your impact', text: 'Witness first-hand the difference your time makes to real lives.' },
];

export default function VolunteerPage() {
  const siteName = useSiteName();
  const [done, setDone] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const guard = useSpamGuard();
  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values, unknown, Parsed>({ resolver: zodResolver(schema), defaultValues: { skills: [], interests: [], gender: '' } });

  const onSubmit = async (v: Parsed) => {
    setFormError(null);
    try {
      const res = await api.volunteer({ ...v, gender: v.gender || undefined, message: v.message || undefined, ...guard.meta() });
      setDone(res.data.referenceId);
      window.scrollTo({ top: document.getElementById('volunteer-form')!.offsetTop - 120, behavior: 'smooth' });
    } catch (e) {
      setFormError(applyServerErrors(e, setError));
    }
  };

  return (
    <>
      <Seo title="Become a Volunteer" description="Volunteer with Golden Heart Trust in Madurai. Share your time and skills in education, healthcare, food distribution, environment and community programmes." />
      <PageHero
        cms="volunteer"
        eyebrow="Volunteer"
        title="Be the Reason Someone Smiles Today."
        description="Your time and skills can change lives in Madurai. Join our volunteer family — we will find the role that fits you."
        image={VOLUNTEER_IMAGE}
        imageAlt="A volunteer wearing a volunteer t-shirt at an event"
        crumbs={[{ label: 'Become a Volunteer' }]}
      />

      <section className="section pb-0">
        <div className="container-page">
          <Stagger className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {PERKS.map((p) => (
              <StaggerItem key={p.title} className="card p-7">
                <p.icon className="h-8 w-8 text-gold-deep" aria-hidden />
                <h2 className="mt-5 text-2xl font-semibold">{p.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">{p.text}</p>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>

      <section className="section" id="volunteer-form">
        <div className="container-page max-w-4xl">
          <Reveal className="card p-6 sm:p-12">
            <AnimatePresence mode="wait">
              {done ? (
                <motion.div key="done" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="py-10 text-center" role="status">
                  <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', delay: 0.2 }} className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-forest text-gold shadow-gold">
                    <CheckCircle2 className="h-10 w-10" aria-hidden />
                  </motion.span>
                  <h2 className="mt-8 text-5xl font-semibold">Welcome aboard!</h2>
                  <p className="mx-auto mt-4 max-w-lg text-lg text-muted">
                    Thank you for volunteering with {siteName}. We have emailed you a confirmation and our team will be in touch soon.
                  </p>
                  <p className="mt-6 text-sm text-muted">Your application reference</p>
                  <p className="mt-2 inline-block rounded-full bg-cream px-6 py-2.5 font-mono text-lg font-bold text-forest">{done}</p>
                  <div className="mt-10">
                    <ButtonLink to="/events" variant="outline">
                      See upcoming events
                    </ButtonLink>
                  </div>
                </motion.div>
              ) : (
                <motion.form key="form" onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-10" exit={{ opacity: 0 }}>
                  <div>
                    <h2 className="text-4xl font-semibold sm:text-5xl">Volunteer registration</h2>
                    <p className="mt-2 text-muted">It takes about 3 minutes. Fields marked * are required.</p>
                  </div>
                  <Honeypot inputRef={guard.honeypotRef} />
                  {formError && <FormAlert type="error">{formError}</FormAlert>}

                  <fieldset className="grid gap-5">
                    <legend className="mb-4 text-sm font-bold uppercase tracking-[0.2em] text-gold-deep">Personal details</legend>
                    <div className="grid gap-5 sm:grid-cols-2">
                      <Input label="Full name" required autoComplete="name" error={errors.fullName?.message} {...register('fullName')} />
                      <Input label="Email" type="email" required autoComplete="email" error={errors.email?.message} {...register('email')} />
                      <Input label="Mobile number" type="tel" required autoComplete="tel" error={errors.phone?.message} {...register('phone')} />
                      <Input label="Date of birth" type="date" required max={maxDob} autoComplete="bday" error={errors.dateOfBirth?.message} {...register('dateOfBirth')} />
                      <Select label="Gender" options={GENDERS} placeholder="Prefer not to specify" error={errors.gender?.message} {...register('gender')} />
                      <Input label="Occupation" required autoComplete="organization-title" error={errors.occupation?.message} {...register('occupation')} />
                    </div>
                    <div className="grid gap-5 sm:grid-cols-[2fr_1fr]">
                      <Input label="Address" required autoComplete="street-address" error={errors.address?.message} {...register('address')} />
                      <Input label="City" required autoComplete="address-level2" error={errors.city?.message} {...register('city')} />
                    </div>
                  </fieldset>

                  <fieldset className="grid gap-8">
                    <legend className="mb-4 text-sm font-bold uppercase tracking-[0.2em] text-gold-deep">How you'd like to help</legend>
                    <Controller
                      control={control}
                      name="skills"
                      render={({ field }) => <ChipGroup label="Skills" required options={SKILLS} value={field.value} onChange={field.onChange} error={errors.skills?.message} />}
                    />
                    <Controller
                      control={control}
                      name="interests"
                      render={({ field }) => (
                        <ChipGroup label="Areas of interest" required options={INTERESTS} value={field.value} onChange={field.onChange} error={errors.interests?.message} />
                      )}
                    />
                    <Select label="Availability" required options={AVAILABILITY} placeholder="Select your availability" error={errors.availability?.message} {...register('availability')} />
                    <Textarea label="Anything else you'd like to share?" rows={4} error={errors.message?.message} {...register('message')} />
                  </fieldset>

                  <div className="rounded-2xl bg-cream/60 p-5">
                    <p className="flex items-center gap-2 text-sm font-semibold text-forest">
                      <Lock className="h-4 w-4 text-gold-deep" aria-hidden /> Your privacy
                    </p>
                    <p className="mt-2 text-sm text-muted">
                      We collect only what we need to match you with a volunteering role and contact you. Your details are never sold or shared with third
                      parties for marketing.
                    </p>
                    <div className="mt-4">
                      <Controller
                        control={control}
                        name="consent"
                        render={({ field }) => (
                          <Checkbox
                            label={
                              <>
                                I agree to {siteName} storing my details to process my volunteer application, as described in the{' '}
                                <a href="/privacy-policy" className="font-semibold text-forest underline decoration-gold underline-offset-2">
                                  privacy policy
                                </a>
                                .
                              </>
                            }
                            checked={Boolean(field.value)}
                            onChange={(e) => field.onChange(e.target.checked ? true : undefined)}
                            error={errors.consent?.message}
                          />
                        )}
                      />
                    </div>
                  </div>

                  <Button type="submit" size="lg" disabled={isSubmitting} className="w-full sm:w-auto sm:justify-self-end" icon={isSubmitting ? <Spinner /> : <HandHeart className="h-5 w-5" />}>
                    {isSubmitting ? 'Submitting…' : 'Submit Application'}
                  </Button>
                </motion.form>
              )}
            </AnimatePresence>
          </Reveal>
        </div>
      </section>
    </>
  );
}
