import { MapPin, Quote, UserRound } from 'lucide-react';
import { Img } from '@/components/ui/Img';
import { Reveal, Stagger, StaggerItem } from '@/components/ui/Motion';
import { SectionHeading } from '@/components/ui/Elements';
import { FacebookIcon, InstagramIcon, LinkedinIcon, XIcon } from '@/components/ui/SocialIcons';
import type { TeamMember } from '@/types';
import { cn } from '@/utils';

type Section = NonNullable<TeamMember['section']>;

/**
 * About page people, in the site's forest-green & gold palette:
 *  - The Team (leaders): large deep-green feature cards — framed photo, name, role, bio, social links
 *  - Board of Directors / Trainers / District Coordinators: portrait cards with a gradient name plate
 * Managed in Admin → Team; a group with nobody in it is hidden.
 */
const GROUPS: { key: Exclude<Section, 'LEADERSHIP'>; eyebrow: string; title: string; cols: string; showRole: boolean; district?: boolean }[] = [
  { key: 'BOARD', eyebrow: 'Governance', title: 'Board of Directors', cols: 'sm:grid-cols-2 lg:grid-cols-3', showRole: true },
  { key: 'TRAINER', eyebrow: 'Life-saving skills', title: 'Our Trainers', cols: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5', showRole: false },
  { key: 'COORDINATOR', eyebrow: 'Across Madurai', title: 'District Coordinators', cols: 'sm:grid-cols-2 lg:grid-cols-4', showRole: true, district: true },
];

const sectionOf = (m: TeamMember): Section => m.section ?? 'LEADERSHIP';

const SOCIALS = [
  { key: 'instagram', label: 'Instagram', Icon: InstagramIcon },
  { key: 'linkedin', label: 'LinkedIn', Icon: LinkedinIcon },
  { key: 'facebook', label: 'Facebook', Icon: FacebookIcon },
  { key: 'x', label: 'X (Twitter)', Icon: XIcon },
] as const;

function NoPhoto({ big }: { big?: boolean }) {
  return (
    <div className="absolute inset-0 grid place-items-center">
      <UserRound className={cn('text-gold/50', big ? 'h-28 w-28' : 'h-16 w-16')} aria-hidden />
    </div>
  );
}

function LeaderCard({ m, flip }: { m: TeamMember; flip: boolean }) {
  const links = SOCIALS.filter((s) => m.socialLinks?.[s.key]);
  return (
    <article className="grain group relative isolate overflow-hidden rounded-[2rem] bg-deep shadow-lift">
      <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 -z-10 h-72 w-72 rounded-full bg-gold/15 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-32 -left-20 -z-10 h-80 w-80 rounded-full bg-emerald/30 blur-3xl" />
      <div className={cn('grid md:grid-cols-2 lg:grid-cols-[1.05fr_1fr]', flip && 'md:[&>*:first-child]:order-2')}>
        {/* Photo with gold frame */}
        <div className="p-4 sm:p-6 md:p-7 lg:p-8">
          <div className="relative h-full">
            <span aria-hidden className={cn('absolute inset-0 rounded-[1.5rem] border-2 border-gold/60 transition-transform duration-700', flip ? '-translate-x-3 translate-y-3' : 'translate-x-3 translate-y-3', 'group-hover:translate-x-0 group-hover:translate-y-0')} />
            <div className="relative aspect-[4/5] h-full min-h-[22rem] w-full overflow-hidden md:aspect-auto md:min-h-[34rem] lg:min-h-[40rem] rounded-[1.5rem] bg-gradient-to-b from-forest-600 to-forest">
              {m.photoUrl ? (
                <Img src={m.photoUrl} alt={m.name} width={800} variant="about" sizes="(min-width:1024px) 30vw, 90vw" className="img-zoom absolute inset-0 h-full w-full object-cover object-top" />
              ) : (
                <NoPhoto big />
              )}
              {m.isFounder && (
                <span className="absolute left-4 top-4 rounded-full bg-gold px-3 py-1 text-[0.65rem] font-bold uppercase tracking-[0.2em] text-deep shadow-gold">Founder</span>
              )}
            </div>
          </div>
        </div>

        {/* Text */}
        <div className="flex flex-col justify-center px-7 pb-10 sm:px-10 md:py-14 md:pl-4 md:pr-12 lg:pl-8 lg:pr-16">
          <span className="eyebrow eyebrow-light">{m.role}</span>
          <h3 className="mt-4 font-display text-4xl font-semibold leading-tight text-white sm:text-5xl lg:text-6xl">{m.name}</h3>
          {m.bio && (
            <div className="relative mt-6">
              <Quote className="absolute -left-1 -top-2 h-8 w-8 text-gold/25" aria-hidden />
              <p className="relative whitespace-pre-line pl-8 leading-relaxed text-white/75">{m.bio}</p>
            </div>
          )}
          <span aria-hidden className="mt-8 h-px w-24 bg-gradient-to-r from-gold to-transparent" />
          {links.length > 0 && (
            <ul className="mt-6 flex items-center gap-2.5">
              {links.map(({ key, label, Icon }) => (
                <li key={key}>
                  <a
                    href={m.socialLinks![key]!}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`${m.name} on ${label}`}
                    className="grid h-10 w-10 place-items-center rounded-full text-gold ring-1 ring-gold/40 transition-all duration-300 hover:-translate-y-0.5 hover:bg-gold hover:text-deep"
                  >
                    <Icon className="h-4 w-4" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </article>
  );
}

function PersonCard({ m, showRole, district }: { m: TeamMember; showRole: boolean; district?: boolean }) {
  return (
    <article className="group relative isolate aspect-[3/4] overflow-hidden rounded-3xl bg-gradient-to-b from-forest-600 via-forest to-deep shadow-soft ring-1 ring-forest/10 transition-all duration-500 hover:-translate-y-1.5 hover:shadow-lift hover:ring-gold/60">
      {m.photoUrl ? (
        <Img src={m.photoUrl} alt={m.name} width={600} variant="team" sizes="(min-width:1024px) 22vw, 50vw" className="img-zoom absolute inset-0 h-full w-full object-cover object-top" />
      ) : (
        <NoPhoto />
      )}
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-deep via-deep/70 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
        <span aria-hidden className="mb-3 block h-0.5 w-8 bg-gold transition-all duration-500 group-hover:w-14" />
        <h3 className="font-display text-lg font-semibold leading-snug text-white sm:text-xl">{m.name}</h3>
        {showRole && m.role && (
          <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-gold-light">
            {district && <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />}
            {m.role}
          </p>
        )}
      </div>
    </article>
  );
}

function GroupHeading({ eyebrow, title, count }: { eyebrow: string; title: string; count: number }) {
  return (
    <Reveal className="flex flex-wrap items-end justify-between gap-4 border-b border-forest/10 pb-6">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h3 className="mt-3 font-display text-3xl font-semibold text-forest sm:text-4xl">{title}</h3>
      </div>
      <span className="rounded-full bg-cream px-4 py-1.5 text-sm font-semibold text-forest">
        {count} {count === 1 ? 'member' : 'members'}
      </span>
    </Reveal>
  );
}

export function TeamSections({ team }: { team: TeamMember[] }) {
  const leaders = team.filter((m) => sectionOf(m) === 'LEADERSHIP');
  const groups = GROUPS.map((g) => ({ ...g, people: team.filter((m) => sectionOf(m) === g.key) })).filter((g) => g.people.length);
  if (!leaders.length && !groups.length) return null;

  return (
    <>
      {leaders.length > 0 && (
        <section className="section bg-ivory" aria-labelledby="team-heading">
          <div className="container-page">
            <div id="team-heading">
              <SectionHeading eyebrow="The Team" title="The hearts behind the work" />
            </div>
            <div className="mx-auto mt-16 grid max-w-6xl gap-10 lg:gap-14">
              {leaders.map((m, i) => (
                <Reveal key={m.id} delay={i * 0.08}>
                  <LeaderCard m={m} flip={i % 2 === 1} />
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {groups.length > 0 && (
        <section className="section bg-white" aria-label="Directors, trainers and coordinators">
          <div className="container-page space-y-20 sm:space-y-24">
            {groups.map((g) => (
              <div key={g.key}>
                <GroupHeading eyebrow={g.eyebrow} title={g.title} count={g.people.length} />
                <Stagger className={cn('mt-10 grid gap-5 lg:gap-7', g.cols)}>
                  {g.people.map((m) => (
                    <StaggerItem key={m.id}>
                      <PersonCard m={m} showRole={g.showRole} district={g.district} />
                    </StaggerItem>
                  ))}
                </Stagger>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
