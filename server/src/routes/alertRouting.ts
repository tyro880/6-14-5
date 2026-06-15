import { Router, Request, Response } from 'express';
import { AlertRoutingRule } from '../models/AlertRoutingRule';
import { AlertDelivery } from '../models/AlertDelivery';
import { alertService } from '../services/AlertService';
import { validate } from '../middleware/validation';
import { alertRoutingCreateSchema } from '@ci-monitor/shared';

export const alertRoutingRoutes = Router();

alertRoutingRoutes.get('/', async (req: Request, res: Response) => {
  try {
    const { repository, alertType, isActive } = req.query as any;
    const query: any = {};
    if (repository) query.repository = repository;
    if (alertType) query.alertType = alertType;
    if (isActive !== undefined) query.isActive = isActive === 'true';

    const rules = await AlertRoutingRule.find(query)
      .populate('repository', 'name fullName')
      .sort({ createdAt: -1 })
      .lean();

    res.json(rules);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch routing rules' });
  }
});

alertRoutingRoutes.post('/', validate(alertRoutingCreateSchema), async (req: Request, res: Response) => {
  try {
    const rule = await AlertRoutingRule.create(req.body);
    res.status(201).json(rule);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create routing rule' });
  }
});

alertRoutingRoutes.put('/:id', async (req: Request, res: Response) => {
  try {
    const rule = await AlertRoutingRule.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!rule) {
      res.status(404).json({ error: 'Routing rule not found' });
      return;
    }
    res.json(rule);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update routing rule' });
  }
});

alertRoutingRoutes.delete('/:id', async (req: Request, res: Response) => {
  try {
    const result = await AlertRoutingRule.findByIdAndDelete(req.params.id);
    if (!result) {
      res.status(404).json({ error: 'Routing rule not found' });
      return;
    }
    res.json({ message: 'Routing rule deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete routing rule' });
  }
});

alertRoutingRoutes.get('/deliveries', async (req: Request, res: Response) => {
  try {
    const { since, status, limit } = req.query as any;
    const query: any = {};
    if (since) query.createdAt = { $gte: new Date(since) };
    if (status) query.status = status;

    const deliveries = await AlertDelivery.find(query)
      .populate('alert', 'type')
      .populate('recipient', 'username email')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit) || 100)
      .lean();

    res.json(deliveries);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch deliveries' });
  }
});

alertRoutingRoutes.get('/stats', async (req: Request, res: Response) => {
  try {
    const { since } = req.query as any;
    const sinceDate = since ? new Date(since) : undefined;
    const stats = await alertService.getDeliveryStats(sinceDate);
    res.json(stats);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch delivery stats' });
  }
});
