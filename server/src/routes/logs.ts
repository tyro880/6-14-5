import { Router, Request, Response } from 'express';
import { logService } from '../services/LogService';
import { validate } from '../middleware/validation';
import { logSearchSchema, logIngestSchema } from '@ci-monitor/shared';

export const logRoutes = Router();

logRoutes.get('/:buildId', async (req: Request, res: Response) => {
  try {
    const { stage, job, offset, limit } = req.query as any;
    const result = await logService.getLogsByBuild(req.params.buildId, {
      stage,
      job,
      offset: offset ? parseInt(offset) : undefined,
      limit: limit ? parseInt(limit) : undefined,
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch logs' });
  }
});

logRoutes.get('/:buildId/search', validate(logSearchSchema, 'query'), async (req: Request, res: Response) => {
  try {
    const { query, stage, job, level, page, limit } = req.query as any;
    const result = await logService.searchLogs(req.params.buildId, query, {
      stage,
      job,
      level,
      page,
      limit,
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'Failed to search logs' });
  }
});

logRoutes.post('/:buildId', validate(logIngestSchema), async (req: Request, res: Response) => {
  try {
    const { lines } = req.body;
    await logService.ingestLogs(req.params.buildId, lines);
    res.json({ message: 'Logs ingested', count: lines.length });
  } catch (err) {
    res.status(500).json({ error: 'Failed to ingest logs' });
  }
});
