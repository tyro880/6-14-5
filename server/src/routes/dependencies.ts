import { Router, Request, Response } from 'express';
import { RepositoryDependency } from '../models/RepositoryDependency';
import { impactAnalysisService } from '../services/ImpactAnalysisService';
import { validate } from '../middleware/validation';
import { dependencyCreateSchema } from '@ci-monitor/shared';

export const dependencyRoutes = Router();

dependencyRoutes.get('/', async (req: Request, res: Response) => {
  try {
    const { repository } = req.query as any;
    const query: any = { isActive: true };
    if (repository) {
      query.$or = [{ sourceRepository: repository }, { targetRepository: repository }];
    }

    const deps = await RepositoryDependency.find(query)
      .populate('sourceRepository', 'name fullName provider')
      .populate('targetRepository', 'name fullName provider')
      .sort({ createdAt: -1 })
      .lean();

    res.json(deps);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch dependencies' });
  }
});

dependencyRoutes.get('/graph', async (_req: Request, res: Response) => {
  try {
    const graph = await impactAnalysisService.getDependencyGraph();
    res.json(graph);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch dependency graph' });
  }
});

dependencyRoutes.post('/', validate(dependencyCreateSchema), async (req: Request, res: Response) => {
  try {
    if (req.body.sourceRepository === req.body.targetRepository) {
      res.status(400).json({ error: 'A repository cannot depend on itself' });
      return;
    }

    const dep = await RepositoryDependency.create(req.body);
    res.status(201).json(dep);
  } catch (err: any) {
    if (err.code === 11000) {
      res.status(409).json({ error: 'Dependency relationship already exists' });
      return;
    }
    res.status(500).json({ error: 'Failed to create dependency' });
  }
});

dependencyRoutes.delete('/:id', async (req: Request, res: Response) => {
  try {
    const result = await RepositoryDependency.findByIdAndDelete(req.params.id);
    if (!result) {
      res.status(404).json({ error: 'Dependency not found' });
      return;
    }
    res.json({ message: 'Dependency deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete dependency' });
  }
});

dependencyRoutes.get('/:repoId/impact', async (req: Request, res: Response) => {
  try {
    const impact = await impactAnalysisService.getDownstreamImpact(req.params.repoId);
    res.json(impact);
  } catch (err) {
    res.status(500).json({ error: 'Failed to compute impact' });
  }
});

dependencyRoutes.get('/:repoId/upstream', async (req: Request, res: Response) => {
  try {
    const upstream = await impactAnalysisService.getUpstreamDependencies(req.params.repoId);
    res.json(upstream);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch upstream dependencies' });
  }
});
