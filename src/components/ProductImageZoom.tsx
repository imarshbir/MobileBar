import { useRef, useState } from 'react';

interface ProductImageZoomProps {
  src: string;
  alt: string;
}

const ZOOM_SCALE = 2.6;
const LENS_SIZE = 120;

/**
 * Product gallery image with Amazon-style side-by-side hover zoom on desktop
 * and a click-to-open fullscreen lightbox for mobile/touch users.
 */
export default function ProductImageZoom({ src, alt }: ProductImageZoomProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [hovering, setHovering] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lensPos, setLensPos] = useState({ x: 0, y: 0, relX: 0.5, relY: 0.5 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const imgEl = imgRef.current;
    if (!imgEl) return;

    const imgRect = imgEl.getBoundingClientRect();
    const containerRect = e.currentTarget.getBoundingClientRect();

    // Only activate zoom when cursor is over the actual image bounds
    if (
      e.clientX < imgRect.left ||
      e.clientX > imgRect.right ||
      e.clientY < imgRect.top ||
      e.clientY > imgRect.bottom
    ) {
      setHovering(false);
      return;
    }

    const relX = Math.max(0, Math.min(1, (e.clientX - imgRect.left) / imgRect.width));
    const relY = Math.max(0, Math.min(1, (e.clientY - imgRect.top) / imgRect.height));

    const x = e.clientX - containerRect.left;
    const y = e.clientY - containerRect.top;

    setHovering(true);
    setLensPos({ x, y, relX, relY });
  };

  return (
    <>
      <div
        className="card-surface relative aspect-square bg-white p-3"
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHovering(false)}
      >
        <div
          className="relative flex h-full w-full cursor-zoom-in items-center justify-center overflow-hidden"
          onClick={() => setLightboxOpen(true)}
        >
          <img
            ref={imgRef}
            src={src}
            alt={alt}
            decoding="async"
            fetchPriority="high"
            className="max-h-full max-w-full object-contain select-none"
          />

          {/* Subtle zoom hint badge */}
          <span className="pointer-events-none absolute bottom-2 right-2 flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-medium text-on-surface-variant shadow-1">
            <span className="material-symbols-outlined !text-sm">zoom_in</span>
            <span className="hidden lg:inline">Hover to zoom</span>
            <span className="lg:hidden">Tap to zoom</span>
          </span>
        </div>

        {/* Cursor lens (desktop only) */}
        {hovering && (
          <div
            className="pointer-events-none absolute hidden rounded border-2 border-primary/70 bg-primary/10 lg:block"
            style={{
              width: LENS_SIZE,
              height: LENS_SIZE,
              left: lensPos.x - LENS_SIZE / 2,
              top: lensPos.y - LENS_SIZE / 2,
            }}
          />
        )}

        {/* Amazon-style side zoom preview panel (desktop only) */}
        {hovering && (
          <div className="pointer-events-none absolute left-[calc(100%+1.5rem)] top-0 z-40 hidden h-[440px] w-[440px] overflow-hidden rounded-lg border border-border-soft bg-white p-2 shadow-3 lg:block">
            <img
              src={src}
              alt=""
              className="h-full w-full object-contain transition-transform duration-75 ease-out"
              style={{
                transformOrigin: `${lensPos.relX * 100}% ${lensPos.relY * 100}%`,
                transform: `scale(${ZOOM_SCALE})`,
              }}
            />
          </div>
        )}
      </div>

      {/* Click / Tap Lightbox Modal */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-secondary/85 p-4"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            aria-label="Close zoom view"
            onClick={() => setLightboxOpen(false)}
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white text-on-surface shadow-2"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
          <img
            src={src}
            alt={alt}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] max-w-[92vw] rounded-lg bg-white object-contain p-2 shadow-3"
          />
        </div>
      )}
    </>
  );
}
