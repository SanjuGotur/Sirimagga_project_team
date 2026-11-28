import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, MoveHorizontal } from 'lucide-react';
import studioBackdropImg from '../assets/images/bg_heritage_boutique_stage_1795714468804.jpg';
import modelIlkalImg from '../assets/images/saree_cutout_ilkal_1795714195643.jpg';
import modelBanahattiImg from '../assets/images/saree_cutout_banahatti_1795714196798.jpg';
import modelSilkImg from '../assets/images/saree_cutout_silk_1795714197330.jpg';
import modelIndigoImg from '../assets/images/saree_cutout_indigo_1795714197800.jpg';
import modelFestiveImg from '../assets/images/saree_cutout_festive_1795714198276.jpg';
import { useLanguage } from '../contexts/LanguageContext';
import { useStore } from '../contexts/StoreContext';
import { DEMO_PRODUCTS, formatINR } from '../data/demoData';
import type { Language } from '../i18n/translations';
import {
  buildTransparentCutoutCanvas,
  mountSareeRunway3D,
  type RunwayModelItem,
  type SareeRunwayController,
} from '../lib/sareeRunway3d';
import type { Product } from '../types';

interface ModelShowcaseSpec {
  productCode: string;
  modelImage: string;
  accentHex: string;
}

const SHOWCASE_SPECS: ModelShowcaseSpec[] = [
  {
    productCode: 'SRM-ILK-101',
    modelImage: modelIlkalImg,
    accentHex: '#651D2D',
  },
  {
    productCode: 'SRM-BAN-204',
    modelImage: modelBanahattiImg,
    accentHex: '#A67A2E',
  },
  {
    productCode: 'SRM-SLK-309',
    modelImage: modelSilkImg,
    accentHex: '#5A1B2E',
  },
  {
    productCode: 'SRM-DLY-412',
    modelImage: modelIndigoImg,
    accentHex: '#253D63',
  },
  {
    productCode: 'SRM-FST-501',
    modelImage: modelFestiveImg,
    accentHex: '#7A2729',
  },
];

const CAROUSEL_COPY: Record<
  Language,
  {
    kicker: string;
    heading: string;
    subtitle: string;
    prevAria: string;
    nextAria: string;
    moveHint: string;
    viewSaree: string;
    chooseSareeLabel: string;
    leftWing: string;
    rightWing: string;
  }
> = {
  en: {
    kicker: 'Interactive 3D Drape Studio',
    heading: 'See Each Saree Styled on Models in 3D',
    subtitle:
      'Step left or right, drag across the stage, or click any side portrait to bring another weave and model forward into focus.',
    prevAria: 'Move left to previous saree model',
    nextAria: 'Move right to next saree model',
    moveHint: 'Drag, click side models, or use Left / Right controls',
    viewSaree: 'View This Saree',
    chooseSareeLabel: 'Switch Drape',
    leftWing: 'Left',
    rightWing: 'Right',
  },
  hi: {
    kicker: 'इंटरैक्टिव 3D ड्रेप स्टूडियो',
    heading: 'हर साड़ी को 3D में मॉडल पर सजा देखें',
    subtitle:
      'बाईं या दाईं ओर स्लाइड करें, स्टेज पर ड्रैग करें, या किसी भी साइड मॉडल पर क्लिक करके अलग साड़ी को केंद्र में लाएं।',
    prevAria: 'बाईं ओर पिछली साड़ी मॉडल देखें',
    nextAria: 'दाईं ओर अगली साड़ी मॉडल देखें',
    moveHint: 'ड्रैग करें, साइड मॉडल पर क्लिक करें, या बाएँ / दाएँ बटन दबाएँ',
    viewSaree: 'यह साड़ी देखें',
    chooseSareeLabel: 'साड़ी बदलें',
    leftWing: 'बाएँ',
    rightWing: 'दाएँ',
  },
  kn: {
    kicker: 'ಇಂಟರಾಕ್ಟಿವ್ 3D ಸೀರೆ ಗ್ಯಾಲರಿ',
    heading: 'ಪ್ರತಿ ಸೀರೆಯನ್ನು 3D ಯಲ್ಲಿ ಮಾಡೆಲ್‌ಗಳ ಮೇಲೆ ನೋಡಿ',
    subtitle:
      'ಎಡಕ್ಕೆ ಅಥವಾ ಬಲಕ್ಕೆ ಸರಿಸಿ, ವೇದಿಕೆಯನ್ನು ಎಳೆಯಿರಿ, ಅಥವಾ ಪಕ್ಕದ ಮಾಡೆಲ್ ಮೇಲೆ ಕ್ಲಿಕ್ ಮಾಡಿ ಬೇರೆ ಸೀರೆಯನ್ನು ಮುಂದಕ್ಕೆ ತನ್ನಿ.',
    prevAria: 'ಎಡಕ್ಕೆ ಹಿಂದಿನ ಸೀರೆ ಮಾಡೆಲ್ ನೋಡಿ',
    nextAria: 'ಬಲಕ್ಕೆ ಮುಂದಿನ ಸೀರೆ ಮಾಡೆಲ್ ನೋಡಿ',
    moveHint: 'ಎಳೆಯಿರಿ, ಪಕ್ಕದ ಚಿತ್ರ ಕ್ಲಿಕ್ ಮಾಡಿ, ಅಥವಾ ಎಡ / ಬಲ ಬಟನ್ ಬಳಸಿ',
    viewSaree: 'ಈ ಸೀರೆ ನೋಡಿ',
    chooseSareeLabel: 'ಸೀರೆ ಬದಲಿಸಿ',
    leftWing: 'ಎಡ',
    rightWing: 'ಬಲ',
  },
};

