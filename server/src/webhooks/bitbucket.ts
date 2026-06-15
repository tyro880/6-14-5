import crypto from 'crypto';
import { CreateBuildInput } from '../services/BuildService';
import { logger } from '../utils/logger';

// --- Payload Interfaces ---

interface BitbucketPushPayload {
  push: {
    changes: Array<{
      new: {
        type: string;
        name: string;
        target: {
          hash: string;
          message: string;
          author: { raw: string; user?: { display_name: string } };
          date: string;
        };
      } | null;
      old: { name: string } | null;
    }>;
  };
  repository: {
    full_name: string;
    name: string;
  };
  actor: { display_name: string; nickname: string };
}

interface BitbucketPRPayload {
  pullrequest: {
    id: number;
    title: string;
    state: string;
    source: {
      branch: { name: string };
      commit: { hash: string };
      repository: { full_name: string };
    };
    destination: {
      branch: { name: string };
      repository: { full_name: string };
    };
    author: { display_name: string; nickname: string };
  };
  repository: {
    full_name: string;
  };
  actor: { display_name: string };
}

interface BitbucketPipelinePayload {
  commit_status: {
    name: string;
    description: string;
    state: string;
    key: string;
    url: string;
    type: string;
    created_on: string;
    updated_on: string;
    refname: string | null;
    commit: {
      hash: string;
      message: string;
      author: { raw: string };
    };
  };
  repository: {
    full_name: string;
    name: string;
  };
}

// --- Verification ---

export function verifyBitbucketSignature(payload: string, signature: string, secret: string): boolean {
  if (!signature || !secret) return false;
  try {
    // Bitbucket uses HMAC-SHA256 with the webhook secret
    const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
}

// --- Webhook Parsing ---

export function parseBitbucketWebhook(event: string, payload: any, repositoryId: string): CreateBuildInput | null {
  // Push events
  if (event === 'repo:push') {
    return parsePushEvent(payload as BitbucketPushPayload, repositoryId);
  }

  // Pull request events
  if (event === 'pullrequest:created' || event === 'pullrequest:updated') {
    return parsePullRequestEvent(payload as BitbucketPRPayload, repositoryId);
  }

  // Pipeline status events (commit status)
  if (event === 'repo:commit_status_created' || event === 'repo:commit_status_updated') {
    return parseCommitStatusEvent(payload as BitbucketPipelinePayload, repositoryId);
  }

  return null;
}

function parsePushEvent(data: BitbucketPushPayload, repositoryId: string): CreateBuildInput | null {
  if (!data.push?.changes || data.push.changes.length === 0) return null;

  // Get the first change with a new ref (not a delete)
  const change = data.push.changes.find((c) => c.new !== null);
  if (!change || !change.new) return null;

  // Skip tag pushes
  if (change.new.type === 'tag') return null;

  const branch = change.new.name;
  const target = change.new.target;
  const authorName = target.author?.user?.display_name
    || target.author?.raw?.replace(/<.*>/, '').trim()
    || data.actor?.display_name
    || '';

  return {
    repositoryId,
    externalId: `push-${target.hash.slice(0, 12)}`,
    provider: 'bitbucket',
    status: 'queued',
    branch,
    commit: {
      sha: target.hash,
      message: target.message || '',
      author: authorName,
    },
    trigger: 'push',
  };
}

function parsePullRequestEvent(data: BitbucketPRPayload, repositoryId: string): CreateBuildInput | null {
  const pr = data.pullrequest;
  if (!pr) return null;

  // Only handle open PRs
  if (pr.state !== 'OPEN') return null;

  const sha = pr.source?.commit?.hash;
  if (!sha) return null;

  return {
    repositoryId,
    externalId: `pr-${pr.id}-${sha.slice(0, 8)}`,
    provider: 'bitbucket',
    status: 'queued',
    branch: pr.source.branch.name,
    commit: {
      sha,
      message: `PR #${pr.id}: ${pr.title}`,
      author: pr.author?.display_name || data.actor?.display_name || '',
    },
    trigger: 'pull_request',
  };
}

function parseCommitStatusEvent(data: BitbucketPipelinePayload, repositoryId: string): CreateBuildInput | null {
  const cs = data.commit_status;
  if (!cs) return null;

  const statusMap: Record<string, CreateBuildInput['status']> = {
    INPROGRESS: 'running',
    SUCCESSFUL: 'success',
    FAILED: 'failure',
    STOPPED: 'cancelled',
  };

  const authorRaw = cs.commit?.author?.raw || '';
  const authorName = authorRaw.replace(/<.*>/, '').trim();

  return {
    repositoryId,
    externalId: cs.key || cs.name,
    provider: 'bitbucket',
    status: statusMap[cs.state] || 'queued',
    branch: cs.refname || 'main',
    commit: {
      sha: cs.commit?.hash || '',
      message: cs.commit?.message || '',
      author: authorName,
    },
    trigger: 'push',
  };
}

// --- Status Sync: report build status back to Bitbucket ---

export async function reportBuildStatusToBitbucket(
  repoFullName: string,
  sha: string,
  status: 'INPROGRESS' | 'SUCCESSFUL' | 'FAILED' | 'STOPPED',
  targetUrl: string,
  description: string,
  appPassword: string,
  username: string
): Promise<boolean> {
  try {
    const url = `https://api.bitbucket.org/2.0/repositories/${repoFullName}/commit/${sha}/statuses/build`;
    const auth = Buffer.from(`${username}:${appPassword}`).toString('base64');

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Basic ${auth}`,
      },
      body: JSON.stringify({
        state: status,
        key: 'ci-monitor',
        name: 'CI Monitor',
        url: targetUrl,
        description,
      }),
    });

    if (!response.ok) {
      logger.error({ status: response.status, repo: repoFullName }, 'Bitbucket status report failed');
      return false;
    }
    return true;
  } catch (err) {
    logger.error({ err, repo: repoFullName }, 'Bitbucket status report error');
    return false;
  }
}
