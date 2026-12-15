import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

const NEXTGIS_OVERPASS_HOST = 'https://overpass.nextgis.com';
const OVERPASS_TIMEOUT_MS = 20000;
const MAX_QUERY_LENGTH = 4096;
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes
const MAX_CACHE_ENTRIES = 200;
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX_REQUESTS = 30;

interface CacheEntry {
  payload: unknown;
  expiresAt: number;
}

const queryCache = new Map<string, CacheEntry>();
const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();

app.set('trust proxy', 1);
app.use(express.urlencoded({ extended: false, limit: '32kb' }));
app.use(express.json({ limit: '32kb' }));

interface ResolvedNextGisConfig {
  url: string;
  keyForRedaction: string;
  mode: 'key' | 'url';
}

function getConfiguredNextGis(): ResolvedNextGisConfig | null {
  const raw = (process.env.NEXTGIS_OVERPASS_API_KEY || '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .trim();
  if (!raw || raw === 'YOUR_API_KEY' || raw === 'MY_NEXTGIS_OVERPASS_API_KEY') {
    return null;
  }

  if (/^https?:\/\//i.test(raw)) {
    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== 'https:' || parsed.hostname.toLowerCase() !== 'overpass.nextgis.com') {
        return null;
      }
      const cleanPath = parsed.pathname.replace(/\/+$/, '');
      if (!cleanPath) return null;
      const finalPath = cleanPath.endsWith('/api/interpreter')
        ? cleanPath
        : `${cleanPath}/api/interpreter`;
      const segments = cleanPath.split('/').filter(Boolean);
      const keySegment = segments[0] && segments[0] !== 'api' ? segments[0] : raw;
      return {
        url: `${NEXTGIS_OVERPASS_HOST}${finalPath}`,
        keyForRedaction: keySegment,
        mode: 'url',
      };
    } catch {
      return null;
    }
  }

  const cleanKey = raw.replace(/^\/+|\/+$/g, '');
  if (!cleanKey) return null;
  const finalPath = cleanKey.endsWith('/api/interpreter')
    ? `/${cleanKey}`
    : `/${encodeURIComponent(cleanKey)}/api/interpreter`;
  return {
    url: `${NEXTGIS_OVERPASS_HOST}${finalPath}`,
    keyForRedaction: cleanKey.split('/')[0],
    mode: 'key',
  };
}

function sanitizeMessage(message: string, apiKey: string | null): string {
  let clean = message;
  if (apiKey) {
    clean = clean.split(apiKey).join('[REDACTED]');
    clean = clean.split(encodeURIComponent(apiKey)).join('[REDACTED]');
  }
  clean = clean.replace(
    /overpass\.nextgis\.com\/[^/\s]+\/api\/interpreter/gi,
    'overpass.nextgis.com/[REDACTED]/api/interpreter'
  );
  return clean;
}

function getCacheKey(query: string): string {
  const normalized = query.replace(/\s+/g, ' ').trim();
  return crypto.createHash('sha256').update(normalized).digest('hex');
}

function readCache(key: string): unknown | null {
  const entry = queryCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    queryCache.delete(key);
    return null;
  }
  return entry.payload;
}

