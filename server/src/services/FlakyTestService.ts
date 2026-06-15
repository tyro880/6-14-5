import { TestResult, ITestResult } from '../models/TestResult';
import { FlakyTest, IFlakyTest } from '../models/FlakyTest';
import { eventBus } from '../events/EventBus';
import { FLAKY_DETECTION } from '@ci-monitor/shared';
import { logger } from '../utils/logger';

export class FlakyTestService {
  async analyzeAfterBuild(buildId: string, repositoryId: string): Promise<void> {
    const testResults = await TestResult.find({ build: buildId }).lean();
    const testNames = [...new Set(testResults.map((t) => t.name))];

    for (const testName of testNames) {
      await this.analyzeTest(repositoryId, testName);
    }
  }

  async analyzeTest(repositoryId: string, testName: string): Promise<IFlakyTest | null> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - FLAKY_DETECTION.ANALYSIS_WINDOW_DAYS);

    const results = await TestResult.find({
      repository: repositoryId,
      name: testName,
      createdAt: { $gte: cutoffDate },
    })
      .sort({ createdAt: -1 })
      .limit(FLAKY_DETECTION.MAX_LOOKBACK_RUNS)
      .lean();

    if (results.length < FLAKY_DETECTION.MIN_RUNS) {
      return null;
    }

    // Stratify by environment to avoid cross-environment false positives
    const environments = [...new Set(results.map((r) => r.environment || 'default'))];
    const stratifiedResults = this.stratifiedAnalysis(results as any[], environments);

    // Only mark as flaky if at least one environment shows genuine flakiness
    // A test that consistently fails on one env and passes on another is NOT flaky
    const isCrossEnvironmentOnly = this.isCrossEnvironmentFailure(results as any[], environments);

    const totalRuns = results.length;
    const passedRuns = results.filter((r) => r.status === 'passed').length;
    const passRate = passedRuns / totalRuns;

    const sameCommitInconsistency = this.detectSameCommitInconsistency(results as any[]);
    const burstRatio = this.detectBurstFailures(results as any[]);
    const confidence = this.wilsonConfidenceInterval(passedRuns, totalRuns);

    const flakinessScore = this.calculateFlakinessScore(passRate, sameCommitInconsistency, burstRatio);

    const isStatisticallySignificant = confidence.lower < FLAKY_DETECTION.FLAKY_UPPER_BOUND &&
      confidence.upper > FLAKY_DETECTION.FLAKY_LOWER_BOUND &&
      (confidence.upper - confidence.lower) < 0.5;

    const isBurstPattern = burstRatio > FLAKY_DETECTION.MAX_BURST_RATIO;

    const isFlaky =
      flakinessScore >= FLAKY_DETECTION.SCORE_THRESHOLD &&
      passRate >= FLAKY_DETECTION.FLAKY_LOWER_BOUND &&
      passRate <= FLAKY_DETECTION.FLAKY_UPPER_BOUND &&
      isStatisticallySignificant &&
      !isBurstPattern &&
      !isCrossEnvironmentOnly &&
      stratifiedResults.hasFlakyEnvironment;

    const isResolved = this.checkResolution(results as any[]);

    const recentResults = results.slice(0, 20).map((r) => ({
      buildId: r.build,
      status: r.status === 'passed' ? 'passed' as const : 'failed' as const,
      date: r.createdAt,
    }));

    const existing = await FlakyTest.findOne({ repository: repositoryId, testName });

    if (isFlaky && !isResolved) {
      const flakyTest = await FlakyTest.findOneAndUpdate(
        { repository: repositoryId, testName },
        {
          $set: {
            suite: results[0].suite,
            flakinessScore,
            passRate,
            totalRuns,
            lastAnalyzedAt: new Date(),
            status: 'active',
            recentResults,
          },
          $setOnInsert: {
            firstDetectedAt: new Date(),
          },
        },
        { upsert: true, new: true }
      );

      if (!existing || existing.status === 'resolved') {
        eventBus.emit('flaky:detected', {
          testName,
          repository: repositoryId,
          flakinessScore,
          passRate,
        });
        logger.info({ testName, flakinessScore, passRate, environments: environments.length }, 'Flaky test detected');
      }

      return flakyTest;
    } else if (existing && (isResolved || isBurstPattern || isCrossEnvironmentOnly)) {
      if (isCrossEnvironmentOnly && existing.status === 'active') {
        logger.info({ testName, environments }, 'Reclassified as environment-specific failure');
      }
      existing.status = 'resolved';
      existing.flakinessScore = flakinessScore;
      existing.passRate = passRate;
      existing.totalRuns = totalRuns;
      existing.lastAnalyzedAt = new Date();
      existing.recentResults = recentResults;
      await existing.save();
      return existing;
    }

    return existing || null;
  }

  /**
   * Stratified analysis: compute per-environment pass rates and determine
   * if any single environment shows genuine within-environment flakiness.
   */
  private stratifiedAnalysis(results: any[], environments: string[]) {
    let hasFlakyEnvironment = false;

    for (const env of environments) {
      const envResults = results.filter((r) => (r.environment || 'default') === env);
      if (envResults.length < Math.max(5, FLAKY_DETECTION.MIN_RUNS / 2)) continue;

      const envPassed = envResults.filter((r) => r.status === 'passed').length;
      const envPassRate = envPassed / envResults.length;
      const envConfidence = this.wilsonConfidenceInterval(envPassed, envResults.length);

      // Within this environment, is the test genuinely flaky?
      const isEnvFlaky = envPassRate >= FLAKY_DETECTION.FLAKY_LOWER_BOUND &&
        envPassRate <= FLAKY_DETECTION.FLAKY_UPPER_BOUND &&
        envConfidence.lower < FLAKY_DETECTION.FLAKY_UPPER_BOUND &&
        envConfidence.upper > FLAKY_DETECTION.FLAKY_LOWER_BOUND;

      if (isEnvFlaky) {
        hasFlakyEnvironment = true;
        break;
      }
    }

    // If only one environment and it meets global criteria, consider it flaky
    if (environments.length === 1) {
      hasFlakyEnvironment = true;
    }

    return { hasFlakyEnvironment };
  }

  /**
   * Detect if failures are exclusively from a different environment than passes.
   * e.g., always passes on Node 18, always fails on Node 20 = NOT flaky.
   */
  private isCrossEnvironmentFailure(results: any[], environments: string[]): boolean {
    if (environments.length <= 1) return false;

    const envPassRates = new Map<string, number>();
    for (const env of environments) {
      const envResults = results.filter((r) => (r.environment || 'default') === env);
      if (envResults.length < 3) continue;
      const passRate = envResults.filter((r) => r.status === 'passed').length / envResults.length;
      envPassRates.set(env, passRate);
    }

    if (envPassRates.size < 2) return false;

    const rates = [...envPassRates.values()];
    const hasConsistentEnv = rates.some((r) => r >= 0.95);
    const hasFailingEnv = rates.some((r) => r <= 0.15);

    // If one env always passes and another always fails, it's environment-specific
    return hasConsistentEnv && hasFailingEnv;
  }

  private wilsonConfidenceInterval(successes: number, total: number): { lower: number; upper: number } {
    if (total === 0) return { lower: 0, upper: 0 };

    const z = 1.645;
    const p = successes / total;
    const n = total;
    const denominator = 1 + z * z / n;
    const centre = p + z * z / (2 * n);
    const margin = z * Math.sqrt((p * (1 - p) + z * z / (4 * n)) / n);

    return {
      lower: Math.max(0, (centre - margin) / denominator),
      upper: Math.min(1, (centre + margin) / denominator),
    };
  }

  private detectBurstFailures(results: any[]): number {
    if (results.length === 0) return 0;

    const statuses = results.map((r) => r.status === 'passed');
    let burstFailures = 0;
    let streak = 0;

    for (let i = 0; i < statuses.length; i++) {
      if (!statuses[i]) {
        streak++;
      } else {
        if (streak >= 3) {
          burstFailures += streak;
        }
        streak = 0;
      }
    }
    if (streak >= 3) {
      burstFailures += streak;
    }

    const totalFailures = statuses.filter((s) => !s).length;
    return totalFailures > 0 ? burstFailures / totalFailures : 0;
  }

  private detectSameCommitInconsistency(results: any[]): number {
    const commitGroups = new Map<string, Set<string>>();

    for (const result of results) {
      // Group by commit AND environment to avoid cross-env false positives
      const key = `${result.commit}:${result.environment || 'default'}`;
      if (!commitGroups.has(key)) {
        commitGroups.set(key, new Set());
      }
      commitGroups.get(key)!.add(result.status);
    }

    let inconsistentCommits = 0;
    for (const statuses of commitGroups.values()) {
      if (statuses.has('passed') && (statuses.has('failed') || statuses.has('errored'))) {
        inconsistentCommits++;
      }
    }

    const totalCommits = commitGroups.size;
    return totalCommits > 0 ? inconsistentCommits / totalCommits : 0;
  }

  calculateFlakinessScore(passRate: number, sameCommitRatio: number, burstRatio: number = 0): number {
    const baseScore = 1 - Math.abs(passRate - 0.5) * 2;
    const sameCommitBoost = sameCommitRatio * 0.3;
    const burstPenalty = burstRatio * 0.4;
    return Math.min(1.0, Math.max(0, baseScore + sameCommitBoost - burstPenalty));
  }

  private checkResolution(results: any[]): boolean {
    if (results.length < FLAKY_DETECTION.RESOLUTION_RUN_COUNT) return false;

    const recent = results.slice(0, FLAKY_DETECTION.RESOLUTION_RUN_COUNT);
    const passRate = recent.filter((r) => r.status === 'passed').length / recent.length;

    return passRate >= FLAKY_DETECTION.RESOLUTION_PASS_RATE || passRate <= 0.05;
  }

  async getFlakyTests(repositoryId: string, status?: string) {
    const filter: any = { repository: repositoryId };
    if (status) filter.status = status;

    return FlakyTest.find(filter).sort({ flakinessScore: -1 }).lean();
  }

  async resolveManually(testId: string): Promise<IFlakyTest | null> {
    return FlakyTest.findByIdAndUpdate(testId, { status: 'resolved' }, { new: true });
  }
}

export const flakyTestService = new FlakyTestService();
