import express from 'express';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { createBloopApp } from './server/app.ts';

const PORT = 3000;

async function startServer(): Promise<void> {
  const app = createBloopApp();

  // Frontend serving (Vite dev middleware or production dist)
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BLOOP server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start BLOOP server:', err);
  process.exit(1);
});
