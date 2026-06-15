import { eventBus, BuildStatusEvent } from '../events/EventBus';
import { Repository } from '../models/Repository';
import { reportBuildStatusToGitee } from '../webhooks/gitee';
import { reportBuildStatusToBitbucket } from '../webhooks/bitbucket';
import { config } from '../config';
import { logger } from '../utils/logger';

class StatusSyncService {
  constructor() {
    eventBus.on('build:status_changed', (data) => this.syncStatus(data));
  }

  private async syncStatus(event: BuildStatusEvent): Promise<void> {
    try {
      const repo = await Repository.findById(event.repoId).lean();
      if (!repo) return;

      const baseUrl = config.externalUrl || `http://localhost:${config.port}`;
      const targetUrl = `${baseUrl}/dev/builds/${event.buildId}`;
      const description = `Build ${event.status} on ${event.branch}`;

      switch (repo.provider) {
        case 'gitee':
          await this.syncToGitee(repo, event, targetUrl, description);
          break;
        case 'bitbucket':
          await this.syncToBitbucket(repo, event, targetUrl, description);
          break;
        // GitHub and GitLab handle status updates via their CI systems natively
      }
    } catch (err) {
      logger.error({ err, buildId: event.buildId }, 'Status sync failed');
    }
  }

  private async syncToGitee(repo: any, event: BuildStatusEvent, targetUrl: string, description: string): Promise<void> {
    if (!config.gitee?.accessToken) return;

    const statusMap: Record<string, 'pending' | 'running' | 'success' | 'failure' | 'error'> = {
      queued: 'pending',
      running: 'running',
      success: 'success',
      failure: 'failure',
      cancelled: 'error',
    };

    await reportBuildStatusToGitee(
      repo.fullName,
      event.commit.sha,
      statusMap[event.status] || 'pending',
      targetUrl,
      description,
      config.gitee.accessToken
    );
  }

  private async syncToBitbucket(repo: any, event: BuildStatusEvent, targetUrl: string, description: string): Promise<void> {
    if (!config.bitbucket?.appPassword || !config.bitbucket?.username) return;

    const statusMap: Record<string, 'INPROGRESS' | 'SUCCESSFUL' | 'FAILED' | 'STOPPED'> = {
      queued: 'INPROGRESS',
      running: 'INPROGRESS',
      success: 'SUCCESSFUL',
      failure: 'FAILED',
      cancelled: 'STOPPED',
    };

    await reportBuildStatusToBitbucket(
      repo.fullName,
      event.commit.sha,
      statusMap[event.status] || 'INPROGRESS',
      targetUrl,
      description,
      config.bitbucket.appPassword,
      config.bitbucket.username
    );
  }
}

export const statusSyncService = new StatusSyncService();
