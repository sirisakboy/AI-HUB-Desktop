import type { AIService, CatalogResponse, ServiceCategory } from '../shared/types.ts';

const AIS_JSON_URL =
  'https://raw.githubusercontent.com/SilentCoderHere/aihub-config-data/main/ais.json';
const SERVICES_LIST_URL =
  'https://raw.githubusercontent.com/SilentCoderHere/aihub-config-data/main/ai_services_list.json';

const CATEGORY_COLORS: Record<ServiceCategory, string> = {
  chatbot: '#38bdf8',
  research: '#22d3ee',
  writing: '#a78bfa',
  image: '#f472b6',
  video: '#fb7185',
  voice: '#34d399',
  music: '#fbbf24',
  translator: '#60a5fa',
  presentation: '#fb923c',
  all_in_one: '#10b981',
  custom: '#94a3b8',
};

const CATEGORY_ICONS: Record<ServiceCategory, string> = {
  chatbot: 'message-square',
  research: 'search',
  writing: 'code',
  image: 'box',
  video: 'radar',
  voice: 'cpu',
  music: 'orbit',
  translator: 'globe',
  presentation: 'layers',
  all_in_one: 'grid',
  custom: 'globe',
};

export function mapRemoteCategory(raw: string): ServiceCategory {
  const key = raw.trim().toLowerCase();
  if (key.includes('chatbot') || key.includes('chat')) return 'chatbot';
  if (key.includes('research')) return 'research';
  if (key.includes('writing')) return 'writing';
  if (key.includes('image')) return 'image';
  if (key.includes('video')) return 'video';
  if (key.includes('voice') || key.includes('audio')) return 'voice';
  if (key.includes('music')) return 'music';
  if (key.includes('translat')) return 'translator';
  if (key.includes('presentation') || key.includes('slide')) return 'presentation';
  if (key.includes('many in one') || key.includes('all in one')) return 'all_in_one';
  return 'chatbot';
}

function safeCatalogUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (parsed.username || parsed.password) return null;
    return parsed.toString().replace(/\/$/, '');
  } catch {
    return null;
  }
}

function urlDedupeKey(url: string): string {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const p = parsed.pathname.replace(/\/+$/, '').toLowerCase();
    return `${host}${p}`;
  } catch {
    return url.toLowerCase();
  }
}

function makeSlugId(name: string, fallbackIndex: number): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return slug || `ai-${fallbackIndex}`;
}

function normalizeHex(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const clean = raw.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(clean)) return `#${clean.toLowerCase()}`;
  return fallback;
}

const DEFAULT_FAVORITES = new Set([
  'chatgpt',
  'claude',
  'gemini',
  'deepseek',
  'perplexity',
  'duck-ai',
]);

