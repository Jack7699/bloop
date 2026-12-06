import type { IncomingMessage, ServerResponse } from 'node:http';
import { createBloopApp } from '../server/app';

let appInstance: ReturnType<typeof createBloopApp> | null = null;

function getApp() {
  if (!appInstance) {
    appInstance = createBloopApp();
  }
  return appInstance;
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    const rawUrl = req.url || '/api';
    const parsed = new URL(rawUrl, 'http://localhost');
    const rewrittenPath = parsed.searchParams.get('__vercel_path');

    if (rewrittenPath !== null) {
      parsed.searchParams.delete('__vercel_path');
      const cleanPath = rewrittenPath.replace(/^\/+/, '');
      const qs = parsed.searchParams.toString();
      req.url = `/api/${cleanPath}${qs ? `?${qs}` : ''}`;
    } else if (!rawUrl.startsWith('/api')) {
      req.url = `/api${rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`}`;
    }

    const app = getApp();
    await new Promise<void>((resolve) => {
      res.once('finish', resolve);
      res.once('close', resolve);
      app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
    });
  } catch (err) {
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify({
          error: err instanceof Error ? err.message : 'Serverless handler error.',
        })
      );
    }
  }
}
