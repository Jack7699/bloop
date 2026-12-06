import type { IncomingMessage, ServerResponse } from 'node:http';
import { createBloopApp } from '../server/app.ts';

const app = createBloopApp();

export default function handler(req: IncomingMessage, res: ServerResponse): void {
  if (req.url && !req.url.startsWith('/api')) {
    req.url = `/api${req.url.startsWith('/') ? req.url : `/${req.url}`}`;
  }
  app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
}
