import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { Repository } from '../models/Repository';
import { validate } from '../middleware/validation';
import { repositoryCreateSchema } from '@ci-monitor/shared';

export const repositoryRoutes = Router();

repositoryRoutes.get('/', async (_req: Request, res: Response) => {
  try {
    const repos = await Repository.find({ isActive: true }).sort({ name: 1 }).lean();
    res.json(repos);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch repositories' });
  }
});

repositoryRoutes.post('/', validate(repositoryCreateSchema), async (req: Request, res: Response) => {
  try {
    const webhookSecret = crypto.randomBytes(32).toString('hex');
    const repo = await Repository.create({
      ...req.body,
      webhookSecret,
      owner: req.body.owner || '000000000000000000000000',
    });
    res.status(201).json(repo);
  } catch (err: any) {
    if (err.code === 11000) {
      res.status(409).json({ error: 'Repository already exists' });
      return;
    }
    res.status(500).json({ error: 'Failed to create repository' });
  }
});

repositoryRoutes.put('/:id', async (req: Request, res: Response) => {
  try {
    const repo = await Repository.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!repo) {
      res.status(404).json({ error: 'Repository not found' });
      return;
    }
    res.json(repo);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update repository' });
  }
});

repositoryRoutes.delete('/:id', async (req: Request, res: Response) => {
  try {
    const repo = await Repository.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true });
    if (!repo) {
      res.status(404).json({ error: 'Repository not found' });
      return;
    }
    res.json({ message: 'Repository deactivated' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete repository' });
  }
});

repositoryRoutes.post('/:id/regenerate-secret', async (req: Request, res: Response) => {
  try {
    const webhookSecret = crypto.randomBytes(32).toString('hex');
    const repo = await Repository.findByIdAndUpdate(
      req.params.id,
      { webhookSecret },
      { new: true }
    );
    if (!repo) {
      res.status(404).json({ error: 'Repository not found' });
      return;
    }
    res.json({ webhookSecret });
  } catch (err) {
    res.status(500).json({ error: 'Failed to regenerate secret' });
  }
});
