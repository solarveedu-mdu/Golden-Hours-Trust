import { useRef, type PointerEvent, type ReactNode } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion';
import { Heart } from 'lucide-react';
import { cn } from '@/utils';

/**
 * Infinite marquee band (CSS transform animation, pauses on hover).
 * Content is duplicated once so the loop is seamless; the copy is hidden from screen readers.
 */
export function Marquee({ items, className }: { items: string[]; className?: string }) {
  const row = (hidden: boolean) => (
    <ul className="flex shrink-0 items-center gap-10 pr-10" aria-hidden={hidden || undefined}>
      {items.map((t, i) => (
        <li key={i} className="flex items-center gap-10 whitespace-nowrap">
          <span className="font-display text-[clamp(1.6rem,1.2rem+1.6vw,2.6rem)] italic">{t}</span>
          <Heart className="h-5 w-5 fill-gold text-gold" aria-hidden />
        </li>
      ))}
    </ul>
  );
  return (
    <div className={cn('group relative flex overflow-hidden', className)}>
      <div className="flex animate-marquee group-hover:[animation-play-state:paused] motion-reduce:animate-none">
        {row(false)}
        {row(true)}
      </div>
    </div>
  );
}

/** Subtle 3D tilt that follows the pointer (mouse only; disabled for touch and reduced motion). */
export function TiltCard({ children, className, max = 6 }: { children: ReactNode; className?: string; max?: number }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const rx = useSpring(useTransform(py, [0, 1], [max, -max]), { stiffness: 200, damping: 20 });
  const ry = useSpring(useTransform(px, [0, 1], [-max, max]), { stiffness: 200, damping: 20 });
  const glareX = useTransform(px, [0, 1], ['0%', '100%']);
  const glare = useTransform(glareX, (x) => `radial-gradient(circle at ${x} 0%, rgba(255,255,255,0.18), transparent 55%)`);

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width);
    py.set((e.clientY - r.top) / r.height);
  };
  const reset = () => {
    px.set(0.5);
    py.set(0.5);
  };

  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      ref={ref}
      onPointerMove={onMove}
      onPointerLeave={reset}
      style={{ rotateX: rx, rotateY: ry, transformPerspective: 1000 }}
      className={cn('relative will-change-transform', className)}
    >
      {children}
      <motion.span aria-hidden style={{ background: glare }} className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
    </motion.div>
  );
}

/** Slowly rotating circular text badge — a signature brand detail. */
export function RotatingBadge({ text, className }: { text: string; className?: string }) {
  const reduce = useReducedMotion();
  const id = 'badge-circle';
  return (
    <div className={cn('relative grid h-32 w-32 place-items-center rounded-full bg-gold text-deep shadow-gold', className)} aria-hidden>
      <motion.svg viewBox="0 0 120 120" className="absolute inset-0 h-full w-full" animate={reduce ? undefined : { rotate: 360 }} transition={{ duration: 24, repeat: Infinity, ease: 'linear' }}>
        <defs>
          <path id={id} d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0" />
        </defs>
        <text fontSize="10.5" fontWeight="700" letterSpacing="3.2" fill="currentColor" style={{ textTransform: 'uppercase', fontFamily: 'Manrope, sans-serif' }}>
          <textPath href={`#${id}`}>{text}</textPath>
        </text>
      </motion.svg>
      <span className="grid h-12 w-12 place-items-center rounded-full bg-forest">
        <Heart className="h-5 w-5 fill-gold text-gold" />
      </span>
    </div>
  );
}
