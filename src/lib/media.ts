import type React from 'react';
import {
  HERITAGE_IMAGE,
  HERO_IMAGE,
  IMG_BANAHATTI_COTTON,
  IMG_ILKAL_MAROON,
  IMG_INDIGO_DAILY,
  IMG_SILK_FESTIVE,
} from '../data/demoData';

const BUNDLED_IMAGE_MAP: Record<string, string> = {
  'hero_karnataka_sarees_1794735736123.jpg': HERO_IMAGE,
  'heritage_bagalkot_textiles_1794735738276.jpg': HERITAGE_IMAGE,
  'saree_ilkal_maroon_1794735737001.jpg': IMG_ILKAL_MAROON,
  'saree_banahatti_cotton_1794735736858.jpg': IMG_BANAHATTI_COTTON,
  'saree_silk_festive_1794735738166.jpg': IMG_SILK_FESTIVE,
  'saree_indigo_daily_1794735737519.jpg': IMG_INDIGO_DAILY,
};

export function resolveImageUrl(url?: string | null): string {
  if (!url || typeof url !== 'string') {
    return IMG_ILKAL_MAROON;
  }
  const trimmed = url.trim();
  if (!trimmed) {
    return IMG_ILKAL_MAROON;
  }

  // Match legacy /src/assets/images/<filename> or stale hashed /assets/<stem>-hash.jpg strings in localStorage
  for (const [filename, bundledUrl] of Object.entries(BUNDLED_IMAGE_MAP)) {
    const stem = filename.replace(/\.jpg$/, '');
    if (trimmed.includes(filename) || trimmed.includes(stem)) {
      return bundledUrl;
    }
  }

  // Fix accidental /public/assets/... paths
  if (trimmed.startsWith('/public/assets/')) {
    return trimmed.replace(/^\/public/, '');
  }

  // Normalize missing leading slash on public/assets paths
  if (trimmed.startsWith('assets/')) {
    return `/${trimmed}`;
  }

  return trimmed;
}

export function resolveAbsoluteImageUrl(url?: string | null): string {
  const resolved = resolveImageUrl(url);
  if (resolved.startsWith('http://') || resolved.startsWith('https://')) {
    return resolved;
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}${resolved.startsWith('/') ? resolved : `/${resolved}`}`;
  }
  return resolved;
}

export function normalizeImageList(urls?: string[] | null): string[] {
  if (!Array.isArray(urls) || urls.length === 0) {
    return [IMG_ILKAL_MAROON];
  }
  return urls.map((u) => resolveImageUrl(u));
}

export function handleImageError(e: React.SyntheticEvent<HTMLImageElement>): void {
  const img = e.currentTarget;
  if (img.dataset.fallbackApplied === 'true') return;
  img.dataset.fallbackApplied = 'true';
  img.src = IMG_ILKAL_MAROON;
}
