import { Build, IBuild } from '../models/Build';
import { Repository } from '../models/Repository';
import { eventBus } from '../events/EventBus';
import type { BuildStatus, Provider, StageStatus } from '@ci-monitor/shared';
import { logger } from '../utils/logger';

export interface CreateBuildInput {
  repositoryId: string;
  externalId: string;
  provider: Provider;
  status: BuildStatus;
  branch: string;
  commit: { sha: string; message: string; author: string };
  trigger: 'push' | 'pull_request' | 'schedule' | 'manual';
  stages?: Array<{
    id: string;
    name: string;
    dependsOn: string[];
  }>;
}

export class BuildService {
  async createBuild(input: CreateBuildInput): Promise<IBuild> {
    const MAX_RETRIES = 5;

    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      const lastBuild = await Build.findOne({ repository: input.repositoryId })
        .sort({ buildNumber: -1 })
        .select('buildNumber')
        .lean();

      const buildNumber = (lastBuild?.buildNumber || 0) + 1;

      const stages = (input.stages || []).map((s) => ({
        id: s.id,
        name: s.name,
        status: 'pending' as StageStatus,
        startedAt: null,
        finishedAt: null,
        duration: null,
        dependsOn: s.dependsOn,
        jobs: [],
      }));

      try {
        const build = await Build.create({
          repository: input.repositoryId,
          buildNumber,
          externalId: input.externalId,
          provider: input.provider,
          status: input.status,
          branch: input.branch,
          commit: input.commit,
          trigger: input.trigger,
          startedAt: input.status === 'running' ? new Date() : null,
          stages,
        });

        eventBus.emit('build:status_changed', {
          buildId: build._id.toString(),
          repoId: input.repositoryId,
          status: build.status,
          branch: build.branch,
          commit: build.commit,
        });

        logger.info({ buildId: build._id, status: build.status }, 'Build created');
        return build;
      } catch (err: any) {
        if (err.code === 11000 && attempt < MAX_RETRIES - 1) {
          continue;
        }
        throw err;
      }
    }

    throw new Error('Failed to create build after maximum retries');
  }

  async updateBuildStatus(buildId: string, status: BuildStatus): Promise<IBuild | null> {
    const update: any = { status };

    if (status === 'running') {
      update.startedAt = new Date();
    } else if (['success', 'failure', 'cancelled'].includes(status)) {
      update.finishedAt = new Date();
    }

    const build = await Build.findByIdAndUpdate(buildId, update, { new: true });
    if (!build) return null;

    eventBus.emit('build:status_changed', {
      buildId: build._id.toString(),
      repoId: build.repository.toString(),
      status: build.status,
      branch: build.branch,
      commit: build.commit,
    });

    if (['success', 'failure', 'cancelled'].includes(status)) {
      eventBus.emit('build:completed', {
        buildId: build._id.toString(),
        repoId: build.repository.toString(),
        status: build.status,
        branch: build.branch,
        commit: build.commit,
      });
    }

    if (build.startedAt && build.finishedAt) {
      build.duration = build.finishedAt.getTime() - build.startedAt.getTime();
      await build.save();
    }

    return build;
  }

  async updateStageStatus(
    buildId: string,
    stageId: string,
    status: StageStatus
  ): Promise<IBuild | null> {
    const build = await Build.findById(buildId);
    if (!build) return null;

    const stage = build.stages.find((s) => s.id === stageId);
    if (!stage) return null;

    stage.status = status;
    if (status === 'running') stage.startedAt = new Date();
    if (['success', 'failure', 'skipped'].includes(status)) {
      stage.finishedAt = new Date();
      if (stage.startedAt) {
        stage.duration = stage.finishedAt.getTime() - stage.startedAt.getTime();
      }
    }

    await build.save();

    eventBus.emit('stage:status_changed', {
      buildId: build._id.toString(),
      stageId,
      status,
      startedAt: stage.startedAt,
      finishedAt: stage.finishedAt,
    });

    return build;
  }

  async getBuilds(filter: {
    repository?: string;
    branch?: string;
    status?: BuildStatus;
    page?: number;
    limit?: number;
  }) {
    const query: any = {};
    if (filter.repository) query.repository = filter.repository;
    if (filter.branch) query.branch = filter.branch;
    if (filter.status) query.status = filter.status;

    const page = filter.page || 1;
    const limit = filter.limit || 20;

    const [builds, total] = await Promise.all([
      Build.find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('repository', 'name fullName provider')
        .lean(),
      Build.countDocuments(query),
    ]);

    return { builds, total, page, limit, pages: Math.ceil(total / limit) };
  }

  async getBuildById(buildId: string) {
    return Build.findById(buildId)
      .populate('repository', 'name fullName provider')
      .lean();
  }

  async compareBuilds(buildAId: string, buildBId: string) {
    const [buildA, buildB] = await Promise.all([
      Build.findById(buildAId).populate('repository', 'name fullName provider').lean(),
      Build.findById(buildBId).populate('repository', 'name fullName provider').lean(),
    ]);

    if (!buildA || !buildB) return null;

    const sortedStagesA = this.sortStagesByTime(buildA.stages);
    const sortedStagesB = this.sortStagesByTime(buildB.stages);

    return {
      buildA: this.serializeBuild({ ...buildA, stages: sortedStagesA }),
      buildB: this.serializeBuild({ ...buildB, stages: sortedStagesB }),
      comparison: {
        durationDiff: (buildA.duration || 0) - (buildB.duration || 0),
        statusChanged: buildA.status !== buildB.status,
        stagesDiff: this.compareStages(sortedStagesA, sortedStagesB),
      },
    };
  }

  private sortStagesByTime(stages: any[]): any[] {
    return [...stages].sort((a, b) => {
      const timeA = a.startedAt ? new Date(a.startedAt).getTime() : Infinity;
      const timeB = b.startedAt ? new Date(b.startedAt).getTime() : Infinity;
      return timeA - timeB;
    });
  }

  private serializeBuild(build: any) {
    return {
      ...build,
      _id: build._id.toString(),
      repository: typeof build.repository === 'object' && build.repository._id
        ? { ...build.repository, _id: build.repository._id.toString() }
        : build.repository?.toString() || build.repository,
      startedAt: build.startedAt ? this.toISOString(build.startedAt) : null,
      finishedAt: build.finishedAt ? this.toISOString(build.finishedAt) : null,
      createdAt: this.toISOString(build.createdAt),
      updatedAt: this.toISOString(build.updatedAt),
      stages: (build.stages || []).map((s: any) => ({
        ...s,
        startedAt: s.startedAt ? this.toISOString(s.startedAt) : null,
        finishedAt: s.finishedAt ? this.toISOString(s.finishedAt) : null,
      })),
    };
  }

  private toISOString(value: any): string {
    if (!value) return '';
    if (value instanceof Date) return value.toISOString();
    if (typeof value === 'string') return value;
    if (typeof value.toISOString === 'function') return value.toISOString();
    return new Date(value).toISOString();
  }

  private compareStages(stagesA: any[], stagesB: any[]) {
    const map = new Map(stagesB.map((s) => [s.id, s]));
    return stagesA.map((stageA) => {
      const stageB = map.get(stageA.id);
      return {
        id: stageA.id,
        name: stageA.name,
        statusA: stageA.status,
        statusB: stageB?.status || 'missing',
        durationDiff: (stageA.duration || 0) - (stageB?.duration || 0),
        startedAtA: stageA.startedAt ? this.toISOString(stageA.startedAt) : null,
        startedAtB: stageB?.startedAt ? this.toISOString(stageB.startedAt) : null,
      };
    });
  }
}

export const buildService = new BuildService();
