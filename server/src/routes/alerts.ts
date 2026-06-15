import { Router, Request, Response } from 'express';
import { alertService } from '../services/AlertService';
import { validate } from '../middleware/validation';
import { alertCreateSchema } from '@ci-monitor/shared';

export const alertRoutes = Router();

alertRoutes.get('/', async (req: Request, res: Response) => {
  try {
    const { repository, isActive } = req.query as any;
    const alerts = await alertService.getAlerts({
      repository,
      isActive: isActive === 'true' ? true : isActive === 'false' ? false : undefined,
    });
    res.json(alerts);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch alerts' });
  }
});

alertRoutes.post('/', validate(alertCreateSchema), async (req: Request, res: Response) => {
  try {
    const alert = await alertService.createAlert({
      ...req.body,
      createdBy: '000000000000000000000000',
    });
    res.status(201).json(alert);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create alert' });
  }
});

alertRoutes.put('/:id', async (req: Request, res: Response) => {
  try {
    const alert = await alertService.updateAlert(req.params.id, req.body);
    if (!alert) {
      res.status(404).json({ error: 'Alert not found' });
      return;
    }
    res.json(alert);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update alert' });
  }
});

alertRoutes.delete('/:id', async (req: Request, res: Response) => {
  try {
    const deleted = await alertService.deleteAlert(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Alert not found' });
      return;
    }
    res.json({ message: 'Alert deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete alert' });
  }
});
