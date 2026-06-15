import { Router, Request, Response } from 'express';
import { buildService } from '../services/BuildService';
import { validate } from '../middleware/validation';
import { buildQuerySchema, buildCompareSchema, trendQuerySchema } from '@ci-monitor/shared';

export const buildRoutes = Router();

buildRoutes.get('/', validate(buildQuerySchema, 'query'), async (req: Request, res: Response) => {
  try {
    const result = await buildService.getBuilds(req.query as any);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch builds' });
  }
});

buildRoutes.get('/compare', validate(buildCompareSchema, 'query'), async (req: Request, res: Response) => {
  try {
    const { buildA, buildB } = req.query as any;
    const result = await buildService.compareBuilds(buildA, buildB);
    if (!result) {
      res.status(404).json({ error: 'One or both builds not found' });
      return;
    }
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'Failed to compare builds' });
  }
});

buildRoutes.get('/trends', validate(trendQuerySchema, 'query'), async (req: Request, res: Response) => {
  try {
    const { analyticsService } = await import('../services/AnalyticsService');
    const { repository, branch, days } = req.query as any;
    const trends = await analyticsService.getDurationTrends(repository, branch, days);
    res.json(trends);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch trends' });
  }
});

buildRoutes.get('/:id', async (req: Request, res: Response) => {
  try {
    const build = await buildService.getBuildById(req.params.id);
    if (!build) {
      res.status(404).json({ error: 'Build not found' });
      return;
    }
    res.json(build);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch build' });
  }
});

buildRoutes.get('/:id/stages', async (req: Request, res: Response) => {
  try {
    const build = await buildService.getBuildById(req.params.id);
    if (!build) {
      res.status(404).json({ error: 'Build not found' });
      return;
    }
    res.json(build.stages);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch stages' });
  }
});
