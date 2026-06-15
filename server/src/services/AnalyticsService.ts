import { Build } from '../models/Build';
import { Repository } from '../models/Repository';
import mongoose from 'mongoose';
import { BOTTLENECK_ANALYSIS } from '@ci-monitor/shared';

export class AnalyticsService {
  async getDurationTrends(repositoryId: string, branch?: string, days = 30) {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);

    const match: any = {
      repository: new mongoose.Types.ObjectId(repositoryId),
      status: { $in: ['success', 'failure'] },
      duration: { $ne: null },
      createdAt: { $gte: cutoff },
    };
    if (branch) match.branch = branch;

    const trends = await Build.aggregate([
      { $match: match },
      {
        $group: {
          _id: {
            date: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          },
          avgDuration: { $avg: '$duration' },
          maxDuration: { $max: '$duration' },
          minDuration: { $min: '$duration' },
          count: { $sum: 1 },
        },
      },
      { $sort: { '_id.date': 1 } },
    ]);

    return trends.map((t) => ({
      date: t._id.date,
      avgDuration: Math.round(t.avgDuration),
      maxDuration: t.maxDuration,
      minDuration: t.minDuration,
      count: t.count,
    }));
  }

  async getSuccessRate(repositoryId: string, days = 30) {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);

    const results = await Build.aggregate([
      {
        $match: {
          repository: new mongoose.Types.ObjectId(repositoryId),
          status: { $in: ['success', 'failure'] },
          createdAt: { $gte: cutoff },
        },
      },
      {
        $group: {
          _id: { date: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } } },
          total: { $sum: 1 },
          successes: { $sum: { $cond: [{ $eq: ['$status', 'success'] }, 1, 0] } },
        },
      },
      { $sort: { '_id.date': 1 } },
    ]);

    return results.map((r) => ({
      date: r._id.date,
      total: r.total,
      successes: r.successes,
      rate: r.total > 0 ? r.successes / r.total : 0,
    }));
  }

  async getOverview() {
    const now = new Date();
    const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const [totalBuilds, recentBuilds, failedRecent, runningNow] = await Promise.all([
      Build.countDocuments(),
      Build.countDocuments({ createdAt: { $gte: last24h } }),
      Build.countDocuments({ createdAt: { $gte: last24h }, status: 'failure' }),
      Build.countDocuments({ status: 'running' }),
    ]);

    return {
      totalBuilds,
      last24h: {
        total: recentBuilds,
        failed: failedRecent,
        successRate: recentBuilds > 0 ? (recentBuilds - failedRecent) / recentBuilds : 1,
      },
      runningNow,
    };
  }

  async getStageBottlenecks(repositoryId?: string, branch?: string, days = 30, percentile = 90) {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);

    const match: any = {
      status: { $in: ['success', 'failure'] },
      duration: { $ne: null, $gt: 0 },
      'stages.0': { $exists: true },
      createdAt: { $gte: cutoff },
    };
    if (repositoryId) match.repository = new mongoose.Types.ObjectId(repositoryId);
    if (branch) match.branch = branch;

    // Compute per-build stage proportions: stage.duration / build.duration
    // This isolates stages within their pipeline boundary context
    const results = await Build.aggregate([
      { $match: match },
      { $unwind: '$stages' },
      { $match: { 'stages.duration': { $ne: null, $gt: 0 } } },
      {
        $project: {
          repository: 1,
          buildDuration: '$duration',
          stageName: '$stages.name',
          stageDuration: '$stages.duration',
          // Proportion of total build time this stage consumed
          proportion: { $divide: ['$stages.duration', '$duration'] },
          createdAt: 1,
        },
      },
      {
        $group: {
          _id: { repository: '$repository', stageName: '$stageName' },
          durations: { $push: '$stageDuration' },
          proportions: { $push: '$proportion' },
          timestamps: { $push: '$createdAt' },
          avgDuration: { $avg: '$stageDuration' },
          avgProportion: { $avg: '$proportion' },
          maxDuration: { $max: '$stageDuration' },
          count: { $sum: 1 },
        },
      },
      { $match: { count: { $gte: BOTTLENECK_ANALYSIS.MIN_SAMPLES } } },
      // Sort by average proportion (which stage eats the most build time)
      { $sort: { avgProportion: -1 } },
      { $limit: 50 },
    ]);

    const repoIds = [...new Set(results.map((r) => r._id.repository.toString()))];
    const repos = await Repository.find({ _id: { $in: repoIds } }).select('name').lean();
    const repoMap = new Map(repos.map((r) => [r._id.toString(), r.name]));

    return results.map((r) => {
      const sorted = [...r.durations].sort((a: number, b: number) => a - b);
      const percentiles: Record<number, number> = {};

      for (const p of BOTTLENECK_ANALYSIS.PERCENTILES) {
        const idx = Math.min(Math.ceil((p / 100) * sorted.length) - 1, sorted.length - 1);
        percentiles[p] = sorted[idx];
      }

      // Trend: use chronologically-ordered durations, not value-sorted
      const chronological = this.sortByTimestamp(r.durations, r.timestamps);

      return {
        repositoryId: r._id.repository.toString(),
        repositoryName: repoMap.get(r._id.repository.toString()) || 'unknown',
        stageName: r._id.stageName,
        sampleCount: r.count,
        percentiles,
        avgDuration: Math.round(r.avgDuration),
        avgProportion: Math.round(r.avgProportion * 1000) / 10, // percentage with 1 decimal
        maxDuration: r.maxDuration,
        trend: this.computeTrend(chronological),
      };
    });
  }

  async getStageDurationDistribution(repositoryId: string, stageName: string, days = 30) {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);

    const results = await Build.aggregate([
      {
        $match: {
          repository: new mongoose.Types.ObjectId(repositoryId),
          createdAt: { $gte: cutoff },
          status: { $in: ['success', 'failure'] },
        },
      },
      { $unwind: '$stages' },
      { $match: { 'stages.name': stageName, 'stages.duration': { $ne: null, $gt: 0 } } },
      { $project: { duration: '$stages.duration', date: '$createdAt' } },
      { $sort: { date: 1 } },
    ]);

    if (results.length === 0) return { stageName, buckets: [], total: 0 };

    const durations = results.map((r) => r.duration);
    const min = Math.min(...durations);
    const max = Math.max(...durations);
    const bucketCount = 10;
    const bucketSize = Math.ceil((max - min) / bucketCount) || 1;

    const buckets = Array.from({ length: bucketCount }, (_, i) => ({
      min: min + i * bucketSize,
      max: min + (i + 1) * bucketSize,
      count: 0,
    }));

    for (const d of durations) {
      const idx = Math.min(Math.floor((d - min) / bucketSize), bucketCount - 1);
      buckets[idx].count++;
    }

    return { stageName, buckets, total: durations.length };
  }

  private computeTrend(chronologicalDurations: number[]): 'improving' | 'degrading' | 'stable' {
    if (chronologicalDurations.length < 4) return 'stable';

    // Split chronologically: first half = older, second half = recent
    const mid = Math.floor(chronologicalDurations.length / 2);
    const olderHalf = chronologicalDurations.slice(0, mid);
    const recentHalf = chronologicalDurations.slice(mid);

    const avgOlder = olderHalf.reduce((a, b) => a + b, 0) / olderHalf.length;
    const avgRecent = recentHalf.reduce((a, b) => a + b, 0) / recentHalf.length;

    if (avgOlder === 0) return 'stable';
    const changeRatio = (avgRecent - avgOlder) / avgOlder;

    if (changeRatio > BOTTLENECK_ANALYSIS.TREND_CHANGE_THRESHOLD) return 'degrading';
    if (changeRatio < -BOTTLENECK_ANALYSIS.TREND_CHANGE_THRESHOLD) return 'improving';
    return 'stable';
  }

  /**
   * Pairs durations with their timestamps and returns durations in chronological order.
   * This ensures trend analysis compares older runs vs newer runs correctly.
   */
  private sortByTimestamp(durations: number[], timestamps: Date[]): number[] {
    if (durations.length !== timestamps.length) return durations;

    const paired = durations.map((d, i) => ({ duration: d, time: new Date(timestamps[i]).getTime() }));
    paired.sort((a, b) => a.time - b.time);
    return paired.map((p) => p.duration);
  }
}

export const analyticsService = new AnalyticsService();