export function parseRemoteCatalog(aisJson: unknown, listJson: unknown): CatalogResponse {
  const colorByKey = new Map<string, string>();
  const colorByName = new Map<string, string>();
  const extraServices: Array<{
    name: string;
    url: string;
    pricing: string;
    privacy: string;
    color: string;
  }> = [];

  let version = 'latest';
  if (listJson && typeof listJson === 'object') {
    const listObj = listJson as Record<string, unknown>;
    if (typeof listObj.version === 'string' && listObj.version.trim()) {
      version = listObj.version.trim().slice(0, 32);
    }
    if (Array.isArray(listObj.ai_services)) {
      for (const entry of listObj.ai_services) {
        if (!Array.isArray(entry) || entry.length < 2) continue;
        const name = typeof entry[0] === 'string' ? entry[0].trim() : '';
        const url = safeCatalogUrl(entry[1]);
        if (!name || !url) continue;
        const pricing = typeof entry[2] === 'string' ? entry[2].trim().toLowerCase() : '';
        const privacyRaw = typeof entry[3] === 'string' ? entry[3].trim().toLowerCase() : '';
        const privacy = privacyRaw.includes('privacy focused') ? 'friendly' : privacyRaw.includes('not for privacy') ? 'avoid' : '';
        const color = normalizeHex(entry[4], '');
        const key = urlDedupeKey(url);
        if (color) {
          colorByKey.set(key, color);
          colorByName.set(name.toLowerCase(), color);
        }
        extraServices.push({ name, url, pricing, privacy, color });
      }
    }
  }

  const seenKeys = new Set<string>();
  const usedIds = new Set<string>();
  const merged: AIService[] = [];

  const assignUniqueId = (name: string, idx: number): string => {
    const base = makeSlugId(name, idx);
    let candidate = base;
    let n = 2;
    while (usedIds.has(candidate)) {
      candidate = `${base}-${n++}`;
    }
    usedIds.add(candidate);
    return candidate;
  };

  if (aisJson && typeof aisJson === 'object') {
    for (const [rawCat, rawList] of Object.entries(aisJson as Record<string, unknown>)) {
      if (!Array.isArray(rawList)) continue;
      const category = mapRemoteCategory(rawCat);
      for (const item of rawList) {
        if (!item || typeof item !== 'object') continue;
        const obj = item as Record<string, unknown>;
        const name = typeof obj.name === 'string' ? obj.name.trim().slice(0, 60) : '';
        const url = safeCatalogUrl(obj.website ?? obj.url);
        if (!name || !url) continue;

        const dedupe = urlDedupeKey(url);
        if (seenKeys.has(dedupe)) continue;
        seenKeys.add(dedupe);

        const bestFor = Array.isArray(obj.best_for)
          ? obj.best_for.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).map((x) => x.trim().slice(0, 40)).slice(0, 6)
          : [];
        const id = assignUniqueId(name, merged.length);
        const accentColor =
          colorByKey.get(dedupe) ??
          colorByName.get(name.toLowerCase()) ??
          CATEGORY_COLORS[category];

        merged.push({
          id,
          name,
          url,
          category,
          descriptionEn: bestFor.join(' · '),
          descriptionTh: bestFor.join(' · '),
          accentColor,
          iconKey: CATEGORY_ICONS[category],
          isFavorite: DEFAULT_FAVORITES.has(id),
          isEnabled: true,
          order: merged.length,
          isCustom: false,
          pricing: typeof obj.pricing === 'string' ? obj.pricing.trim().toLowerCase() : undefined,
          privacy: typeof obj.privacy === 'string' ? obj.privacy.trim().toLowerCase() : undefined,
          loginRequired: typeof obj.login_required === 'boolean' ? obj.login_required : undefined,
          bestFor,
        });
      }
    }
  }

  for (const extra of extraServices) {
    const dedupe = urlDedupeKey(extra.url);
    if (seenKeys.has(dedupe)) continue;
    seenKeys.add(dedupe);
    const id = assignUniqueId(extra.name, merged.length);
    merged.push({
      id,
      name: extra.name.slice(0, 60),
      url: extra.url,
      category: 'chatbot',
      descriptionEn: '',
      descriptionTh: '',
      accentColor: extra.color || CATEGORY_COLORS.chatbot,
      iconKey: 'message-square',
      isFavorite: DEFAULT_FAVORITES.has(id),
      isEnabled: true,
      order: merged.length,
      isCustom: false,
      pricing: extra.pricing || undefined,
      privacy: extra.privacy || undefined,
    });
  }

  return {
    version,
    fetchedAt: new Date().toISOString(),
    totalCount: merged.length,
    services: merged,
    source: 'SilentCoderHere/aihub-config-data',
  };
}

export async function fetchRemoteCatalogDirect(): Promise<CatalogResponse> {
  const [aisRes, listRes] = await Promise.all([
    fetch(AIS_JSON_URL, { cache: 'no-store' }),
    fetch(SERVICES_LIST_URL, { cache: 'no-store' }),
  ]);
  if (!aisRes.ok && !listRes.ok) {
    throw new Error('Could not reach AI Hub catalog');
  }
  const aisJson = aisRes.ok ? await aisRes.json() : {};
  const listJson = listRes.ok ? await listRes.json() : {};
  return parseRemoteCatalog(aisJson, listJson);
}
