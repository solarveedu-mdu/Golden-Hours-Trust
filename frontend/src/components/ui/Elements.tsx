import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Baby,
  GraduationCap,
  Heart,
  HeartPulse,
  Info,
  Leaf,
  Loader2,
  RefreshCw,
  Sparkles,
  Users,
  Utensils,
  type LucideIcon,
} from 'lucide-react';
import { Reveal, TextReveal } from './Motion';
import { cn, STATUS_LABEL } from '@/utils';
import type { ProjectStatus } from '@/types';

// ───────── Section heading ─────────

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = 'center',
  light = false,
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  align?: 'center' | 'left';
  light?: boolean;
  className?: string;
}) {
  return (
    <div className={cn('max-w-3xl', align === 'center' ? 'mx-auto text-center' : '', className)}>
      {eyebrow && (
        <Reveal>
          <span className={cn('eyebrow', light && 'eyebrow-light', align === 'center' && 'justify-center')}>{eyebrow}</span>
        </Reveal>
      )}
      <TextReveal text={title} accent={light ? 'text-gold-sheen' : 'text-emerald'} className={cn('mt-5 text-display font-semibold', light && 'text-white')} />
      {description && (
        <Reveal delay={0.15}>
          <p className={cn('mt-6 text-base leading-relaxed sm:text-lg', light ? 'text-white/75' : 'text-muted')}>{description}</p>
        </Reveal>
      )}
    </div>
  );
}

// ───────── Badges ─────────


const statusStyles: Record<ProjectStatus, string> = {
  ACTIVE: 'bg-forest text-white',
  UPCOMING: 'bg-gold text-deep',
  COMPLETED: 'bg-white text-forest ring-1 ring-forest/15',
};
export function StatusBadge({ status, className }: { status: ProjectStatus; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold tracking-wide', statusStyles[status], className)}>
      {status === 'ACTIVE' && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-gold" aria-hidden />}
      {STATUS_LABEL[status]}
    </span>
  );
}

// ───────── Progress ─────────

export function ProgressBar({ value, light = false, label = 'Progress' }: { value: number; light?: boolean; label?: string }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div>
      <div className={cn('mb-2 flex justify-between text-xs font-semibold', light ? 'text-white/80' : 'text-muted')}>
        <span>{label}</span>
        <span className={light ? 'text-gold' : 'text-forest'}>{v}%</span>
      </div>
      <div
        className={cn('h-2 overflow-hidden rounded-full', light ? 'bg-white/15' : 'bg-cream')}
        role="progressbar"
        aria-valuenow={v}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
      >
        <motion.div
          className="h-full rounded-full bg-gradient-to-r from-gold-deep via-gold to-gold-light"
          initial={{ width: 0 }}
          whileInView={{ width: `${v}%` }}
          viewport={{ once: true }}
          transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1], delay: 0.2 }}
        />
      </div>
    </div>
  );
}

// ───────── Icons ─────────

const ICONS: Record<string, LucideIcon> = { GraduationCap, HeartPulse, Utensils, Sparkles, Baby, Leaf, Users, Heart };
export function CauseIcon({ name, className }: { name: string; className?: string }) {
  const Icon = ICONS[name] ?? Heart;
  return <Icon className={className} aria-hidden />;
}

// ───────── Loading / error / empty states ─────────

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('h-5 w-5 animate-spin', className)} aria-hidden />;
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-3xl bg-cream', className)} aria-hidden />;
}

export function CardGridSkeleton({ count = 3, className = 'h-[420px]' }: { count?: number; className?: string }) {
  return (
    <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading">
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} className={className} />
      ))}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="card mx-auto flex max-w-lg flex-col items-center gap-4 p-10 text-center">
      <AlertTriangle className="h-10 w-10 text-gold-deep" aria-hidden />
      <p className="text-muted">{message ?? 'We could not load this content right now.'}</p>
      {onRetry && (
        <button onClick={onRetry} className="inline-flex items-center gap-2 font-semibold text-forest hover:text-gold-deep">
          <RefreshCw className="h-4 w-4" aria-hidden /> Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, message, icon: Icon = Heart, children }: { title: string; message?: string; icon?: LucideIcon; children?: ReactNode }) {
  return (
    <div className="card mx-auto flex max-w-xl flex-col items-center gap-3 p-12 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-full bg-cream text-gold-deep">
        <Icon className="h-6 w-6" aria-hidden />
      </span>
      <h3 className="text-2xl font-semibold">{title}</h3>
      {message && <p className="text-muted">{message}</p>}
      {children}
    </div>
  );
}

/** Informational banner (e.g. data-verification notices). */
export function Notice({ children, className, tone = 'gold' }: { children: ReactNode; className?: string; tone?: 'gold' | 'forest' }) {
  return (
    <div
      className={cn(
        'flex items-start gap-3 rounded-2xl px-5 py-4 text-sm leading-relaxed',
        tone === 'gold' ? 'border border-gold/40 bg-cream/70 text-charcoal' : 'bg-forest/5 text-forest',
        className,
      )}
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-gold-deep" aria-hidden />
      <div>{children}</div>
    </div>
  );
}
