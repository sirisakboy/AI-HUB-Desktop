import express from 'express';
import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { fetchRemoteCatalogDirect } from './src/lib/catalog.ts';
import type { CatalogResponse } from './src/shared/types.ts';

const PORT = Number(process.env.PORT || 3000);
const CATALOG_CACHE_TTL_MS = 5 * 60 * 1000;
const EMBED_CACHE_TTL_MS = 10 * 60 * 1000;
const EMBED_CACHE_MAX = 300;
const EMBED_TIMEOUT_MS = 4500;
const EMBED_MAX_REDIRECTS = 5;

let catalogCache: { data: CatalogResponse; expiresAt: number } | null = null;

interface EmbedCheckResult {
  embeddable: boolean;
  reason:
    | 'ok'
    | 'x-frame-options'
    | 'csp-frame-ancestors'
    | 'network-error'
    | 'timeout'
    | 'blocked';
  headerValue?: string;
  finalUrl?: string;
}

const embedCache = new Map<string, { result: EmbedCheckResult; expiresAt: number }>();

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a === 169 && b === 254) return true; // Link-local / metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // RFC1918
  if (a === 192 && b === 168) return true; // RFC1918
  if (a >= 224) return true; // Multicast / reserved
  return false;
}

function isPrivateIp(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (net.isIPv4(ip)) return isPrivateIpv4(ip);
  if (net.isIPv6(ip)) {
    if (ip === '::' || ip === '::1') return true;
    if (ip.startsWith('fc') || ip.startsWith('fd')) return true; // Unique local
    if (ip.startsWith('fe8') || ip.startsWith('fe9') || ip.startsWith('fea') || ip.startsWith('feb')) {
      return true; // Link-local
    }
    if (ip.startsWith('ff')) return true; // Multicast
    const mappedMatch = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mappedMatch) return isPrivateIpv4(mappedMatch[1]);
    return false;
  }
  return true;
}

async function assertPublicHttpUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid URL');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Unsupported protocol');
  }
  if (parsed.username || parsed.password) {
    throw new Error('Credentials in URL not allowed');
  }
  const hostname = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (hostname === 'localhost' || hostname.endsWith('.localhost') || hostname.endsWith('.local')) {
    throw new Error('Private hostname blocked');
  }
  if (net.isIP(hostname)) {
    if (isPrivateIp(hostname)) throw new Error('Private IP blocked');
    return parsed;
  }
  const records = await dns.lookup(hostname, { all: true });
  if (!records.length || records.some((r) => isPrivateIp(r.address))) {
    throw new Error('Resolved IP is private');
  }
  return parsed;
}

function evaluateEmbedHeaders(headers: Headers): Omit<EmbedCheckResult, 'finalUrl'> {
  const xfo = headers.get('x-frame-options')?.trim();
  if (xfo) {
    const normalized = xfo.toUpperCase();
    if (normalized.includes('DENY') || normalized.includes('SAMEORIGIN')) {
      return { embeddable: false, reason: 'x-frame-options', headerValue: `X-Frame-Options: ${xfo}` };
    }
  }

  const csp = headers.get('content-security-policy');
  if (csp) {
    const directives = csp.split(';').map((d) => d.trim());
    const frameAncestors = directives.find((d) => d.toLowerCase().startsWith('frame-ancestors'));
    if (frameAncestors) {
      const sources = frameAncestors
        .slice('frame-ancestors'.length)
        .trim()
        .split(/\s+/)
        .filter(Boolean);
      const allowsAll = sources.some((s) => s === '*' || s === 'https:' || s === 'http:');
      if (!allowsAll) {
        return {
          embeddable: false,
          reason: 'csp-frame-ancestors',
          headerValue: frameAncestors,
        };
      }
    }
  }

  return { embeddable: true, reason: 'ok' };
}

async function checkEmbedHeaders(startUrl: string): Promise<EmbedCheckResult> {
  const cached = embedCache.get(startUrl);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.result;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), EMBED_TIMEOUT_MS);
  try {
    let currentUrl = await assertPublicHttpUrl(startUrl);
    for (let hop = 0; hop <= EMBED_MAX_REDIRECTS; hop++) {
      let response = await fetch(currentUrl.toString(), {
        method: 'HEAD',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
        },
      });

      if (response.status === 405 || response.status === 501 || response.status === 403) {
        response = await fetch(currentUrl.toString(), {
          method: 'GET',
          redirect: 'manual',
          signal: controller.signal,
          headers: {
            'User-Agent':
              'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
            Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
            Range: 'bytes=0-0',
          },
        });
        response.body?.cancel().catch(() => {});
      }

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location || hop === EMBED_MAX_REDIRECTS) {
          break;
        }
        const nextUrl = new URL(location, currentUrl).toString();
        currentUrl = await assertPublicHttpUrl(nextUrl);
        continue;
      }

      const evaluated = evaluateEmbedHeaders(response.headers);
      const result: EmbedCheckResult = { ...evaluated, finalUrl: currentUrl.toString() };
      if (embedCache.size >= EMBED_CACHE_MAX) {
        const oldestKey = embedCache.keys().next().value;
        if (oldestKey) embedCache.delete(oldestKey);
      }
      embedCache.set(startUrl, { result, expiresAt: Date.now() + EMBED_CACHE_TTL_MS });
      return result;
    }

    return { embeddable: true, reason: 'ok', finalUrl: currentUrl.toString() };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return { embeddable: true, reason: 'timeout' };
    }
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('blocked') || msg.includes('Invalid') || msg.includes('Unsupported') || msg.includes('Credentials') || msg.includes('private')) {
      return { embeddable: false, reason: 'blocked' };
    }
    return { embeddable: true, reason: 'network-error' };
  } finally {
    clearTimeout(timer);
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, uptimeSeconds: Math.floor(process.uptime()) });
  });

  app.get('/api/check-embed', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl || rawUrl.length > 2048) {
      res.status(400).json({ embeddable: false, reason: 'blocked' });
      return;
    }
    const result = await checkEmbedHeaders(rawUrl);
    res.json(result);
  });

  app.get('/api/catalog', async (req, res) => {
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    if (!forceRefresh && catalogCache && catalogCache.expiresAt > Date.now()) {
      res.json(catalogCache.data);
      return;
    }

    try {
      const data = await fetchRemoteCatalogDirect();
      catalogCache = { data, expiresAt: Date.now() + CATALOG_CACHE_TTL_MS };
      res.json(data);
    } catch (err) {
      if (catalogCache) {
        res.json(catalogCache.data);
        return;
      }
      const message = err instanceof Error ? err.message : 'Failed to fetch AI catalog';
      res.status(502).json({ error: message });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    process.env.DISABLE_HMR = 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    // Serve a WebSocket-free /@vite/client shim when HMR is disabled so the preview never logs WS errors
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function injectQuery(url, queryToInject) {
  if (!url.includes('?')) return url + '?' + queryToInject;
  return url + '&' + queryToInject;
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    decline() {},
    on() {},
    off() {},
    send() {},
  };
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AI Hub Web App listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AI Hub server:', err);
  process.exit(1);
});
