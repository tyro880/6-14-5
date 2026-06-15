import { RepositoryDependency } from '../models/RepositoryDependency';
import { Build } from '../models/Build';
import { eventBus, BuildStatusEvent } from '../events/EventBus';
import type { ImpactNode, CascadeImpact } from '@ci-monitor/shared';
import { logger } from '../utils/logger';

export class ImpactAnalysisService {
  constructor() {
    eventBus.on('build:completed', (data) => {
      if (data.status === 'failure') {
        this.analyzeCascade(data).catch((err) =>
          logger.error({ err }, 'Cascade analysis failed')
        );
      }
    });
  }

  async getDownstreamImpact(repositoryId: string): Promise<ImpactNode[]> {
    const visited = new Set<string>();
    const queue: Array<{ repoId: string; depth: number }> = [{ repoId: repositoryId, depth: 0 }];
    const impactNodes: ImpactNode[] = [];

    visited.add(repositoryId);

    while (queue.length > 0) {
      const { repoId, depth } = queue.shift()!;

      const deps = await RepositoryDependency.find({
        sourceRepository: repoId,
        isActive: true,
      }).populate('targetRepository', 'name fullName');

      for (const dep of deps) {
        const target = dep.targetRepository as any;
        const targetId = target._id.toString();

        if (visited.has(targetId)) continue;
        visited.add(targetId);

        const lastBuild = await Build.findOne({ repository: targetId })
          .sort({ createdAt: -1 })
          .select('status')
          .lean();

        const recentFailures = await Build.countDocuments({
          repository: targetId,
          status: 'failure',
          createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
        });

        impactNodes.push({
          repositoryId: targetId,
          repositoryName: target.name || target.fullName,
          depth: depth + 1,
          lastBuildStatus: lastBuild?.status || null,
          affectedBuilds: recentFailures,
        });

        queue.push({ repoId: targetId, depth: depth + 1 });
      }
    }

    return impactNodes;
  }

  async getUpstreamDependencies(repositoryId: string): Promise<ImpactNode[]> {
    const visited = new Set<string>();
    const queue: Array<{ repoId: string; depth: number }> = [{ repoId: repositoryId, depth: 0 }];
    const nodes: ImpactNode[] = [];

    visited.add(repositoryId);

    while (queue.length > 0) {
      const { repoId, depth } = queue.shift()!;

      const deps = await RepositoryDependency.find({
        targetRepository: repoId,
        isActive: true,
      }).populate('sourceRepository', 'name fullName');

      for (const dep of deps) {
        const source = dep.sourceRepository as any;
        const sourceId = source._id.toString();

        if (visited.has(sourceId)) continue;
        visited.add(sourceId);

        const lastBuild = await Build.findOne({ repository: sourceId })
          .sort({ createdAt: -1 })
          .select('status')
          .lean();

        nodes.push({
          repositoryId: sourceId,
          repositoryName: source.name || source.fullName,
          depth: depth + 1,
          lastBuildStatus: lastBuild?.status || null,
          affectedBuilds: 0,
        });

        queue.push({ repoId: sourceId, depth: depth + 1 });
      }
    }

    return nodes;
  }

  async analyzeCascade(event: BuildStatusEvent): Promise<CascadeImpact> {
    const impactNodes = await this.getDownstreamImpact(event.repoId);

    const cascade: CascadeImpact = {
      sourceRepository: event.repoId,
      sourceBranch: event.branch,
      sourceEvent: `Build failure on ${event.branch} (${event.commit.sha.slice(0, 7)})`,
      affectedNodes: impactNodes,
      totalImpactedRepos: impactNodes.length,
      timestamp: new Date().toISOString(),
    };

    if (impactNodes.length > 0) {
      eventBus.emit('impact:detected', cascade);
      logger.info(
        { source: event.repoId, impacted: impactNodes.length },
        'Cascade impact detected'
      );
    }

    return cascade;
  }

  async getDependencyGraph(): Promise<{ nodes: any[]; edges: any[] }> {
    const deps = await RepositoryDependency.find({ isActive: true })
      .populate('sourceRepository', 'name fullName provider')
      .populate('targetRepository', 'name fullName provider');

    const nodeMap = new Map<string, any>();
    const edges: any[] = [];

    for (const dep of deps) {
      const source = dep.sourceRepository as any;
      const target = dep.targetRepository as any;
      const sourceId = source._id.toString();
      const targetId = target._id.toString();

      if (!nodeMap.has(sourceId)) {
        nodeMap.set(sourceId, {
          id: sourceId,
          name: source.name,
          fullName: source.fullName,
          provider: source.provider,
        });
      }
      if (!nodeMap.has(targetId)) {
        nodeMap.set(targetId, {
          id: targetId,
          name: target.name,
          fullName: target.fullName,
          provider: target.provider,
        });
      }

      edges.push({
        source: sourceId,
        target: targetId,
        type: dep.dependencyType,
      });
    }

    return { nodes: [...nodeMap.values()], edges };
  }
}

export const impactAnalysisService = new ImpactAnalysisService();
