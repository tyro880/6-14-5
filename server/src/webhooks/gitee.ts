import crypto from 'crypto';
import { CreateBuildInput } from '../services/BuildService';
import { config } from '../config';
import { logger } from '../utils/logger';

// --- Payload Interfaces ---

interface GiteePushPayload {
  hook_name: 'push_hooks';
  ref: string;
  before: string;
  after: string;
  commits: Array<{
    id: string;
    message: string;
    author: { name: string; email: string };
  }>;
  project: {
    path_with_namespace: string;
  };
  sender: { login: string; name: string };
}

interface GiteeMergeRequestPayload {
  hook_name: 'merge_request_hooks';
  action: string;
  pull_request: {
    number: number;
    state: string;
    title: string;
    head: {
      ref: string;
      sha: string;
      repo: { path_with_namespace: string };
      user: { login: string; name: string };
    };
    base: {
      ref: string;
      repo: { path_with_namespace: string };
    };
  };
  project: {
    path_with_namespace: string;
  };
  sender: { login: string; name: string };
}

interface GiteePipelinePayload {
  hook_name: 'pipeline_hooks';
  pipeline: {
    id: number;
    ref: string;
    status: string;
    created_at: string;
    finished_at: string | null;
    duration: number | null;
    source: string;
    stages: string[];
  };
  commit: {
    id: string;
    message: string;
    author: { name: string };
  };
  builds: Array<{
    id: number;
    stage: string;
    name: string;
    status: string;
    started_at: string | null;
    finished_at: string | null;
  }>;
  project: {
    path_with_namespace: string;
  };
}

// --- Verification ---

export function verifyGiteeSignature(payload: string, timestamp: string, signature: string, secret: string): boolean {
  if (!signature || !secret) return false;
  try {
    // Gitee signs: timestamp + "\n" + secret with HMAC-SHA256, base64-encoded
    const signStr = `${timestamp}\n${secret}`;
    const expected = crypto.createHmac('sha256', secret).update(signStr).digest('base64');
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
}

export function verifyGiteeToken(token: string, secret: string): boolean {
  if (!token || !secret) return false;
  if (token.length !== secret.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(token), Buffer.from(secret));
  } catch {
    return false;
  }
}

// --- Webhook Parsing ---

export function parseGiteeWebhook(payload: any, repositoryId: string): CreateBuildInput | null {
  const hookName = payload.hook_name;

  switch (hookName) {
    case 'push_hooks':
      return parsePushEvent(payload as GiteePushPayload, repositoryId);
    case 'merge_request_hooks':
      return parseMergeRequestEvent(payload as GiteeMergeRequestPayload, repositoryId);
    case 'pipeline_hooks':
      return parsePipelineEvent(payload as GiteePipelinePayload, repositoryId);
    default:
      // Fallback: check for pipeline or action field
      if (payload.pipeline) return parsePipelineEvent(payload, repositoryId);
      if (payload.pull_request) return parseMergeRequestEvent(payload, repositoryId);
      return null;
  }
}

function parsePushEvent(data: GiteePushPayload, repositoryId: string): CreateBuildInput | null {
  if (!data.commits || data.commits.length === 0) return null;
  // Skip tag pushes
  if (data.ref.startsWith('refs/tags/')) return null;

  const branch = data.ref.replace('refs/heads/', '');
  const headCommit = data.commits[data.commits.length - 1];

  return {
    repositoryId,
    externalId: `push-${data.after.slice(0, 12)}`,
    provider: 'gitee',
    status: 'queued',
    branch,
    commit: {
      sha: data.after || headCommit.id,
      message: headCommit.message || '',
      author: headCommit.author?.name || data.sender?.name || '',
    },
    trigger: 'push',
  };
}

function parseMergeRequestEvent(data: GiteeMergeRequestPayload, repositoryId: string): CreateBuildInput | null {
  const pr = data.pull_request;
  if (!pr) return null;

  // Only trigger on open/update actions
  const triggerActions = ['open', 'update', 'reopen'];
  if (!triggerActions.includes(data.action)) return null;

  // Skip closed/merged PRs
  if (pr.state === 'closed' || pr.state === 'merged') return null;

  if (!pr.head?.sha) return null;

  return {
    repositoryId,
    externalId: `pr-${pr.number}-${pr.head.sha.slice(0, 8)}`,
    provider: 'gitee',
    status: 'queued',
    branch: pr.head.ref,
    commit: {
      sha: pr.head.sha,
      message: `PR #${pr.number}: ${pr.title}`,
      author: pr.head.user?.name || data.sender?.name || '',
    },
    trigger: 'pull_request',
  };
}

function parsePipelineEvent(data: GiteePipelinePayload, repositoryId: string): CreateBuildInput | null {
  const pipeline = data.pipeline;
  if (!pipeline) return null;

  const statusMap: Record<string, CreateBuildInput['status']> = {
    created: 'queued',
    pending: 'queued',
    running: 'running',
    success: 'success',
    failed: 'failure',
    canceled: 'cancelled',
    skipped: 'cancelled',
  };

  const triggerMap: Record<string, CreateBuildInput['trigger']> = {
    push: 'push',
    merge_request: 'pull_request',
    schedule: 'schedule',
    web: 'manual',
    api: 'manual',
  };

  const uniqueStages = [...new Set(pipeline.stages || [])];
  const stages = uniqueStages.map((stageName, idx) => ({
    id: `stage-${idx}`,
    name: stageName,
    dependsOn: idx > 0 ? [`stage-${idx - 1}`] : [],
  }));

  return {
    repositoryId,
    externalId: pipeline.id.toString(),
    provider: 'gitee',
    status: statusMap[pipeline.status] || 'queued',
    branch: pipeline.ref,
    commit: {
      sha: data.commit?.id || '',
      message: data.commit?.message || '',
      author: data.commit?.author?.name || '',
    },
    trigger: triggerMap[pipeline.source] || 'push',
    stages,
  };
}

// --- Status Sync: report build status back to Gitee ---

export async function reportBuildStatusToGitee(
  repoFullName: string,
  sha: string,
  status: 'pending' | 'running' | 'success' | 'failure' | 'error',
  targetUrl: string,
  description: string,
  accessToken: string
): Promise<boolean> {
  const giteeStatusMap: Record<string, string> = {
    pending: 'pending',
    running: 'running',
    success: 'success',
    failure: 'failure',
    error: 'error',
  };

  try {
    const url = `https://gitee.com/api/v5/repos/${repoFullName}/statuses/${sha}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        access_token: accessToken,
        state: giteeStatusMap[status] || 'pending',
        target_url: targetUrl,
        description,
        context: 'ci-monitor',
      }),
    });

    if (!response.ok) {
      logger.error({ status: response.status, repo: repoFullName }, 'Gitee status report failed');
      return false;
    }
    return true;
  } catch (err) {
    logger.error({ err, repo: repoFullName }, 'Gitee status report error');
    return false;
  }
}
