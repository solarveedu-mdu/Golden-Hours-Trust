import { useCallback, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Expand, X } from 'lucide-react';
import { useBodyScrollLock } from '@/hooks';
import { imageUrl } from '@/utils';
import { FadeImg } from './ui/Img';
import type { GalleryItem } from '@/types';

interface Props {
  items: GalleryItem[];
  index: number | null;
  onClose: () => void;
  onIndexChange: (i: number) => void;
}

/** Accessible, keyboard-navigable lightbox for images and videos with fullscreen support. */
export function Lightbox({ items, index, onClose, onIndexChange }: Props) {
  const open = index !== null && items[index] !== undefined;
  const item = open ? items[index] : null;
  const stageRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useBodyScrollLock(open);

  // Direction of the last navigation, so images slide in from the side the user is heading to.
  const dirRef = useRef<number>(0);
  useEffect(() => {
    if (!open) dirRef.current = 0; // next opening zooms in from the centre
  }, [open]);
  const go = useCallback(
    (dir: 1 | -1) => {
      if (index === null) return;
      dirRef.current = dir;
      onIndexChange((index + dir + items.length) % items.length);
    },
    [index, items.length, onIndexChange],
  );

  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prevFocus?.focus();
    };
  }, [open, go, onClose]);

  const fullscreen = () => {
    const el = stageRef.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen?.();
  };

  return createPortal(
    <AnimatePresence>
      {item && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={`${item.title} — image ${index! + 1} of ${items.length}`}
          className="fixed inset-0 z-[100] flex flex-col bg-deep/95 backdrop-blur-md"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          onClick={onClose}
        >
          <div className="flex items-center justify-between gap-4 px-4 py-4 text-white sm:px-8" onClick={(e) => e.stopPropagation()}>
            <p className="text-sm text-white/70">
              {index! + 1} / {items.length}
            </p>
            <div className="flex items-center gap-2">
              <button onClick={fullscreen} className="grid h-11 w-11 place-items-center rounded-full bg-white/10 transition hover:bg-white/20" aria-label="Toggle fullscreen">
                <Expand className="h-5 w-5" />
              </button>
              <button ref={closeRef} onClick={onClose} className="grid h-11 w-11 place-items-center rounded-full bg-white/10 transition hover:bg-gold hover:text-deep" aria-label="Close preview">
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div ref={stageRef} className="relative flex flex-1 items-center justify-center bg-deep/0 px-4 pb-4 sm:px-20" onClick={(e) => e.stopPropagation()}>
            <AnimatePresence mode="wait" initial custom={dirRef.current}>
              <motion.figure
                key={item.id}
                className="flex max-h-full w-full flex-col items-center"
                custom={dirRef.current}
                variants={{
                  enter: (d: number) => ({ opacity: 0, x: d * 70, scale: 0.94 }),
                  center: { opacity: 1, x: 0, scale: 1 },
                  exit: (d: number) => ({ opacity: 0, x: d * -70, scale: 0.97 }),
                }}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                drag={items.length > 1 ? 'x' : false}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.4}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -80) go(1);
                  else if (info.offset.x > 80) go(-1);
                }}
              >
                {item.type === 'VIDEO' ? (
                  <video src={item.url} poster={item.thumbnailUrl ?? undefined} controls autoPlay className="max-h-[72vh] w-auto max-w-full rounded-2xl" />
                ) : (
                  <FadeImg src={imageUrl(item.url, 1920)} alt={item.alt} onError={(e) => (e.currentTarget.style.visibility = 'hidden')} className="max-h-[72vh] w-auto max-w-full select-none rounded-2xl object-contain shadow-2xl" draggable={false} />
                )}
                <figcaption className="mt-5 max-w-2xl text-center text-white">
                  <span className="font-display text-2xl">{item.title}</span>
                  {item.description && <span className="mt-1 block text-sm text-white/60">{item.description}</span>}
                  <span className="mt-2 flex items-center justify-center gap-2 text-xs uppercase tracking-[0.2em] text-gold">
                    {item.category}
                  </span>
                </figcaption>
              </motion.figure>
            </AnimatePresence>

            {items.length > 1 && (
              <>
                <button
                  onClick={() => go(-1)}
                  className="absolute left-2 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white transition hover:bg-gold hover:text-deep sm:left-6"
                  aria-label="Previous image"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>
                <button
                  onClick={() => go(1)}
                  className="absolute right-2 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white transition hover:bg-gold hover:text-deep sm:right-6"
                  aria-label="Next image"
                >
                  <ChevronRight className="h-6 w-6" />
                </button>
              </>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
