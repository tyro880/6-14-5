import { CreateBuildInput } from '../services/BuildService';

interface JenkinsPayload {
  name: string;
  url: string;
  build: {
    number: number;
    phase: string;
    status?: string;
    url: string;
    full_url: string;
    parameters?: Record<string, string>;
    scm?: {
      url: string;
      branch: string;
      commit: string;
    };
  };
}

export function parseJenkinsWebhook(payload: any, repositoryId: string): CreateBuildInput | null {
  const data = payload as JenkinsPayload;

  if (!data.build) return null;

  const phaseStatusMap: Record<string, CreateBuildInput['status']> = {
    QUEUED: 'queued',
    STARTED: 'running',
    COMPLETED: 'success',
    FINALIZED: 'success',
  };

  let status = phaseStatusMap[data.build.phase] || 'queued';

  if (data.build.status) {
    const statusOverride: Record<string, CreateBuildInput['status']> = {
      SUCCESS: 'success',
      FAILURE: 'failure',
      UNSTABLE: 'failure',
      ABORTED: 'cancelled',
    };
    status = statusOverride[data.build.status] || status;
  }

  return {
    repositoryId,
    externalId: `${data.name}-${data.build.number}`,
    provider: 'jenkins',
    status,
    branch: data.build.scm?.branch || 'main',
    commit: {
      sha: data.build.scm?.commit || '',
      message: '',
      author: '',
    },
    trigger: data.build.parameters ? 'manual' : 'push',
    stages: [
      { id: 'build', name: data.name, dependsOn: [] },
    ],
  };
}
