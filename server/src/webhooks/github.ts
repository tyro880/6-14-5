import crypto from 'crypto';
import { CreateBuildInput } from '../services/BuildService';

interface GitHubWorkflowRunPayload {
  action: string;
  workflow_run: {
    id: number;
    name: string;
    status: string;
    conclusion: string | null;
    head_branch: string;
    head_sha: string;
    head_commit: {
      message: string;
      author: { name: string };
    };
    event: string;
    created_at: string;
    updated_at: string;
    run_started_at: string;
    jobs_url: string;
  };
  repository: {
    full_name: string;
  };
}

interface GitHubCheckSuitePayload {
  action: string;
  check_suite: {
    id: number;
    status: string;
    conclusion: string | null;
    head_branch: string;
    head_sha: string;
    before: string;
    after: string;
  };
  repository: {
    full_name: string;
  };
}

export function verifyGitHubSignature(payload: string, signature: string, secret: string): boolean {
  const expected = 'sha256=' + crypto.createHmac('sha256', secret).update(payload).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}

export function parseGitHubWebhook(
  event: string,
  payload: any,
  repositoryId: string
): CreateBuildInput | null {
  if (event === 'workflow_run') {
    return parseWorkflowRun(payload as GitHubWorkflowRunPayload, repositoryId);
  }
  if (event === 'check_suite') {
    return parseCheckSuite(payload as GitHubCheckSuitePayload, repositoryId);
  }
  return null;
}

function parseWorkflowRun(payload: GitHubWorkflowRunPayload, repositoryId: string): CreateBuildInput | null {
  const run = payload.workflow_run;

  const statusMap: Record<string, CreateBuildInput['status']> = {
    queued: 'queued',
    in_progress: 'running',
    completed: run.conclusion === 'success' ? 'success' : run.conclusion === 'cancelled' ? 'cancelled' : 'failure',
  };

  const status = statusMap[run.status] || 'queued';

  const triggerMap: Record<string, CreateBuildInput['trigger']> = {
    push: 'push',
    pull_request: 'pull_request',
    schedule: 'schedule',
    workflow_dispatch: 'manual',
  };

  return {
    repositoryId,
    externalId: run.id.toString(),
    provider: 'github',
    status,
    branch: run.head_branch,
    commit: {
      sha: run.head_sha,
      message: run.head_commit?.message || '',
      author: run.head_commit?.author?.name || '',
    },
    trigger: triggerMap[run.event] || 'push',
    stages: [
      { id: 'workflow', name: run.name, dependsOn: [] },
    ],
  };
}

function parseCheckSuite(payload: GitHubCheckSuitePayload, repositoryId: string): CreateBuildInput | null {
  const suite = payload.check_suite;

  const statusMap: Record<string, CreateBuildInput['status']> = {
    queued: 'queued',
    in_progress: 'running',
    completed: suite.conclusion === 'success' ? 'success' : suite.conclusion === 'neutral' ? 'success' : 'failure',
  };

  return {
    repositoryId,
    externalId: suite.id.toString(),
    provider: 'github',
    status: statusMap[suite.status] || 'queued',
    branch: suite.head_branch,
    commit: {
      sha: suite.head_sha,
      message: '',
      author: '',
    },
    trigger: 'push',
  };
}
