import type { AIService, CatalogResponse, HubData, ServiceCategory } from '../shared/types.ts';
import { createDefaultHubData } from '../shared/defaults.ts';

const STORAGE_KEY = 'aihub-pwa-data-v3';
const VALID_CATEGORIES = new Set<ServiceCategory>([
  'chatbot',
  'research',
  'writing',
  'image',
  'video',
  'voice',
  'music',
  'translator',
  'presentation',
  'all_in_one',
  'custom',
]);

export function normalizeSafeUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (parsed.username || parsed.password) return null;
    return parsed.toString().replace(/\/$/, '');
  } catch {
    return null;
  }
}

function urlKey(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.hostname.toLowerCase().replace(/^www\./, '')}${parsed.pathname.replace(/\/+$/, '').toLowerCase()}`;
  } catch {
    return url.toLowerCase();
  }
}

export function sanitizeService(raw: unknown, fallbackOrder: number): AIService | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const name = typeof obj.name === 'string' ? obj.name.trim().slice(0, 60) : '';
  const url = typeof obj.url === 'string' ? normalizeSafeUrl(obj.url) : null;
  if (!name || !url) return null;

  const rawId = typeof obj.id === 'string' ? obj.id.trim().replace(/[^a-zA-Z0-9_-]/g, '') : '';
  const id = rawId || `custom-${Date.now()}-${fallbackOrder}`;
  const category =
    typeof obj.category === 'string' && VALID_CATEGORIES.has(obj.category as ServiceCategory)
      ? (obj.category as ServiceCategory)
      : 'chatbot';
  const rawAccent = typeof obj.accentColor === 'string' ? obj.accentColor.trim() : '#38bdf8';
  const accentColor = /^#[0-9a-fA-F]{6}$/.test(rawAccent) ? rawAccent : '#38bdf8';
  const iconKey =
    typeof obj.iconKey === 'string' && obj.iconKey.trim() ? obj.iconKey.trim().slice(0, 32) : 'globe';

  return {
    id,
    name,
    url,
    category,
    descriptionTh: typeof obj.descriptionTh === 'string' ? obj.descriptionTh.slice(0, 200) : '',
    descriptionEn: typeof obj.descriptionEn === 'string' ? obj.descriptionEn.slice(0, 200) : '',
    accentColor,
    iconKey,
    isFavorite: Boolean(obj.isFavorite),
    isEnabled: obj.isEnabled !== false,
    order: typeof obj.order === 'number' && Number.isFinite(obj.order) ? obj.order : fallbackOrder,
    isCustom: Boolean(obj.isCustom),
    pricing: typeof obj.pricing === 'string' ? obj.pricing.slice(0, 40) : undefined,
    privacy: typeof obj.privacy === 'string' ? obj.privacy.slice(0, 40) : undefined,
    loginRequired: typeof obj.loginRequired === 'boolean' ? obj.loginRequired : undefined,
    bestFor: Array.isArray(obj.bestFor)
      ? obj.bestFor.filter((x): x is string => typeof x === 'string').slice(0, 8)
      : undefined,
  };
}

export function sanitizeHubData(raw: unknown): HubData {
  const defaults = createDefaultHubData();
  if (!raw || typeof raw !== 'object') return defaults;
  const obj = raw as Record<string, unknown>;

  const rawServices = Array.isArray(obj.services) ? obj.services.slice(0, 500) : defaults.services;
  const services = rawServices
    .map((item, idx) => sanitizeService(item, idx))
    .filter((item): item is AIService => item !== null)
    .sort((a, b) => a.order - b.order)
    .map((item, idx) => ({ ...item, order: idx }));

  return {
    version: 3,
    language: obj.language === 'en' ? 'en' : 'th',
    services: services.length > 0 ? services : defaults.services,
    catalogVersion: typeof obj.catalogVersion === 'string' ? obj.catalogVersion.slice(0, 32) : undefined,
    lastSyncedAt: typeof obj.lastSyncedAt === 'string' ? obj.lastSyncedAt.slice(0, 40) : undefined,
    updatedAt: new Date().toISOString(),
  };
}

export function mergeCatalogIntoHubData(
  current: HubData,
  catalog: CatalogResponse
): { data: HubData; addedCount: number; updatedCount: number } {
  const existingByUrl = new Map<string, AIService>();
  for (const svc of current.services) {
    existingByUrl.set(urlKey(svc.url), svc);
  }

  const nextServices: AIService[] = [];
  const seenUrls = new Set<string>();
  let addedCount = 0;
  let updatedCount = 0;

  // Keep user's custom services first or intact
  for (const svc of current.services) {
    if (svc.isCustom) {
      const k = urlKey(svc.url);
      if (!seenUrls.has(k)) {
        seenUrls.add(k);
        nextServices.push(svc);
      }
    }
  }

  for (const remote of catalog.services) {
    const k = urlKey(remote.url);
    if (seenUrls.has(k)) continue;
    seenUrls.add(k);

    const existing = existingByUrl.get(k);
    if (existing) {
      updatedCount++;
      nextServices.push({
        ...remote,
        id: existing.id,
        isFavorite: existing.isFavorite,
        isEnabled: existing.isEnabled,
        isCustom: false,
      });
    } else {
      addedCount++;
      nextServices.push(remote);
    }
  }

  // Keep any old non-custom services user had favorited even if removed upstream
  for (const svc of current.services) {
    const k = urlKey(svc.url);
    if (!seenUrls.has(k) && svc.isFavorite) {
      seenUrls.add(k);
      nextServices.push(svc);
    }
  }

  const ordered = nextServices.map((s, idx) => ({ ...s, order: idx }));
  const merged: HubData = {
    ...current,
    services: ordered,
    catalogVersion: catalog.version,
    lastSyncedAt: catalog.fetchedAt,
    updatedAt: new Date().toISOString(),
  };

  return { data: saveHubData(merged), addedCount, updatedCount };
}

export function loadHubData(): HubData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return sanitizeHubData(JSON.parse(raw));
    }
  } catch {
    // Ignore storage errors
  }
  return createDefaultHubData();
}

export function saveHubData(data: HubData): HubData {
  const clean = sanitizeHubData(data);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore quota errors
  }
  return clean;
}

export function exportHubJson(data: HubData): void {
  const stamp = new Date().toISOString().slice(0, 10);
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ai-hub-backup-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
