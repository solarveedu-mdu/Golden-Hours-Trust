import { FadeImg } from '@/components/ui/Img';
import { useRef, useState, type DragEvent } from 'react';
import { ImagePlus, Link2, Loader2, Trash2, UploadCloud } from 'lucide-react';
import { cn, imageUrl } from '@/utils';
import { ApiError } from '@/services/api';
import { adminApi } from '../api';

const ACCEPT = 'image/jpeg,image/png,image/webp,image/avif';
const MAX_MB = 5;

/** Drag-and-drop / click-to-upload image field with preview, progress and URL paste. */
export function ImageField({
  label,
  value,
  onChange,
  error,
  required,
  hint,
  fit = 'cover',
}: {
  label: string;
  value: string | null | undefined;
  onChange: (url: string | null) => void;
  error?: string;
  required?: boolean;
  hint?: string;
  /** "contain" shows the whole image (logos); "cover" crops to fill (photos). */
  fit?: 'cover' | 'contain';
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [showUrl, setShowUrl] = useState(false);

  const upload = async (file: File) => {
    setLocalError(null);
    if (!ACCEPT.split(',').includes(file.type)) return setLocalError('Please choose a JPG, PNG, WebP or AVIF image.');
    if (file.size > MAX_MB * 1024 * 1024) return setLocalError(`Image must be under ${MAX_MB} MB.`);
    setProgress(0);
    try {
      const res = await adminApi.upload(file, setProgress);
      onChange(res.url);
    } catch (e) {
      setLocalError(e instanceof ApiError ? e.message : 'Upload failed.');
    } finally {
      setProgress(null);
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDrag(false);
    const f = e.dataTransfer.files?.[0];
    if (f) void upload(f);
  };

  const err = localError ?? error;

  return (
    <div>
      <p className="mb-2 text-sm font-semibold text-forest">
        {label} {required && <span className="text-gold-deep">*</span>}
      </p>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={onDrop}
        className={cn(
          'relative overflow-hidden rounded-2xl border-2 border-dashed transition-colors',
          drag ? 'border-gold bg-champagne/30' : err ? 'border-red-300 bg-white' : 'border-forest/15 bg-white',
        )}
      >
        {value ? (
          <div className="group relative">
            <FadeImg
              src={imageUrl(value, 800)}
              alt="Selected"
              className={cn(
                'aspect-[16/9] w-full',
                // Logos: show the whole image on a light checkerboard (reveals transparency) instead of cropping.
                fit === 'contain' ? 'bg-[repeating-conic-gradient(#f1ebdd_0%_25%,#ffffff_0%_50%)] bg-[length:20px_20px] object-contain p-8 pb-16' : 'object-cover',
              )}
            />
            <div className="absolute inset-x-0 bottom-0 flex flex-wrap justify-end gap-2 bg-gradient-to-t from-deep/80 to-transparent p-3">
              <button type="button" onClick={() => inputRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-forest">
                <ImagePlus className="h-4 w-4" aria-hidden /> Replace
              </button>
              <button type="button" onClick={() => onChange(null)} className="inline-flex items-center gap-1.5 rounded-lg bg-white/90 px-3 py-2 text-xs font-semibold text-red-700" aria-label="Remove image">
                <Trash2 className="h-4 w-4" aria-hidden /> Remove
              </button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => inputRef.current?.click()} className="flex w-full flex-col items-center gap-2 px-6 py-10 text-center">
            <UploadCloud className="h-8 w-8 text-gold-deep" aria-hidden />
            <span className="text-sm font-semibold text-forest">Drag & drop an image, or click to browse</span>
            <span className="text-xs text-muted">JPG, PNG, WebP or AVIF · up to {MAX_MB} MB</span>
          </button>
        )}
        {progress !== null && (
          <div className="absolute inset-0 grid place-items-center bg-white/85" role="status">
            <div className="w-2/3 text-center">
              <Loader2 className="mx-auto h-6 w-6 animate-spin text-forest" aria-hidden />
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-cream">
                <div className="h-full bg-gold transition-[width]" style={{ width: `${progress}%` }} />
              </div>
              <p className="mt-2 text-xs text-muted">Uploading… {progress}%</p>
            </div>
          </div>
        )}
        <input ref={inputRef} type="file" accept={ACCEPT} className="sr-only" tabIndex={-1} onChange={(e) => e.target.files?.[0] && void upload(e.target.files[0])} />
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <button type="button" onClick={() => setShowUrl((s) => !s)} className="inline-flex items-center gap-1 text-xs font-semibold text-forest hover:text-gold-deep">
          <Link2 className="h-3.5 w-3.5" aria-hidden /> {showUrl ? 'Hide URL' : 'Use an image URL'}
        </button>
        {hint && <span className="text-xs text-muted">{hint}</span>}
      </div>
      {showUrl && (
        <input
          type="url"
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value || null)}
          placeholder="https://res.cloudinary.com/…"
          aria-label={`${label} URL`}
          className="mt-2 min-h-11 w-full rounded-xl border border-forest/15 bg-white px-3 text-sm outline-none focus:border-gold"
        />
      )}
      {err && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {err}
        </p>
      )}
    </div>
  );
}
