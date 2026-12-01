import { motion } from 'framer-motion';
import { BarChart3 } from 'lucide-react';
import { Seo } from '@/components/ui/Seo';
import { PageHero } from '@/components/PageHero';
import { Img } from '@/components/ui/Img';
import { SectionHeading } from '@/components/ui/Elements';
import { ParallaxLayer, Reveal, Stagger, StaggerItem } from '@/components/ui/Motion';
import { ProjectCard } from '@/components/Cards';
import { ImpactCounters } from '@/sections/ImpactCounters';
import { SuccessStoriesSection, TestimonialsSection } from '@/sections/Stories';
import { DonationCTA } from '@/sections/CallToActions';
import { useOrganization } from '@/context/OrganizationContext';
import { useApi } from '@/hooks/useApi';
import { api } from '@/services/api';
import { IMPACT_HERO } from '@/assets/images';
import { formatNumber } from '@/utils';
import type { ImpactArea } from '@/types';

/** Horizontal bar chart (pure SVG/CSS). Rendered only for verified data. */
function ImpactChart({ areas }: { areas: ImpactArea[] }) {
  const max = Math.max(...areas.map((a) => a.value ?? 0), 1);
  return (
    <figure className="card p-8 sm:p-10">
      <figcaption className="flex items-center gap-3 text-2xl font-semibold text-forest">
        <BarChart3 className="h-6 w-6 text-gold-deep" aria-hidden /> Impact at a glance
      </figcaption>
      <ul className="mt-8 space-y-6">
        {areas.map((a) => (
          <li key={a.key}>
            <div className="mb-2 flex justify-between gap-4 text-sm">
              <span className="font-semibold text-forest">
                {a.title} <span className="font-normal text-muted">· {a.metric}</span>
              </span>
              <span className="font-bold tabular-nums text-forest">{formatNumber(a.value ?? 0)}</span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-cream" aria-hidden>
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-forest to-forest-600"
                initial={{ width: 0 }}
                whileInView={{ width: `${((a.value ?? 0) / max) * 100}%` }}
                viewport={{ once: true }}
                transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
          </li>
        ))}
      </ul>
    </figure>
  );
}

export default function ImpactPage() {
  const { org } = useOrganization();
  const impact = org?.settings.impact_areas;
  const verified = Boolean(impact?.verified);
  const { data: completed } = useApi('projects:completed', () => api.projects({ status: 'COMPLETED', limit: 3 }));

  return (
    <>
      <Seo title="Our Impact" description="How Golden Heart Trust's work is changing lives in Madurai across education, healthcare, food distribution, women's empowerment and the environment." />
      <PageHero
        cms="impact"
        eyebrow="Our Impact"
        title="Measured with honesty, driven by heart."
        description="We believe supporters deserve transparent, verified reporting. Here is how your support turns into change."
        image={IMPACT_HERO}
        imageAlt="A group of happy children"
        crumbs={[{ label: 'Our Impact' }]}
      />

      {org?.settings.impact_stats?.verified && (
        <section className="grain relative overflow-hidden bg-forest py-20 sm:py-24">
          <div className="container-page relative">
            <ImpactCounters />
          </div>
        </section>
      )}

      <section className="section">
        <div className="container-page">
          <SectionHeading eyebrow="Areas of Impact" title="Where change is happening" />
          <Stagger className="mt-14 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
            {(impact?.areas ?? []).map((a) => (
              <StaggerItem key={a.key} className="card card-lift group overflow-hidden">
                <div className="shine relative aspect-[16/10] overflow-hidden">
                  <ParallaxLayer>
                    <Img src={a.photo} alt="" width={768} variant="impact" className="img-zoom h-full w-full object-cover" />
                  </ParallaxLayer>
                  <div className="absolute inset-0 bg-gradient-to-t from-deep/80 to-transparent" />
                  <h3 className="absolute bottom-5 left-6 right-6 text-3xl font-semibold text-white">{a.title}</h3>
                </div>
                <div className="p-7">
                  <p className="text-sm text-muted">{a.metric}</p>
                  {/* Figures appear only once verified in Admin → Settings. */}
                  {verified && a.value !== null && <p className="mt-1 font-display text-4xl font-semibold text-forest">{formatNumber(a.value)}</p>}
                </div>
              </StaggerItem>
            ))}
          </Stagger>
          {verified && impact && (
            <Reveal className="mt-16">
              <ImpactChart areas={impact.areas} />
            </Reveal>
          )}
        </div>
      </section>

      {completed && completed.length > 0 && (
        <section className="section bg-cream/50">
          <div className="container-page">
            <SectionHeading eyebrow="Project Highlights" title="Completed projects" />
            <Stagger className="mt-14 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {completed.map((p) => (
                <StaggerItem key={p.id} className="h-full">
                  <ProjectCard project={p} />
                </StaggerItem>
              ))}
            </Stagger>
          </div>
        </section>
      )}

      <SuccessStoriesSection />

      <TestimonialsSection />
      <DonationCTA />
    </>
  );
}
