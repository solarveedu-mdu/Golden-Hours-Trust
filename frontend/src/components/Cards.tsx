import { Link } from 'react-router-dom';
import { ArrowUpRight, CalendarDays, Clock, HeartHandshake, MapPin, Users } from 'lucide-react';
import { Img } from './ui/Img';
import { ButtonLink } from './ui/Button';
import { CauseIcon, ProgressBar, StatusBadge } from './ui/Elements';
import { cn, dateParts, formatINR, formatNumber, formatTime } from '@/utils';
import type { Cause, EventItem, Project } from '@/types';

// ───────── Cause card ─────────

export function CauseCard({ cause }: { cause: Cause }) {
  return (
    <article className="card card-lift group flex h-full flex-col overflow-hidden">
      <Link to={`/causes/${cause.slug}`} className="shine relative block aspect-[4/3] overflow-hidden" tabIndex={-1} aria-hidden>
        <Img
          src={cause.coverImage}
          alt=""
          width={768}
          variant="cause"
          sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw"
          className="img-zoom h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-deep/60 via-transparent to-transparent" />
        <span className="absolute left-5 top-5 grid h-12 w-12 place-items-center rounded-2xl bg-white/95 text-forest shadow-soft backdrop-blur transition-colors duration-500 group-hover:bg-gold group-hover:text-deep">
          <CauseIcon name={cause.icon} className="h-5 w-5" />
        </span>
        <span className="absolute bottom-4 left-5 text-xs font-bold uppercase tracking-[0.2em] text-gold-light">{cause.category}</span>
      </Link>
      <div className="flex flex-1 flex-col p-7">
        <h3 className="text-title font-semibold">
          <Link to={`/causes/${cause.slug}`} className="transition-colors hover:text-gold-deep">
            {cause.title}
          </Link>
        </h3>
        <p className="mt-3 flex-1 leading-relaxed text-muted">{cause.shortDescription}</p>
        <div className="mt-7 flex flex-wrap items-center gap-3">
          <ButtonLink to={`/donate?cause=${cause.slug}`} size="sm" icon={<HeartHandshake className="h-4 w-4" />}>
            Donate Now<span className="sr-only"> to {cause.title}</span>
          </ButtonLink>
          <ButtonLink to={`/causes/${cause.slug}`} size="sm" variant="ghost" icon={<ArrowUpRight className="h-4 w-4" />}>
            Learn More<span className="sr-only"> about {cause.title}</span>
          </ButtonLink>
        </div>
      </div>
    </article>
  );
}

// ───────── Project card ─────────

export function ProjectCard({ project, className }: { project: Project; className?: string }) {
  return (
    <article className={cn('card card-lift group relative flex h-full flex-col overflow-hidden', className)}>
      <div className="shine relative aspect-[16/11] overflow-hidden">
        <Img
          src={project.image}
          alt=""
          width={768}
          variant="project"
          sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw"
          className="img-zoom h-full w-full object-cover"
        />
        <div className="absolute left-4 top-4 flex flex-wrap gap-2">
          <StatusBadge status={project.status} />
        </div>
      </div>
      <div className="flex flex-1 flex-col p-7">
        <p className="flex items-center gap-1.5 text-sm text-muted">
          <MapPin className="h-4 w-4 text-gold-deep" aria-hidden /> {project.location}
        </p>
        <h3 className="mt-3 text-title font-semibold">
          <Link to={`/projects/${project.slug}`} className="after:absolute after:inset-0 hover:text-gold-deep">
            {project.title}
          </Link>
        </h3>
        <p className="mt-3 flex-1 leading-relaxed text-muted">{project.summary}</p>
        {project.progress !== null && (
          <div className="mt-6">
            <ProgressBar value={project.progress} />
          </div>
        )}
        <div className="mt-6 flex items-center justify-between border-t border-cream pt-5 text-sm">
          <span className="text-muted">
            {project.budget ? (
              <>
                Budget <strong className="text-forest">{formatINR(project.budget)}</strong>
              </>
            ) : project.beneficiaries ? (
              <>
                <Users className="mr-1 inline h-4 w-4" aria-hidden />
                {formatNumber(project.beneficiaries)} beneficiaries
              </>
            ) : (
              project.cause?.title
            )}
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-forest transition-transform group-hover:translate-x-1">
            Details <ArrowUpRight className="h-4 w-4" aria-hidden />
          </span>
        </div>
      </div>
    </article>
  );
}

// ───────── Event card ─────────

export function EventCard({ event, horizontal = false }: { event: EventItem; horizontal?: boolean }) {
  const { day, month, year } = dateParts(event.startDate);
  return (
    <article
      className={cn(
        'card card-lift group relative flex h-full overflow-hidden',
        horizontal ? 'flex-col sm:flex-row' : 'flex-col',
      )}
    >
      <div className={cn('shine relative overflow-hidden', horizontal ? 'aspect-[16/10] sm:aspect-auto sm:w-2/5' : 'aspect-[16/10]')}>
        <Img
          src={event.image}
          alt=""
          width={768}
          variant="event"
          sizes="(min-width:1024px) 33vw, 100vw"
          className={cn('img-zoom h-full w-full object-cover', event.isPast && 'grayscale-[40%]')}
        />
        <div className="absolute left-4 top-4 flex flex-col items-center rounded-2xl bg-white/95 px-3.5 py-2 text-center shadow-soft backdrop-blur">
          <span className="font-display text-3xl font-bold leading-none text-forest">{day}</span>
          <span className="text-[11px] font-bold uppercase tracking-widest text-gold-deep">
            {month} {year}
          </span>
        </div>
      </div>
      <div className="flex flex-1 flex-col p-7">
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-4 w-4 text-gold-deep" aria-hidden /> {formatTime(event.startDate)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-gold-deep" aria-hidden /> {event.location}
          </span>
        </div>
        <h3 className="mt-3 text-title font-semibold">
          <Link to={`/events/${event.slug}`} className="after:absolute after:inset-0 hover:text-gold-deep">
            {event.title}
          </Link>
        </h3>
        <p className="mt-3 flex-1 leading-relaxed text-muted">{event.summary}</p>
        <div className="mt-6 flex items-center justify-between text-sm font-semibold">
          {event.isPast ? (
            <span className="inline-flex items-center gap-1.5 text-muted">
              <CalendarDays className="h-4 w-4" aria-hidden /> Past event
            </span>
          ) : event.registrationOpen ? (
            <span className="text-forest">
              Registration open{event.spotsLeft !== null && <span className="font-normal text-muted"> · {event.spotsLeft} spots left</span>}
            </span>
          ) : (
            <span className="text-muted">Registration closed</span>
          )}
          <ArrowUpRight className="h-5 w-5 text-forest transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden />
        </div>
      </div>
    </article>
  );
}
