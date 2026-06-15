import express, { Router, Request, Response } from 'express';
import { Repository } from '../models/Repository';
import { Build } from '../models/Build';
import { buildService } from '../services/BuildService';
import { parseGitHubWebhook, verifyGitHubSignature } from '../webhooks/github';
import { parseGitLabWebhook, verifyGitLabToken } from '../webhooks/gitlab';
import { parseJenkinsWebhook } from '../webhooks/jenkins';
import { parseGiteeWebhook, verifyGiteeToken, verifyGiteeSignature } from '../webhooks/gitee';
import { parseBitbucketWebhook, verifyBitbucketSignature } from '../webhooks/bitbucket';
import { logger } from '../utils/logger';

export const webhookRoutes = Router();

webhookRoutes.post('/github', express.raw({ type: 'application/json' }), async (req: Request, res: Response) => {
  try {
    const event = req.headers['x-github-event'] as string;
    const signature = req.headers['x-hub-signature-256'] as string;
    const payload = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
    const parsed = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;

    const repoFullName = parsed.repository?.full_name;
    if (!repoFullName) {
      res.status(400).json({ error: 'Missing repository info' });
      return;
    }

    const repo = await Repository.findOne({ fullName: repoFullName, provider: 'github' });
    if (!repo) {
      res.status(404).json({ error: 'Repository not registered' });
      return;
    }

    if (signature && !verifyGitHubSignature(payload, signature, repo.webhookSecret)) {
      res.status(401).json({ error: 'Invalid signature' });
      return;
    }

    const buildInput = parseGitHubWebhook(event, parsed, repo._id.toString());
    if (!buildInput) {
      res.json({ message: 'Event ignored' });
      return;
    }

    const existing = await Build.findOne({
      repository: repo._id,
      externalId: buildInput.externalId,
    });

    if (existing) {
      await buildService.updateBuildStatus(existing._id.toString(), buildInput.status);
    } else {
      await buildService.createBuild(buildInput);
    }

    res.json({ message: 'Webhook processed' });
  } catch (err) {
    logger.error({ err }, 'GitHub webhook error');
    res.status(500).json({ error: 'Webhook processing failed' });
  }
});

webhookRoutes.post('/gitlab', async (req: Request, res: Response) => {
  try {
    const token = req.headers['x-gitlab-token'] as string;

    const repoFullName = req.body.project?.path_with_namespace;
    if (!repoFullName) {
      res.status(400).json({ error: 'Missing project info' });
      return;
    }

    const repo = await Repository.findOne({ fullName: repoFullName, provider: 'gitlab' });
    if (!repo) {
      res.status(404).json({ error: 'Repository not registered' });
      return;
    }

    if (token && !verifyGitLabToken(token, repo.webhookSecret)) {
      res.status(401).json({ error: 'Invalid token' });
      return;
    }

    const buildInput = parseGitLabWebhook(req.body, repo._id.toString());
    if (!buildInput) {
      res.json({ message: 'Event ignored' });
      return;
    }

    const existing = await Build.findOne({
      repository: repo._id,
      externalId: buildInput.externalId,
    });

    if (existing) {
      await buildService.updateBuildStatus(existing._id.toString(), buildInput.status);
    } else {
      await buildService.createBuild(buildInput);
    }

    res.json({ message: 'Webhook processed' });
  } catch (err) {
    logger.error({ err }, 'GitLab webhook error');
    res.status(500).json({ error: 'Webhook processing failed' });
  }
});

