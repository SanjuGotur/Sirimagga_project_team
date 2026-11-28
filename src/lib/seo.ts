export interface PageSeoPayload {
  title: string;
  description: string;
  keywords?: string;
  canonicalUrl?: string;
}

export function buildSeoDocId(targetType: 'product' | 'collection', targetKey: string): string {
  const cleanKey = targetKey
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${targetType}_${cleanKey || 'all'}`.slice(0, 128);
}

export function resolveCanonicalUrl(override?: string): string {
  if (typeof window === 'undefined') return override || '';
  const origin = window.location.origin;
  const fallback = `${origin}${window.location.pathname}`;
  const trimmed = (override || '').trim();
  if (!trimmed) return fallback;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `${origin}${trimmed.startsWith('/') ? trimmed : `/${trimmed}`}`;
}

function upsertMetaTag(attrName: 'name' | 'property', attrValue: string, content: string): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attrName}="${attrValue}"]`);
  if (!content.trim()) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonicalLink(href: string): void {
  if (typeof document === 'undefined') return;
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!href.trim()) {
    if (link) link.remove();
    return;
  }
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export function applyPageSeo(payload: PageSeoPayload): void {
  if (typeof document === 'undefined') return;

  const title = payload.title.trim();
  const description = payload.description.trim();
  const keywords = (payload.keywords || '').trim();
  const canonical = resolveCanonicalUrl(payload.canonicalUrl);

  if (title) {
    document.title = title;
    upsertMetaTag('property', 'og:title', title);
    upsertMetaTag('name', 'twitter:title', title);
  }

  if (description) {
    upsertMetaTag('name', 'description', description);
    upsertMetaTag('property', 'og:description', description);
    upsertMetaTag('name', 'twitter:description', description);
  }

  upsertMetaTag('name', 'keywords', keywords);
  upsertCanonicalLink(canonical);
  upsertMetaTag('property', 'og:url', canonical);
}