function wrapSigned(delta: number, count: number): number {
  let wrapped = ((delta % count) + count) % count;
  if (wrapped > count / 2) wrapped -= count;
  return wrapped;
}

export function Saree3DModelCarousel() {
  const { products } = useStore();
  const { lang, localizeProductTitle, localizeSareeType } = useLanguage();
  const navigate = useNavigate();
  const copy = CAROUSEL_COPY[lang];

  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<SareeRunwayController | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [useFallback, setUseFallback] = useState(false);
  const [cutoutUrls, setCutoutUrls] = useState<Record<string, string>>({});

  const entries = useMemo(() => {
    const pool = products.length > 0 ? products : DEMO_PRODUCTS;
    return SHOWCASE_SPECS.map((spec, idx) => {
      const matched =
        pool.find((p) => p.productCode === spec.productCode) ||
        DEMO_PRODUCTS.find((p) => p.productCode === spec.productCode) ||
        pool[idx % pool.length];
      return {
        spec,
        product: matched as Product,
        localizedTitle: localizeProductTitle(matched.productCode, matched.title),
        localizedType: localizeSareeType(matched.sareeType),
      };
    });
  }, [products, localizeProductTitle, localizeSareeType]);

  const runwayItems = useMemo<RunwayModelItem[]>(
    () =>
      entries.map((entry) => ({
        id: entry.product.id,
        slug: entry.product.slug,
        productCode: entry.product.productCode,
        title: entry.localizedTitle,
        imageUrl: entry.spec.modelImage,
        accentHex: entry.spec.accentHex,
      })),
    [entries]
  );

  const runwayItemsRef = useRef(runwayItems);
  runwayItemsRef.current = runwayItems;

  useEffect(() => {
    const container = mountRef.current;
    if (!container || useFallback) return;

    const controller = mountSareeRunway3D({
      container,
      items: runwayItemsRef.current,
      initialIndex: 0,
      onActiveIndexChange: (nextIdx) => {
        setActiveIndex(nextIdx);
      },
      onCenteredActivate: (idx) => {
        const target = runwayItemsRef.current[idx];
        if (target?.slug) {
          navigate(`/product/${target.slug}`);
        }
      },
      onWebGlUnavailable: () => {
        setUseFallback(true);
      },
    });
    controllerRef.current = controller;

    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, [navigate, useFallback]);

  useEffect(() => {
    controllerRef.current?.updateItems(runwayItems);
  }, [runwayItems]);

  useEffect(() => {
    let cancelled = false;
    const sources = SHOWCASE_SPECS.map((s) => s.modelImage);
    sources.forEach((src) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (cancelled) return;
        const { canvas } = buildTransparentCutoutCanvas(img);
        const dataUrl = canvas.toDataURL('image/png');
        if (!cancelled) {
          setCutoutUrls((prev) => ({ ...prev, [src]: dataUrl }));
        }
      };
      img.src = src;
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleStepLeft = () => {
    if (useFallback) {
      setActiveIndex((prev) => (prev - 1 + entries.length) % entries.length);
    } else {
      controllerRef.current?.stepLeft();
    }
  };

  const handleStepRight = () => {
    if (useFallback) {
      setActiveIndex((prev) => (prev + 1) % entries.length);
    } else {
      controllerRef.current?.stepRight();
    }
  };

  const handleSelectIndex = (idx: number) => {
    if (useFallback) {
      setActiveIndex(idx);
    } else {
      controllerRef.current?.selectIndex(idx);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handleStepLeft();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      handleStepRight();
    }
  };

  const activeEntry = entries[activeIndex] || entries[0];
  const activeProduct = activeEntry.product;

  return (
    <section
      id="3d-drape-studio"
      aria-label={copy.heading}
      onKeyDown={handleKeyDown}
      className="py-14 lg:py-20 bg-[#FAF6EE] border-b border-[#B18A4A]/25"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Side: Editorial Context & Active Saree Card */}
          <div className="lg:col-span-5 space-y-5">
            <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#651D2D]">
              {copy.kicker}
            </p>
            <h2 className="font-serif-display text-2xl sm:text-3xl font-semibold text-[#332821] leading-tight text-balance">
              {copy.heading}
            </h2>
            <p className="text-sm text-[#6A5A4E] leading-relaxed">
              {copy.subtitle}
            </p>

            {/* Active Saree Details Card */}
            <div className="bg-white border border-[#B18A4A]/35 rounded-lg p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs text-[#6A5A4E]">
                <span className="font-medium uppercase tracking-wider text-[#651D2D]">
                  {activeEntry.localizedType}
                </span>
                <span className="font-mono text-[11px]">{activeProduct.productCode}</span>
              </div>

              <h3 className="font-serif-display text-lg sm:text-xl font-semibold text-[#332821] leading-snug">
                {activeEntry.localizedTitle}
              </h3>

              <div className="flex items-baseline gap-2.5 pt-0.5">
                <span className="text-lg font-semibold text-[#651D2D] tabular-nums">
                  {formatINR(activeProduct.sellingPrice)}
                </span>
                {activeProduct.originalPrice &&
                  activeProduct.originalPrice > activeProduct.sellingPrice && (
                    <span className="text-xs text-[#6A5A4E] line-through tabular-nums">
                      {formatINR(activeProduct.originalPrice)}
                    </span>
                  )}
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <Link
                  to={`/product/${activeProduct.slug}`}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#651D2D] text-[#F5EFE4] text-sm font-medium rounded-md hover:bg-[#4F1522] transition-colors"
                >
                  <span>{copy.viewSaree}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleStepLeft}
                    aria-label={copy.prevAria}
                    className="inline-flex items-center gap-1 px-3 py-2.5 border border-[#B18A4A]/50 bg-[#FAF6EE] text-[#332821] text-xs font-medium rounded-md hover:border-[#651D2D] hover:text-[#651D2D] transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>{copy.leftWing}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleStepRight}
                    aria-label={copy.nextAria}
                    className="inline-flex items-center gap-1 px-3 py-2.5 border border-[#B18A4A]/50 bg-[#FAF6EE] text-[#332821] text-xs font-medium rounded-md hover:border-[#651D2D] hover:text-[#651D2D] transition-colors"
                  >
                    <span>{copy.rightWing}</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Quick Saree Switcher Thumbnails */}
            <div className="space-y-2 pt-1">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#6A5A4E]">
                {copy.chooseSareeLabel}
              </p>
              <div className="grid grid-cols-5 gap-2">
                {entries.map((entry, idx) => {
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={entry.product.id}
                      type="button"
                      onClick={() => handleSelectIndex(idx)}
                      aria-label={entry.localizedTitle}
                      aria-pressed={isActive}
                      className={`group relative rounded-md overflow-hidden border transition-all aspect-[3/4] ${
                        isActive
                          ? 'border-[#651D2D] ring-2 ring-[#651D2D]/35 scale-[1.03]'
                          : 'border-[#B18A4A]/40 opacity-75 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={cutoutUrls[entry.spec.modelImage] || entry.spec.modelImage}
                        alt={entry.localizedTitle}
                        className="w-full h-full object-contain object-bottom bg-[#EFE7D6]"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Side: Interactive 3D V-Shape Model Runway */}
          <div className="lg:col-span-7">
            <div className="rounded-lg border border-[#B18A4A]/40 bg-[#EFE7D6] overflow-hidden shadow-sm">
              <div className="relative h-[440px] sm:h-[520px] w-full bg-[#EFE7D6]">
                <img
                  src={studioBackdropImg}
                  alt=""
                  aria-hidden="true"
                  className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none select-none"
                />
                {useFallback ? (
                  <div
                    className="relative z-10 h-full w-full overflow-hidden flex items-center justify-center"
                    style={{ perspective: '1100px' }}
                  >
                    {entries.map((entry, idx) => {
                      const offset = wrapSigned(idx - activeIndex, entries.length);
                      const absOffset = Math.abs(offset);
                      const translateX = offset * 120;
                      const translateZ = -absOffset * 165;
                      const rotateY = -Math.sign(offset) * Math.min(absOffset, 2) * 26;
                      const scale = 1 - absOffset * 0.16;
                      const zIndex = 20 - absOffset * 4;
                      const isCenter = offset === 0;

                      return (
                        <button
                          key={entry.product.id}
                          type="button"
                          onClick={() => {
                            if (isCenter) {
                              navigate(`/product/${entry.product.slug}`);
                            } else {
                              handleSelectIndex(idx);
                            }
                          }}
                          aria-label={entry.localizedTitle}
                          style={{
                            transform: `translate3d(${translateX}px, ${absOffset * 10}px, ${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
                            zIndex,
                            transition:
                              'transform 450ms cubic-bezier(0.22, 1, 0.36, 1), opacity 320ms ease',
                            opacity: absOffset > 2 ? 0 : 1 - absOffset * 0.14,
                          }}
                          className="absolute w-[225px] sm:w-[270px] aspect-[3/4] bg-transparent border-0 p-0 focus:outline-none"
                        >
                          <img
                            src={cutoutUrls[entry.spec.modelImage] || entry.spec.modelImage}
                            alt={entry.localizedTitle}
                            className="w-full h-full object-contain object-bottom drop-shadow-[0_14px_18px_rgba(51,40,33,0.28)]"
                          />
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div
                    ref={mountRef}
                    className="relative z-10 w-full h-full select-none"
                  />
                )}

                {/* Edge Left / Right 3D Stage Controls */}
                <button
                  type="button"
                  onClick={handleStepLeft}
                  aria-label={copy.prevAria}
                  className="absolute left-3 top-1/2 -translate-y-1/2 z-20 inline-flex items-center justify-center w-10 h-10 rounded-md bg-[#FAF6EE] text-[#651D2D] border border-[#B18A4A] shadow-md hover:bg-[#651D2D] hover:text-[#F5EFE4] transition-colors"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={handleStepRight}
                  aria-label={copy.nextAria}
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-20 inline-flex items-center justify-center w-10 h-10 rounded-md bg-[#FAF6EE] text-[#651D2D] border border-[#B18A4A] shadow-md hover:bg-[#651D2D] hover:text-[#F5EFE4] transition-colors"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>

              {/* Bottom Control Bar (Outside WebGL surface so stage stays unobstructed) */}
              <div className="bg-[#FAF6EE] border-t border-[#B18A4A]/40 px-4 py-3 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleStepLeft}
                  aria-label={copy.prevAria}
                  className="inline-flex items-center justify-center w-9 h-9 rounded-md border border-[#B18A4A]/50 bg-white text-[#332821] hover:border-[#651D2D] hover:text-[#651D2D] transition-colors shrink-0"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <div className="min-w-0 text-center">
                  <p className="text-xs font-semibold text-[#332821] truncate">
                    {activeEntry.localizedTitle}
                  </p>
                  <p className="text-[11px] text-[#6A5A4E] inline-flex items-center justify-center gap-1.5 mt-0.5">
                    <MoveHorizontal className="w-3.5 h-3.5 shrink-0 text-[#B18A4A]" />
                    <span className="truncate">
                      {copy.moveHint} ({activeIndex + 1}/{entries.length})
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleStepRight}
                  aria-label={copy.nextAria}
                  className="inline-flex items-center justify-center w-9 h-9 rounded-md border border-[#B18A4A]/50 bg-white text-[#332821] hover:border-[#651D2D] hover:text-[#651D2D] transition-colors shrink-0"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
