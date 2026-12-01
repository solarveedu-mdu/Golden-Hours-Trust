import { Baby, HandHeart, Home, Trophy, type LucideIcon } from 'lucide-react';
import { useCountUp } from '@/hooks';
import { useOrganization } from '@/context/OrganizationContext';
import { Skeleton } from '@/components/ui/Elements';
import { Stagger, StaggerItem } from '@/components/ui/Motion';
import { formatNumber, cn } from '@/utils';
import type { ImpactStat } from '@/types';

const ICONS: Record<string, LucideIcon> = { people: HandHeart, children: Baby, families: Home, projects: Trophy };

function Counter({ stat, light }: { stat: ImpactStat; light: boolean }) {
  const { ref, value } = useCountUp(stat.value, 2.4);
  const Icon = ICONS[stat.key] ?? HandHeart;
  return (
    <div className="group text-center sm:text-left">
      <span
        className={cn(
          'mx-auto mb-5 grid h-14 w-14 place-items-center rounded-2xl transition-transform duration-500 group-hover:-translate-y-1 group-hover:rotate-[-6deg] sm:mx-0',
          light ? 'bg-white/10 text-gold' : 'bg-cream text-gold-deep',
        )}
      >
        <Icon className="h-6 w-6" aria-hidden />
      </span>
      <p className={cn('font-display text-5xl font-semibold tabular-nums sm:text-6xl', light ? 'text-white' : 'text-forest')}>
        <span ref={ref} aria-hidden>
          {formatNumber(value)}
        </span>
        <span className="sr-only">{formatNumber(stat.value)}</span>
        <span className="text-gold">{stat.suffix}</span>
      </p>
      <p className={cn('mt-2 text-sm font-semibold uppercase tracking-[0.18em]', light ? 'text-white/70' : 'text-muted')}>{stat.label}</p>
    </div>
  );
}

/** Animated impact statistics. Figures come from the `impact_stats` site setting. */
export function ImpactCounters({ light = true }: { light?: boolean }) {
  const { org, loading } = useOrganization();
  const stats = org?.settings.impact_stats;

  if (loading && !stats) {
    return (
      <div className="grid grid-cols-2 gap-8 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className={cn('h-36', light && 'bg-white/10')} />
        ))}
      </div>
    );
  }
  // Unverified figures are never shown publicly (the API also withholds them).
  if (!stats?.verified || !stats.items?.length) return null;

  return (
    <div>
      <Stagger className="grid grid-cols-2 gap-x-6 gap-y-12 lg:grid-cols-4">
        {stats.items.map((s) => (
          <StaggerItem key={s.key}>
            <Counter stat={s} light={light} />
          </StaggerItem>
        ))}
      </Stagger>
    </div>
  );
}
