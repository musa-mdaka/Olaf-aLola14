import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isProd = process.env.NODE_ENV === 'production';
const port = Number(process.env.PORT) || 3000;

const BLOCKED_PROBE_RE =
  /(?:^|\/)(?:\.env|\.git|\.htaccess|\.htpasswd|\.aws|\.ssh|\.firebaserc|wp-admin|wp-login|xmlrpc\.php|phpmyadmin|server-status|server-info|actuator|cgi-bin|config\.php|composer\.json|package\.json|firestore\.rules|firestore\.indexes\.json|firebase\.json|firebase-applet-config\.json)(?:\/|$|\?)/i;

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = isProd ? 180 : 600;
const ipHits = new Map<string, { count: number; resetAt: number }>();

function pruneRateTable(now: number): void {
  if (ipHits.size < 5000) return;
  for (const [ip, entry] of ipHits) {
    if (entry.resetAt <= now) ipHits.delete(ip);
  }
}

function hasPathSpoofing(rawUrl: string): boolean {
  if (!rawUrl || rawUrl.length > 2048) return true;
  if (rawUrl.includes('\0') || rawUrl.includes('\\')) return true;
  const qIndex = rawUrl.indexOf('?');
  const pathOnly = qIndex === -1 ? rawUrl : rawUrl.slice(0, qIndex);
  let decoded = pathOnly;
  try {
    decoded = decodeURIComponent(pathOnly);
  } catch {
    return true;
  }
  if (
    decoded.includes('\0') ||
    decoded.includes('\\') ||
    decoded.includes('..') ||
    decoded.startsWith('//')
  ) {
    return true;
  }
  if (BLOCKED_PROBE_RE.test(decoded)) return true;
  return false;
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Security headers (iframe-safe for preview environments; popup-safe for Google Sign-In)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
    next();
  });

  // Directory-spoofing, traversal, and common scanner firewall
  app.use((req, res, next) => {
    if (hasPathSpoofing(req.originalUrl || req.url)) {
      res.status(403).type('text/plain').send('Forbidden');
      return;
    }

    // Per-IP burst rate limiting (skip static asset hashes in production)
    const now = Date.now();
    pruneRateTable(now);
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const current = ipHits.get(ip);
    if (!current || current.resetAt <= now) {
      ipHits.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    } else {
      current.count += 1;
      if (current.count > RATE_MAX_REQUESTS) {
        res.setHeader('Retry-After', String(Math.ceil((current.resetAt - now) / 1000)));
        res.status(429).type('text/plain').send('Too many requests. Please slow down.');
        return;
      }
    }

    next();
  });

  // Health endpoint (exposes zero secrets)
  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexHtmlPath = path.resolve(distDir, 'index.html');

    // Deny directory listings and dotfiles; cache immutable hashed assets aggressively
    app.use(
      express.static(distDir, {
        dotfiles: 'deny',
        index: false,
        etag: true,
        maxAge: '7d',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      }),
    );

    // Safe SPA fallback confined strictly inside distDir
    app.get('*', (req, res) => {
      if (req.path.includes('.') && !req.path.endsWith('.html')) {
        res.status(404).type('text/plain').send('Not found');
        return;
      }
      const resolved = path.resolve(indexHtmlPath);
      if (!resolved.startsWith(distDir + path.sep) || !fs.existsSync(resolved)) {
        res.status(404).type('text/plain').send('Not found');
        return;
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(resolved);
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port} (${isProd ? 'production' : 'development'})`);
  });
}

void startServer();
