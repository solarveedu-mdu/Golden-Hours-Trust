import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Defers rendering of below-the-fold content until it is about to scroll into view.
 * Cuts initial main-thread work (better TBT/INP on mobile) while reserving space to avoid
 * layout shift. Content mounts ~1000px before it becomes visible, so users never see it pop in.
 */
export function LazySection({ children, minHeight = 600, eager = false }: { children: ReactNode; minHeight?: number; eager?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(eager);

  useEffect(() => {
    if (show || !ref.current) return;
    if (!('IntersectionObserver' in window)) {
      setShow(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShow(true);
          io.disconnect();
        }
      },
      { rootMargin: '1000px 0px' },
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, [show]);

  return (
    <div ref={ref} style={show ? undefined : { minHeight }} className="[contain-intrinsic-size:auto_800px] [content-visibility:auto]">
      {show ? children : null}
    </div>
  );
}
