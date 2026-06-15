import crypto from 'crypto';
import { CreateBuildInput } from '../services/BuildService';

interface GitLabPipelinePayload {
  object_kind: 'pipeline';
  object_attributes: {
    id: number;
    ref: string;
    status: string;
    created_at: string;
    finished_at: string | null;
    duration: number | null;
    stages: string[];
    source: string;
  };
  commit: {
    id: string;
    message: string;
    author_name: string;
  };
  builds: Array<{
    id: number;
    stage: string;
    name: string;
    status: string;
    started_at: string | null;
    finished_at: string | null;
    runner: { description: string } | null;
  }>;
  project: {
    path_with_namespace: string;
  };
  merge_request?: {
    iid: number;
    source_branch: string;
    target_branch: string;
    title: string;
  };
}

interface GitLabMergeRequestPayload {
  object_kind: 'merge_request';
  object_attributes: {
    iid: number;
    source_branch: string;
    target_branch: string;
    title: string;
    state: string;
    action: string;
    merge_status: string;
    last_commit: {
      id: string;
      message: string;
      author: { name: string };
    };
    source: {
      path_with_namespace: string;
    };
    target: {
      path_with_namespace: string;
    };
  };
  project: {
    path_with_namespace: string;
  };
  user: {
    name: string;
    username: string;
  };
}

interface GitLabPushPayload {
  object_kind: 'push';
  ref: string;
  checkout_sha: string;
  commits: Array<{
    id: string;
    message: string;
    author: { name: string };
  }>;
  project: {
    path_with_namespace: string;
  };
}

export function verifyGitLabToken(token: string, secret: string): boolean {
  if (!token || !secret) return false;
  if (token.length !== secret.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(token), Buffer.from(secret));
  } catch {
    return false;
  }
}

export function parseGitLabWebhook(payload: any, repositoryId: string): CreateBuildInput | null {
  switch (payload.object_kind) {
    case 'pipeline':
      return parsePipelineEvent(payload as GitLabPipelinePayload, repositoryId);
    case 'merge_request':
      return parseMergeRequestEvent(payload as GitLabMergeRequestPayload, repositoryId);
    case 'push':
      return parsePushEvent(payload as GitLabPushPayload, repositoryId);
    default:
      return null;
  }
}

function parsePipelineEvent(data: GitLabPipelinePayload, repositoryId: string): CreateBuildInput | null {
  const attrs = data.object_attributes;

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
    merge_request_event: 'pull_request',
    schedule: 'schedule',
    web: 'manual',
    api: 'manual',
  };

  // When pipeline is triggered by MR, extract source_branch from merge_request context
  let branch = attrs.ref;
  let trigger = triggerMap[attrs.source] || 'push';

  if (data.merge_request) {
    branch = data.merge_request.source_branch;
    trigger = 'pull_request';
  }

  const uniqueStages = [...new Set(attrs.stages)];
  const stages = uniqueStages.map((stageName, idx) => ({
    id: `stage-${idx}`,
    name: stageName,
    dependsOn: idx > 0 ? [`stage-${idx - 1}`] : [],
  }));

  return {
    repositoryId,
    externalId: attrs.id.toString(),
    provider: 'gitlab',
    status: statusMap[attrs.status] || 'queued',
    branch,
    commit: {
      sha: data.commit?.id || '',
      message: data.commit?.message || '',
      author: data.commit?.author_name || '',
    },
    trigger,
    stages,
  };
}

function parseMergeRequestEvent(data: GitLabMergeRequestPayload, repositoryId: string): CreateBuildInput | null {
  const attrs = data.object_attributes;

  // Only create builds for MR actions that should trigger a pipeline
  const triggerActions = ['open', 'reopen', 'update'];
  if (!triggerActions.includes(attrs.action)) return null;

  // Skip MRs in merged/closed state
  if (attrs.state === 'merged' || attrs.state === 'closed') return null;

  const lastCommit = attrs.last_commit;
  if (!lastCommit?.id) return null;

  return {
    repositoryId,
    externalId: `mr-${attrs.iid}-${lastCommit.id.slice(0, 8)}`,
    provider: 'gitlab',
    status: 'queued',
    branch: attrs.source_branch,
    commit: {
      sha: lastCommit.id,
      message: lastCommit.message || `MR !${attrs.iid}: ${attrs.title}`,
      author: lastCommit.author?.name || data.user?.name || '',
    },
    trigger: 'pull_request',
  };
}

function parsePushEvent(data: GitLabPushPayload, repositoryId: string): CreateBuildInput | null {
  if (!data.commits || data.commits.length === 0) return null;

  // Extract branch name from refs/heads/xxx
  const branch = data.ref.replace('refs/heads/', '');
  const headCommit = data.commits[data.commits.length - 1];

  return {
    repositoryId,
    externalId: `push-${data.checkout_sha?.slice(0, 12) || headCommit.id.slice(0, 12)}`,
    provider: 'gitlab',
    status: 'queued',
    branch,
    commit: {
      sha: data.checkout_sha || headCommit.id,
      message: headCommit.message || '',
      author: headCommit.author?.name || '',
    },
    trigger: 'push',
  };
}
