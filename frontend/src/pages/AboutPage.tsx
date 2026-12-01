import { motion, useScroll, useSpring } from 'framer-motion';
import { useRef } from 'react';
import { Award, BadgeCheck, Compass, Eye, FileCheck2, Handshake, Heart, Leaf, ShieldCheck, UserRound, Users } from 'lucide-react';
import { Seo } from '@/components/ui/Seo';
import { PageHero } from '@/components/PageHero';
import { Img } from '@/components/ui/Img';
import { ImageReveal, ParallaxLayer, Reveal, Stagger, StaggerItem } from '@/components/ui/Motion';
import { Notice, SectionHeading, Skeleton } from '@/components/ui/Elements';
import { useOrganization, useSiteName } from '@/context/OrganizationContext';
import { DonationCTA } from '@/sections/CallToActions';
import { ABOUT_IMAGE, ABOUT_IMAGE_2, MISSION_IMAGE, VISION_IMAGE } from '@/assets/images';

const VALUE_ICONS = [Heart, ShieldCheck, Users, Handshake, Award, Leaf];

function Timeline({ items }: { items: { year: string; title: string; description: string }[] }) {
  const ref = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 80%', 'end 60%'] });
  const scaleY = useSpring(scrollYProgress, { stiffness: 100, damping: 30 });

  return (
    <div>
      <ol ref={ref} className="relative mx-auto max-w-3xl">
        <span className="absolute left-5 top-0 h-full w-px bg-forest/10 sm:left-1/2" aria-hidden />
        <motion.span style={{ scaleY }} className="absolute left-5 top-0 h-full w-px origin-top bg-gold sm:left-1/2" aria-hidden />
        {items.map((t, i) => (
          <li key={i} className={`relative mb-14 pl-16 sm:w-1/2 sm:pl-0 ${i % 2 ? 'sm:ml-auto sm:pl-14' : 'sm:pr-14 sm:text-right'}`}>
            <span className={`absolute left-[13px] top-1 h-4 w-4 rounded-full border-4 border-ivory bg-gold shadow-gold sm:left-auto ${i % 2 ? 'sm:-left-2' : 'sm:-right-2'}`} aria-hidden />
            <Reveal direction={i % 2 ? 'left' : 'right'}>
              <span className="font-display text-xl font-semibold text-gold-deep">{t.year}</span>
              <h3 className="mt-1 text-2xl font-semibold">{t.title}</h3>
              <p className="mt-2 leading-relaxed text-muted">{t.description}</p>
            </Reveal>
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function AboutPage() {
  const { org, loading } = useOrganization();
  const siteName = useSiteName();
  const founder = org?.team.find((m) => m.isFounder);
  const team = org?.team.filter((m) => !m.isFounder) ?? [];

  return (
    <>
      <Seo
        title="About Us"
        description="Learn about Golden Heart Trust — our story, mission, vision, core values and the people working to build stronger, more compassionate communities."
      />
      <PageHero
        cms="about"
        eyebrow="About Us"
        title="Small acts of kindness, a lasting difference."
        description={org?.tagline ?? undefined}
        image={ABOUT_IMAGE_2}
        imageAlt="Many hands joined together"
        crumbs={[{ label: 'About Us' }]}
      />

      {/* Introduction & story */}
      <section className="section">
        <div className="container-page grid items-center gap-16 lg:grid-cols-2 lg:gap-24">
          <div>
            <SectionHeading align="left" eyebrow="Who we are" title="An organisation built on compassion and trust" />
            {loading && !org ? (
              <Skeleton className="mt-8 h-48" />
            ) : (
              <Reveal delay={0.1}>
                <p className="mt-8 text-lg leading-relaxed text-muted">{org?.about}</p>
              </Reveal>
            )}
          </div>
          <ImageReveal from="right" className="img-hover aspect-[5/4] rounded-[28px] shadow-lift">
            <Img src={ABOUT_IMAGE} alt="A volunteer spending time with children" variant="about" sizes="(min-width:1024px) 45vw, 100vw" className="h-full w-full object-cover" />
          </ImageReveal>
        </div>
      </section>

      {org?.story && (
      <section className="section bg-cream/50">
        <div className="container-page max-w-4xl">
          <SectionHeading eyebrow="Our Story" title={`How ${siteName} began`} />
          <Reveal delay={0.1}>
            <div className="prose-ght mt-10 text-center text-lg leading-relaxed text-muted">
              {org.story.split('\n\n').map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          </Reveal>
        </div>
      </section>
      )}

      {/* Mission & vision */}
      <section className="section">
        <div className="container-page grid gap-8 lg:grid-cols-2">
          {[
            { icon: Compass, title: 'Our Mission', text: org?.mission, img: MISSION_IMAGE },
            { icon: Eye, title: 'Our Vision', text: org?.vision, img: VISION_IMAGE },
          ].map((b, i) => (
            <Reveal key={b.title} delay={i * 0.12}>
              <article className="group relative isolate flex min-h-[420px] items-end overflow-hidden rounded-[2rem] p-8 sm:p-12">
                <ParallaxLayer className="-z-10">
                  <Img src={b.img} alt="" variant="impact" delay={i * 0.12} className="img-zoom h-full w-full object-cover" />
                </ParallaxLayer>
                <div className="absolute inset-0 -z-10 bg-gradient-to-t from-deep via-deep/70 to-deep/10" />
                <div>
                  <span className="grid h-14 w-14 place-items-center rounded-2xl bg-gold text-deep">
                    <b.icon className="h-6 w-6" aria-hidden />
                  </span>
                  <h2 className="mt-6 text-4xl font-semibold text-white">{b.title}</h2>
                  <p className="mt-4 text-lg leading-relaxed text-white/80">{b.text}</p>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Core values */}
      <section className="section bg-deep">
        <div className="container-page">
          <SectionHeading light eyebrow="Core Values" title="The principles that guide every decision" />
          <Stagger className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {(org?.coreValues ?? []).map((v, i) => {
              const Icon = VALUE_ICONS[i % VALUE_ICONS.length]!;
              return (
                <StaggerItem key={v.title} className="group rounded-3xl bg-white/[0.04] p-8 ring-1 ring-white/10 transition-colors duration-500 hover:bg-white/[0.08]">
                  <Icon className="h-8 w-8 text-gold transition-transform duration-500 group-hover:scale-110" aria-hidden />
                  <h3 className="mt-6 text-2xl font-semibold text-white">{v.title}</h3>
                  <p className="mt-3 leading-relaxed text-white/65">{v.description}</p>
                </StaggerItem>
              );
            })}
          </Stagger>
        </div>
      </section>

      {/* Founder & team (only real, published members) */}
      {(org?.team.length ?? 0) > 0 && (
      <section className="section">
        <div className="container-page">
          <SectionHeading eyebrow="Our People" title="The hearts behind the work" />
          {founder && (
            <Reveal className="mt-16">
              <article className="card grid overflow-hidden md:grid-cols-[1fr_1.5fr]">
                <div className="group relative grid min-h-72 place-items-center overflow-hidden bg-forest">
                  {founder.photoUrl ? (
                    <Img src={founder.photoUrl} alt={founder.name} variant="about" className="img-zoom absolute inset-0 h-full w-full object-cover" />
                  ) : (
                    <UserRound className="h-24 w-24 text-gold/60" aria-hidden />
                  )}
                </div>
                <div className="p-8 sm:p-12">
                  <span className="eyebrow">Founder introduction</span>
                  <h3 className="mt-4 text-4xl font-semibold">{founder.name}</h3>
                  <p className="mt-1 font-semibold text-gold-deep">{founder.role}</p>
                  <p className="mt-5 leading-relaxed text-muted">{founder.bio}</p>
                </div>
              </article>
            </Reveal>
          )}
          {team.length > 0 && (
            <Stagger className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {team.map((m) => (
                <StaggerItem key={m.id} className="card card-lift group p-8 text-center">
                  <div className="mx-auto grid h-28 w-28 place-items-center overflow-hidden rounded-full bg-cream ring-4 ring-white">
                    {m.photoUrl ? <Img src={m.photoUrl} alt={m.name} width={300} variant="team" className="img-zoom h-full w-full object-cover" /> : <UserRound className="h-12 w-12 text-gold-deep" aria-hidden />}
                  </div>
                  <h3 className="mt-6 text-2xl font-semibold">{m.name}</h3>
                  <p className="text-sm font-semibold text-gold-deep">{m.role}</p>
                  {m.bio && <p className="mt-3 text-sm text-muted">{m.bio}</p>}
                </StaggerItem>
              ))}
            </Stagger>
          )}
        </div>
      </section>
      )}

      {/* Timeline */}
      {(org?.timeline.length ?? 0) > 0 && (
      <section className="section bg-cream/50">
        <div className="container-page">
          <SectionHeading eyebrow="Our Journey" title="Milestones along the way" />
          <div className="mt-16">
            <Timeline items={org!.timeline} />
          </div>
        </div>
      </section>
      )}

      {/* Registration */}
      <section className="section">
        <div className="container-page max-w-4xl">
          <SectionHeading eyebrow="Registration & Compliance" title="Transparency you can verify" />
          <Reveal delay={0.1}>
            <div className="card mt-12 p-8 sm:p-12">
              {org?.registration.verified ? (
                <dl className="grid gap-6 sm:grid-cols-2">
                  <div>
                    <dt className="text-sm text-muted">Registration type</dt>
                    <dd className="mt-1 flex items-center gap-2 text-lg font-semibold text-forest">
                      <BadgeCheck className="h-5 w-5 text-gold-deep" aria-hidden /> {org.registration.type}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm text-muted">Registration number</dt>
                    <dd className="mt-1 text-lg font-semibold text-forest">{org.registration.number}</dd>
                  </div>
                  {org.taxExemption.verified && (
                    <div className="sm:col-span-2">
                      <dt className="text-sm text-muted">Tax exemption</dt>
                      <dd className="mt-1 text-forest">{org.taxExemption.details}</dd>
                    </div>
                  )}
                </dl>
              ) : (
                <div className="flex flex-col items-center gap-4 text-center">
                  <FileCheck2 className="h-12 w-12 text-gold-deep" aria-hidden />
                  <h3 className="text-2xl font-semibold">Registration details coming soon</h3>
                  <p className="max-w-xl text-muted">
                    Official registration and tax-exemption details will be published here once they have been verified against the trust’s legal
                    documents.
                  </p>
                </div>
              )}
              <Notice className="mt-8">
                Tax exemption on donations (for example under Section 80G of the Income Tax Act) is applicable only if the organisation holds a valid
                approval. Please check the details above before claiming any deduction.
              </Notice>
            </div>
          </Reveal>
        </div>
      </section>

      <DonationCTA />
    </>
  );
}
