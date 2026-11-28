import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, X, ZoomIn } from 'lucide-react';
import { handleImageError, resolveImageUrl } from '../lib/media';

interface ProductImageZoomProps {
  images: string[];
  title: string;
  activeIdx: number;
  onSelectIdx: (idx: number) => void;
  zoomHintLabel: string;
  inspectButtonLabel: string;
}

export function ProductImageZoom({
  images,
  title,
  activeIdx,
  onSelectIdx,
  zoomHintLabel,
  inspectButtonLabel,
}: ProductImageZoomProps) {
  const [isHovering, setIsHovering] = useState(false);
  const [cursorPos, setCursorPos] = useState({ x: 50, y: 50 });
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxZoomed, setLightboxZoomed] = useState(false);

  const safeImages = images.length > 0 ? images : [''];
  const currentUrl = resolveImageUrl(safeImages[activeIdx] || safeImages[0]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxOpen(false);
        setLightboxZoomed(false);
      } else if (e.key === 'ArrowRight' && safeImages.length > 1) {
        onSelectIdx((activeIdx + 1) % safeImages.length);
      } else if (e.key === 'ArrowLeft' && safeImages.length > 1) {
        onSelectIdx((activeIdx - 1 + safeImages.length) % safeImages.length);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lightboxOpen, activeIdx, safeImages.length, onSelectIdx]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
    setCursorPos({ x, y });
  };

  return (
    <div className="space-y-4">
      {/* Main Interactive Weave Zoom Frame */}
      <div
        className="relative aspect-[4/3] w-full rounded-lg overflow-hidden border border-[#B18A4A]/35 bg-[#EFE7D6] cursor-zoom-in group select-none"
        onMouseEnter={() => setIsHovering(true)}
        onMouseLeave={() => setIsHovering(false)}
        onMouseMove={handleMouseMove}
        onClick={() => {
          setLightboxZoomed(false);
          setLightboxOpen(true);
        }}
        role="button"
        tabIndex={0}
        aria-label={inspectButtonLabel}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setLightboxZoomed(false);
            setLightboxOpen(true);
          }
        }}
      >
        <img
          src={currentUrl}
          alt={title}
          referrerPolicy="no-referrer"
          onError={handleImageError}
          style={
            isHovering
              ? {
                  transform: 'scale(2.15)',
                  transformOrigin: `${cursorPos.x}% ${cursorPos.y}%`,
                }
              : undefined
          }
          className="w-full h-full object-cover transition-transform duration-150 ease-out will-change-transform"
        />

        {/* Subtle Bottom Hint & Inspect Button */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-[#332821]/65 via-[#332821]/20 to-transparent flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#FAF6EE]">
            <ZoomIn className="w-3.5 h-3.5 shrink-0" />
            <span>{zoomHintLabel}</span>
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#FAF6EE]/95 text-[#332821] text-[11px] font-semibold shadow-sm">
            <Maximize2 className="w-3 h-3" />
            <span>{inspectButtonLabel}</span>
          </span>
        </div>
      </div>

      {/* Thumbnail Strip */}
      {safeImages.length > 1 && (
        <div className="grid grid-cols-4 sm:grid-cols-5 gap-3">
          {safeImages.map((imgUrl, idx) => (
            <button
              key={`${imgUrl}-${idx}`}
              type="button"
              onClick={() => onSelectIdx(idx)}
              className={`aspect-[4/3] rounded-md overflow-hidden border transition-all ${
                idx === activeIdx
                  ? 'border-[#651D2D] ring-2 ring-[#651D2D]/25'
                  : 'border-[#B18A4A]/30 opacity-80 hover:opacity-100'
              }`}
            >
              <img
                src={resolveImageUrl(imgUrl)}
                alt={`${title} view ${idx + 1}`}
                referrerPolicy="no-referrer"
                onError={handleImageError}
                className="w-full h-full object-cover"
              />
            </button>
          ))}
        </div>
      )}

      {/* High-Resolution Lightbox Modal */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#1B1410]/90 backdrop-blur-sm flex flex-col items-center justify-center p-4 sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <div className="w-full max-w-5xl flex items-center justify-between text-[#FAF6EE] mb-4">
            <p className="font-serif-display text-base sm:text-lg font-medium truncate pr-4">
              {title}
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setLightboxZoomed((z) => !z)}
                className="px-3 py-1.5 rounded border border-[#B18A4A]/50 bg-[#332821] text-xs font-medium hover:bg-[#651D2D] transition-colors inline-flex items-center gap-1.5"
              >
                <ZoomIn className="w-3.5 h-3.5" />
                <span>{lightboxZoomed ? '100%' : '200%'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setLightboxOpen(false);
                  setLightboxZoomed(false);
                }}
                aria-label="Close weave zoom"
                className="p-2 rounded bg-[#332821] border border-[#B18A4A]/50 hover:bg-[#651D2D] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="relative w-full max-w-5xl flex-1 max-h-[80vh] bg-[#FAF6EE] rounded-lg overflow-auto border border-[#B18A4A]/40 flex items-center justify-center">
            <img
              src={currentUrl}
              alt={title}
              referrerPolicy="no-referrer"
              onError={handleImageError}
              onClick={() => setLightboxZoomed((z) => !z)}
              className={`transition-transform duration-200 cursor-zoom-in ${
                lightboxZoomed
                  ? 'w-full h-full object-contain scale-150 sm:scale-[1.85]'
                  : 'max-h-[78vh] w-auto object-contain'
              }`}
            />

            {safeImages.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => onSelectIdx((activeIdx - 1 + safeImages.length) % safeImages.length)}
                  aria-label="Previous image"
                  className="fixed left-4 sm:left-8 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-[#332821]/85 text-[#FAF6EE] border border-[#B18A4A]/50 hover:bg-[#651D2D]"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => onSelectIdx((activeIdx + 1) % safeImages.length)}
                  aria-label="Next image"
                  className="fixed right-4 sm:right-8 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-[#332821]/85 text-[#FAF6EE] border border-[#B18A4A]/50 hover:bg-[#651D2D]"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
