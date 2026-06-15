import { Router, Request, Response } from 'express';
import { analyticsService } from '../services/AnalyticsService';
import { validate } from '../middleware/validation';
import { trendQuerySchema, bottleneckQuerySchema } from '@ci-monitor/shared';

export const analyticsRoutes = Router();

analyticsRoutes.get('/overview', async (_req: Request, res: Response) => {
  try {
    const overview = await analyticsService.getOverview();
    res.json(overview);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch overview' });
  }
});

analyticsRoutes.get('/trends', validate(trendQuerySchema, 'query'), async (req: Request, res: Response) => {
  try {
    const { repository, branch, days } = req.query as any;
    const trends = await analyticsService.getDurationTrends(repository, branch, days);
    res.json(trends);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch trends' });
  }
});

analyticsRoutes.get('/success-rate', validate(trendQuerySchema, 'query'), async (req: Request, res: Response) => {
  try {
    const { repository, days } = req.query as any;
    const rates = await analyticsService.getSuccessRate(repository, days);
    res.json(rates);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch success rates' });
  }
});

analyticsRoutes.get('/bottlenecks', validate(bottleneckQuerySchema, 'query'), async (req: Request, res: Response) => {
  try {
    const { repository, branch, days, percentile } = req.query as any;
    const bottlenecks = await analyticsService.getStageBottlenecks(repository, branch, days, percentile);
    res.json(bottlenecks);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch bottleneck analysis' });
  }
});

analyticsRoutes.get('/bottlenecks/:stageName/distribution', async (req: Request, res: Response) => {
  try {
    const { repository, days } = req.query as any;
    if (!repository) {
      res.status(400).json({ error: 'repository query parameter is required' });
      return;
    }
    const distribution = await analyticsService.getStageDurationDistribution(
      repository,
      req.params.stageName,
      days ? parseInt(days) : 30
    );
    res.json(distribution);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch stage distribution' });
  }
});