webhookRoutes.post('/jenkins', async (req: Request, res: Response) => {
  try {
    const repoId = req.query.repository as string;
    if (!repoId) {
      res.status(400).json({ error: 'Missing repository query parameter' });
      return;
    }

    const repo = await Repository.findById(repoId);
    if (!repo) {
      res.status(404).json({ error: 'Repository not registered' });
      return;
    }

    const buildInput = parseJenkinsWebhook(req.body, repo._id.toString());
    if (!buildInput) {
      res.json({ message: 'Event ignored' });
      return;
    }

    const existing = await Build.findOne({
      repository: repo._id,
      externalId: buildInput.externalId,
    });

    if (existing) {
      await buildService.updateBuildStatus(existing._id.toString(), buildInput.status);
    } else {
      await buildService.createBuild(buildInput);
    }

    res.json({ message: 'Webhook processed' });
  } catch (err) {
    logger.error({ err }, 'Jenkins webhook error');
    res.status(500).json({ error: 'Webhook processing failed' });
  }
});

webhookRoutes.post('/gitee', async (req: Request, res: Response) => {
  try {
    const token = req.headers['x-gitee-token'] as string;
    const timestamp = req.headers['x-gitee-timestamp'] as string;
    const signature = req.headers['x-gitee-signature'] as string;

    // Gitee uses project.path_with_namespace for pipeline hooks,
    // repository.path_with_namespace for push/PR hooks
    const repoFullName = req.body.project?.path_with_namespace
      || req.body.repository?.path_with_namespace
      || req.body.repository?.full_name;

    if (!repoFullName) {
      res.status(400).json({ error: 'Missing project/repository info' });
      return;
    }

    const repo = await Repository.findOne({ fullName: repoFullName, provider: 'gitee' });
    if (!repo) {
      res.status(404).json({ error: 'Repository not registered' });
      return;
    }

    // Verify via token OR signature-based auth
    if (signature && timestamp) {
      const rawPayload = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
      if (!verifyGiteeSignature(rawPayload, timestamp, signature, repo.webhookSecret)) {
        res.status(401).json({ error: 'Invalid signature' });
        return;
      }
    } else if (token && !verifyGiteeToken(token, repo.webhookSecret)) {
      res.status(401).json({ error: 'Invalid token' });
      return;
    }

    const buildInput = parseGiteeWebhook(req.body, repo._id.toString());
    if (!buildInput) {
      res.json({ message: 'Event ignored' });
      return;
    }

    const existing = await Build.findOne({
      repository: repo._id,
      externalId: buildInput.externalId,
    });

    if (existing) {
      await buildService.updateBuildStatus(existing._id.toString(), buildInput.status);
    } else {
      await buildService.createBuild(buildInput);
    }

    res.json({ message: 'Webhook processed' });
  } catch (err) {
    logger.error({ err }, 'Gitee webhook error');
    res.status(500).json({ error: 'Webhook processing failed' });
  }
});

webhookRoutes.post('/bitbucket', async (req: Request, res: Response) => {
  try {
    const event = req.headers['x-event-key'] as string;
    const signature = req.headers['x-hub-signature'] as string;
    const payload = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
    const parsed = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;

    const repoFullName = parsed.repository?.full_name;
    if (!repoFullName) {
      res.status(400).json({ error: 'Missing repository info' });
      return;
    }

    const repo = await Repository.findOne({ fullName: repoFullName, provider: 'bitbucket' });
    if (!repo) {
      res.status(404).json({ error: 'Repository not registered' });
      return;
    }

    if (signature && !verifyBitbucketSignature(payload, signature, repo.webhookSecret)) {
      res.status(401).json({ error: 'Invalid signature' });
      return;
    }

    const buildInput = parseBitbucketWebhook(event, parsed, repo._id.toString());
    if (!buildInput) {
      res.json({ message: 'Event ignored' });
      return;
    }

    const existing = await Build.findOne({
      repository: repo._id,
      externalId: buildInput.externalId,
    });

    if (existing) {
      await buildService.updateBuildStatus(existing._id.toString(), buildInput.status);
    } else {
      await buildService.createBuild(buildInput);
    }

    res.json({ message: 'Webhook processed' });
  } catch (err) {
    logger.error({ err }, 'Bitbucket webhook error');
    res.status(500).json({ error: 'Webhook processing failed' });
  }
});
