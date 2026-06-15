export type Provider = 'github' | 'gitlab' | 'jenkins' | 'gitee' | 'bitbucket';

export type BuildStatus = 'queued' | 'running' | 'success' | 'failure' | 'cancelled';

export type BuildTrigger = 'push' | 'pull_request' | 'schedule' | 'manual';

export type StageStatus = 'pending' | 'running' | 'success' | 'failure' | 'skipped';

export type TestStatus = 'passed' | 'failed' | 'skipped' | 'errored';

export type LogLevel = 'info' | 'warn' | 'error' | 'debug';

export type AlertType = 'build_failure' | 'duration_threshold' | 'flaky_test' | 'system_health';

export type DependencyType = 'build_triggers' | 'artifact_depends' | 'deploy_after';

export type ResponsibilityType = 'commit_author' | 'repo_owner' | 'on_call';

export type AlertDeliveryStatus = 'pending' | 'sent' | 'delivered' | 'failed';

export type UserRole = 'developer' | 'operator' | 'admin';

export type FlakyTestStatus = 'active' | 'resolved';

export interface Commit {
  sha: string;
  message: string;
  author: string;
}

export interface PipelineJob {
  id: string;
  name: string;
  status: StageStatus;
  startedAt: string | null;
  finishedAt: string | null;
  runner: string | null;
}

export interface PipelineStage {
  id: string;
  name: string;
  status: StageStatus;
  startedAt: string | null;
  finishedAt: string | null;
  duration: number | null;
  dependsOn: string[];
  jobs: PipelineJob[];
}

export interface Build {
  _id: string;
  repository: string;
  buildNumber: number;
  externalId: string;
  provider: Provider;
  status: BuildStatus;
  branch: string;
  commit: Commit;
  trigger: BuildTrigger;
  startedAt: string | null;
  finishedAt: string | null;
  duration: number | null;
  stages: PipelineStage[];
  createdAt: string;
  updatedAt: string;
}

export interface Repository {
  _id: string;
  name: string;
  fullName: string;
  provider: Provider;
  providerUrl: string;
  webhookSecret: string;
  defaultBranch: string;
  isActive: boolean;
  owner: string;
  createdAt: string;
  updatedAt: string;
}

export interface TestResult {
  _id: string;
  build: string;
  repository: string;
  suite: string;
  name: string;
  status: TestStatus;
  duration: number;
  errorMessage: string | null;
  stackTrace: string | null;
  retryCount: number;
  commit: string;
  branch: string;
  createdAt: string;
}

export interface FlakyTest {
  _id: string;
  repository: string;
  testName: string;
  suite: string;
  flakinessScore: number;
  passRate: number;
  totalRuns: number;
  lastAnalyzedAt: string;
  firstDetectedAt: string;
  status: FlakyTestStatus;
  recentResults: Array<{
    buildId: string;
    status: 'passed' | 'failed';
    date: string;
  }>;
  updatedAt: string;
}

export interface LogEntry {
  _id: string;
  build: string;
  stage: string;
  job: string;
  lineNumber: number;
  timestamp: string;
  level: LogLevel;
  content: string;
  createdAt: string;
}

export interface Alert {
  _id: string;
  repository: string | null;
  type: AlertType;
  condition: {
    metric: string;
    operator: 'gt' | 'lt' | 'eq' | 'consecutive_failures';
    value: number;
  };
  channels: Array<{
    type: 'websocket' | 'email' | 'slack';
    target: string;
  }>;
  isActive: boolean;
  lastTriggeredAt: string | null;
  triggerCount: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface User {
  _id: string;
  username: string;
  email: string;
  role: UserRole;
  repositories: string[];
  preferences: {
    defaultView: 'developer' | 'operations';
    notifications: boolean;
  };
  createdAt: string;
}

// WebSocket event types
export interface WsBuildStatus {
  type: 'build:status';
  payload: {
    buildId: string;
    repoId: string;
    status: BuildStatus;
    branch: string;
    commit: Commit;
    updatedAt: string;
  };
}

export interface WsStageStatus {
  type: 'stage:status';
  payload: {
    buildId: string;
    stageId: string;
    status: StageStatus;
    startedAt: string | null;
    finishedAt: string | null;
  };
}

export interface WsLogLines {
  type: 'log:lines';
  payload: {
    buildId: string;
    stage: string;
    job: string;
    lines: Array<{
      lineNumber: number;
      content: string;
      level: LogLevel;
      timestamp: string;
    }>;
  };
}

export interface WsAlertFired {
  type: 'alert:fired';
  payload: {
    alertId: string;
    type: AlertType;
    message: string;
    repository: string | null;
    severity: 'info' | 'warning' | 'critical';
    timestamp: string;
  };
}

export interface WsFlakyDetected {
  type: 'flaky:detected';
  payload: {
    testName: string;
    repository: string;
    flakinessScore: number;
    passRate: number;
  };
}


export interface WsSubscribe {
  type: 'subscribe';
  payload: { channels: string[] };
}

export interface WsUnsubscribe {
  type: 'unsubscribe';
  payload: { channels: string[] };
}

export interface WsLogFollow {
  type: 'log:follow';
  payload: { buildId: string; stage?: string; job?: string };
}

export interface WsLogUnfollow {
  type: 'log:unfollow';
  payload: { buildId: string };
}

export type WsClientMessage = WsSubscribe | WsUnsubscribe | WsLogFollow | WsLogUnfollow;

// --- Repository Dependency ---

export interface RepositoryDependency {
  _id: string;
  sourceRepository: string;
  targetRepository: string;
  dependencyType: DependencyType;
  isActive: boolean;
  metadata: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

// --- Bottleneck Analysis ---

export interface StageBottleneck {
  stageName: string;
  repositoryId: string;
  repositoryName: string;
  sampleCount: number;
  percentiles: Record<number, number>;
  avgDuration: number;
  avgProportion: number;
  maxDuration: number;
  trend: 'improving' | 'degrading' | 'stable';
}

export interface StageDurationDistribution {
  stageName: string;
  buckets: Array<{ min: number; max: number; count: number }>;
  total: number;
}

// --- Impact Analysis ---

export interface ImpactNode {
  repositoryId: string;
  repositoryName: string;
  depth: number;
  lastBuildStatus: BuildStatus | null;
  affectedBuilds: number;
}

export interface CascadeImpact {
  sourceRepository: string;
  sourceBranch: string;
  sourceEvent: string;
  affectedNodes: ImpactNode[];
  totalImpactedRepos: number;
  timestamp: string;
}

// --- Alert Routing ---

export interface AlertRoutingRule {
  _id: string;
  repository: string | null;
  alertType: AlertType;
  responsibilityType: ResponsibilityType;
  channels: Array<'websocket' | 'email' | 'slack'>;
  escalationDelayMinutes: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AlertDelivery {
  _id: string;
  alert: string;
  recipient: string;
  channel: 'websocket' | 'email' | 'slack';
  target: string;
  status: AlertDeliveryStatus;
  attempts: number;
  lastAttemptAt: string | null;
  deliveredAt: string | null;
  errorMessage: string | null;
  createdAt: string;
}

// --- WebSocket: Impact Events ---

export interface WsImpactDetected {
  type: 'impact:detected';
  payload: CascadeImpact;
}

export type WsServerMessage = WsBuildStatus | WsStageStatus | WsLogLines | WsAlertFired | WsFlakyDetected | WsImpactDetected;