function writeCache(key: string, payload: unknown): void {
  if (queryCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = queryCache.keys().next().value;
    if (oldestKey) queryCache.delete(oldestKey);
  }
  queryCache.set(key, {
    payload,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
}

function checkRateLimit(clientKey: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const bucket = rateLimitBuckets.get(clientKey);
  if (!bucket || now >= bucket.resetAt) {
    rateLimitBuckets.set(clientKey, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    if (rateLimitBuckets.size > 1000) {
      for (const [k, v] of rateLimitBuckets) {
        if (now >= v.resetAt) rateLimitBuckets.delete(k);
      }
    }
    return { allowed: true, retryAfterSec: 0 };
  }

  if (bucket.count >= RATE_LIMIT_MAX_REQUESTS) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }

  bucket.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

function isValidOverpassQuery(query: string): { valid: boolean; reason?: string } {
  const trimmed = query.trim();
  if (!trimmed) {
    return { valid: false, reason: 'Missing Overpass QL query in request body ("data").' };
  }
  if (trimmed.length > MAX_QUERY_LENGTH) {
    return {
      valid: false,
      reason: `Overpass query exceeds maximum allowed length (${MAX_QUERY_LENGTH} characters).`,
    };
  }
  if (!/\[out:json\]/i.test(trimmed)) {
    return {
      valid: false,
      reason: 'Overpass query must request JSON output ([out:json]).',
    };
  }
  if (!/\b(node|way|relation|nwr)\b/i.test(trimmed)) {
    return {
      valid: false,
      reason: 'Overpass query must include at least one OSM element selector (node/way/relation).',
    };
  }
  return { valid: true };
}

app.get('/api/overpass/status', (_req: Request, res: Response) => {
  const resolved = getConfiguredNextGis();
  res.json({
    provider: 'nextgis',
    configured: Boolean(resolved),
    endpoint: '/api/overpass',
  });
});

app.post('/api/overpass', async (req: Request, res: Response) => {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  const rate = checkRateLimit(clientIp);
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSec));
    res.status(429).json({
      error: `Rate limit exceeded. Please wait ${rate.retryAfterSec}s before retrying.`,
    });
    return;
  }

  const rawQuery = typeof req.body?.data === 'string' ? req.body.data : '';
  const validation = isValidOverpassQuery(rawQuery);
  if (!validation.valid) {
    res.status(400).json({ error: validation.reason });
    return;
  }

  const resolved = getConfiguredNextGis();
  if (!resolved) {
    res.status(503).json({
      error:
        'NextGIS Overpass API key is not configured on the server. Set NEXTGIS_OVERPASS_API_KEY in AI Studio Secrets.',
    });
    return;
  }

  const apiKey = resolved.keyForRedaction;
  const cacheKey = getCacheKey(rawQuery);
  const cached = readCache(cacheKey);
  if (cached) {
    res.setHeader('X-Overpass-Cache', 'HIT');
    res.json(cached);
    return;
  }

  const bearerUrl = `${NEXTGIS_OVERPASS_HOST}/api/interpreter`;

  try {
    let upstreamRes = await fetch(bearerUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: `data=${encodeURIComponent(rawQuery)}`,
      signal: AbortSignal.timeout(OVERPASS_TIMEOUT_MS),
    });

    if (
      (upstreamRes.status === 401 || upstreamRes.status === 403) &&
      resolved.url !== bearerUrl
    ) {
      upstreamRes = await fetch(resolved.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
        },
        body: `data=${encodeURIComponent(rawQuery)}`,
        signal: AbortSignal.timeout(OVERPASS_TIMEOUT_MS),
      });
    }

    if (upstreamRes.status === 429) {
      const retryAfter = upstreamRes.headers.get('retry-after');
      if (retryAfter) {
        res.setHeader('Retry-After', retryAfter);
      }
      res.status(429).json({
        error: 'NextGIS Overpass API rate limit reached (HTTP 429). Please wait and retry.',
      });
      return;
    }

    if (upstreamRes.status === 401 || upstreamRes.status === 403) {
      res.status(502).json({
        error:
          'NextGIS Overpass API rejected authentication (check NEXTGIS_OVERPASS_API_KEY in server secrets).',
      });
      return;
    }

    if (!upstreamRes.ok) {
      res.status(502).json({
        error: `NextGIS Overpass API returned HTTP ${upstreamRes.status}.`,
      });
      return;
    }

    const contentType = upstreamRes.headers.get('content-type') || '';
    const rawText = await upstreamRes.text();

    if (!contentType.toLowerCase().includes('json')) {
      res.status(502).json({
        error: `Unexpected content-type from NextGIS Overpass ("${contentType || 'unknown'}"). Expected application/json.`,
      });
      return;
    }

    let parsed: any;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      res.status(502).json({
        error: 'NextGIS Overpass returned an invalid JSON response.',
      });
      return;
    }

    if (!parsed || !Array.isArray(parsed.elements)) {
      res.status(502).json({
        error: 'NextGIS Overpass JSON response is missing the elements array.',
      });
      return;
    }

    if (parsed.remark && parsed.elements.length === 0) {
      res.status(502).json({
        error: sanitizeMessage(String(parsed.remark).slice(0, 180), apiKey),
      });
      return;
    }

    writeCache(cacheKey, parsed);
    res.setHeader('X-Overpass-Cache', 'MISS');
    res.json(parsed);
  } catch (err) {
    if (err instanceof DOMException && err.name === 'TimeoutError') {
      res.status(504).json({
        error: `NextGIS Overpass request timed out after ${OVERPASS_TIMEOUT_MS / 1000}s.`,
      });
      return;
    }
    const rawErr = err instanceof Error ? err.message : 'Upstream network error';
    res.status(502).json({
      error: `Failed to reach NextGIS Overpass API: ${sanitizeMessage(rawErr, apiKey)}`,
    });
  }
});

async function startServer() {
  const isProduction = process.env.NODE_ENV === 'production';

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    const resolved = getConfiguredNextGis();
    console.log(
      `SafeCity AI server running on http://localhost:${PORT} (NextGIS Overpass configured: ${Boolean(resolved)}, mode: ${resolved?.mode || 'unset'})`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
