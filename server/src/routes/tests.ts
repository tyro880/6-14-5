import { Router, Request, Response } from 'express';
import { TestResult } from '../models/TestResult';
import { flakyTestService } from '../services/FlakyTestService';
import { validate } from '../middleware/validation';
import { testResultIngestSchema } from '@ci-monitor/shared';

export const testRoutes = Router();

testRoutes.get('/flaky', async (req: Request, res: Response) => {
  try {
    const { repository, status } = req.query as any;
    if (!repository) {
      res.status(400).json({ error: 'Repository parameter required' });
      return;
    }
    const flakyTests = await flakyTestService.getFlakyTests(repository, status);
    res.json(flakyTests);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch flaky tests' });
  }
});

testRoutes.get('/flaky/:testId/history', async (req: Request, res: Response) => {
  try {
    const { FlakyTest } = await import('../models/FlakyTest');
    const test = await FlakyTest.findById(req.params.testId).lean();
    if (!test) {
      res.status(404).json({ error: 'Flaky test not found' });
      return;
    }

    const history = await TestResult.find({
      repository: test.repository,
      name: test.testName,
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    res.json({ test, history });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch history' });
  }
});

testRoutes.post('/flaky/:testId/resolve', async (req: Request, res: Response) => {
  try {
    const result = await flakyTestService.resolveManually(req.params.testId);
    if (!result) {
      res.status(404).json({ error: 'Flaky test not found' });
      return;
    }
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'Failed to resolve flaky test' });
  }
});

testRoutes.get('/:buildId', async (req: Request, res: Response) => {
  try {
    const results = await TestResult.find({ build: req.params.buildId })
      .sort({ suite: 1, name: 1 })
      .lean();

    const summary = {
      total: results.length,
      passed: results.filter((r) => r.status === 'passed').length,
      failed: results.filter((r) => r.status === 'failed').length,
      skipped: results.filter((r) => r.status === 'skipped').length,
      errored: results.filter((r) => r.status === 'errored').length,
    };

    res.json({ results, summary });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch test results' });
  }
});

testRoutes.post('/:buildId', validate(testResultIngestSchema), async (req: Request, res: Response) => {
  try {
    const { results } = req.body;

    const docs = results.map((r: any) => ({
      build: req.params.buildId,
      repository: r.repository,
      suite: r.suite,
      name: r.name,
      status: r.status,
      duration: r.duration || 0,
      errorMessage: r.errorMessage || null,
      stackTrace: r.stackTrace || null,
      retryCount: r.retryCount || 0,
      commit: r.commit,
      branch: r.branch,
    }));

    await TestResult.insertMany(docs);
    res.json({ message: 'Test results ingested', count: docs.length });
  } catch (err) {
    res.status(500).json({ error: 'Failed to ingest test results' });
  }
});
