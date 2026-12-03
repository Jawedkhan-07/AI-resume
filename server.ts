import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import {
  formatApiError,
  runFullResumeAnalysis,
  runSkillGapAnalysis,
} from './api/_lib/resumeService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '15mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

app.post('/api/analyze', async (req: Request, res: Response) => {
  try {
    const result = await runFullResumeAnalysis(req.body ?? {});
    res.json(result);
  } catch (err) {
    const statusCode = (err as { statusCode?: number })?.statusCode;
    if (statusCode === 400) {
      res.status(400).json({ error: (err as Error).message });
      return;
    }
    console.error('Error in /api/analyze:', err);
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/skill-gap', async (req: Request, res: Response) => {
  try {
    const result = await runSkillGapAnalysis(req.body ?? {});
    res.json(result);
  } catch (err) {
    const statusCode = (err as { statusCode?: number })?.statusCode;
    if (statusCode === 400) {
      res.status(400).json({ error: (err as Error).message });
      return;
    }
    console.error('Error in /api/skill-gap:', err);
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

app.use(
  '/api',
  (err: unknown, _req: Request, res: Response, _next: express.NextFunction) => {
    const status =
      typeof (err as { status?: number })?.status === 'number'
        ? (err as { status: number }).status
        : 500;
    const message =
      err instanceof Error ? err.message : 'Unexpected server error processing request.';
    res.status(status).json({ error: message });
  }
);

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV !== 'production') {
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
    console.log(`Meridian Resume Studio server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
