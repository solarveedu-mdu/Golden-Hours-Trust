import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { cn } from '@/utils';

type Variant = 'gold' | 'forest' | 'outline' | 'outline-light' | 'ghost' | 'white';
type Size = 'sm' | 'md' | 'lg';

const base =
  'group relative inline-flex items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-full font-semibold tracking-wide transition-[background-color,color,box-shadow,border-color] duration-300 ease-[var(--ease-premium)] disabled:pointer-events-none disabled:opacity-60 select-none';

const variants: Record<Variant, string> = {
  gold: 'bg-gold text-deep shadow-gold hover:bg-gold-light',
  forest: 'bg-forest text-white shadow-soft hover:bg-forest-700',
  outline: 'border border-forest/25 text-forest hover:border-forest hover:bg-forest hover:text-white',
  'outline-light': 'border border-white/40 text-white backdrop-blur-sm hover:bg-white hover:text-forest',
  ghost: 'text-forest hover:bg-forest/5',
  white: 'bg-white text-forest shadow-soft hover:bg-cream',
};

const sizes: Record<Size, string> = {
  sm: 'min-h-10 px-5 text-sm',
  md: 'min-h-12 px-7 text-sm',
  lg: 'min-h-14 px-9 text-base',
};

interface Common {
  variant?: Variant;
  size?: Size;
  className?: string;
  children: ReactNode;
  icon?: ReactNode;
}

const Inner = ({ children, icon }: { children: ReactNode; icon?: ReactNode }) => (
  <>
    {/* Shine sweep on hover */}
    <span
      aria-hidden
      className="pointer-events-none absolute inset-y-0 -left-full w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/30 to-transparent transition-[left] duration-700 ease-out group-hover:left-[130%]"
    />
    <span className="relative">{children}</span>
    {icon && <span className="relative transition-transform duration-300 group-hover:translate-x-0.5">{icon}</span>}
  </>
);

const tap = { scale: 0.97 };
const hover = { y: -2 };

export const Button = forwardRef<HTMLButtonElement, Common & ButtonHTMLAttributes<HTMLButtonElement>>(
  ({ variant = 'gold', size = 'md', className, children, icon, ...rest }, ref) => (
    <motion.button
      ref={ref}
      whileTap={tap}
      whileHover={rest.disabled ? undefined : hover}
      className={cn(base, variants[variant], sizes[size], className)}
      {...(rest as object)}
    >
      <Inner icon={icon}>{children}</Inner>
    </motion.button>
  ),
);
Button.displayName = 'Button';

const MotionLink = motion.create(Link);

export function ButtonLink({
  to,
  variant = 'gold',
  size = 'md',
  className,
  children,
  icon,
  external,
  ...rest
}: Common & { to: string; external?: boolean; 'aria-label'?: string }) {
  const cls = cn(base, variants[variant], sizes[size], className);
  if (external) {
    return (
      <motion.a href={to} target="_blank" rel="noopener noreferrer" whileTap={tap} whileHover={hover} className={cls} {...rest}>
        <Inner icon={icon}>{children}</Inner>
      </motion.a>
    );
  }
  return (
    <MotionLink to={to} whileTap={tap} whileHover={hover} className={cls} {...rest}>
      <Inner icon={icon}>{children}</Inner>
    </MotionLink>
  );
}
