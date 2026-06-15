import { z } from 'zod';

export const repositoryCreateSchema = z.object({
  name: z.string().min(1).max(100),
  fullName: z.string().min(1).max(200),
  provider: z.enum(['github', 'gitlab', 'jenkins', 'gitee', 'bitbucket']),
  providerUrl: z.string().url(),
  defaultBranch: z.string().default('main'),
});

export const buildQuerySchema = z.object({
  repository: z.string().optional(),
  branch: z.string().optional(),
  status: z.enum(['queued', 'running', 'success', 'failure', 'cancelled']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const logSearchSchema = z.object({
  query: z.string().min(1).max(500),
  stage: z.string().optional(),
  job: z.string().optional(),
  level: z.enum(['info', 'warn', 'error', 'debug']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

export const alertCreateSchema = z.object({
  repository: z.string().nullable().default(null),
  type: z.enum(['build_failure', 'duration_threshold', 'flaky_test', 'system_health']),
  condition: z.object({
    metric: z.string(),
    operator: z.enum(['gt', 'lt', 'eq', 'consecutive_failures']),
    value: z.number(),
  }),
  channels: z.array(z.object({
    type: z.enum(['websocket', 'email', 'slack']),
    target: z.string(),
  })).min(1),
});

export const buildCompareSchema = z.object({
  buildA: z.string(),
  buildB: z.string(),
});

export const trendQuerySchema = z.object({
  repository: z.string(),
  branch: z.string().optional(),
  days: z.coerce.number().int().min(1).max(90).default(30),
});

export const logIngestSchema = z.object({
  lines: z.array(z.object({
    stage: z.string(),
    job: z.string(),
    lineNumber: z.number().int(),
    timestamp: z.string(),
    level: z.enum(['info', 'warn', 'error', 'debug']),
    content: z.string(),
  })).min(1),
});

export const testResultIngestSchema = z.object({
  results: z.array(z.object({
    repository: z.string(),
    suite: z.string(),
    name: z.string(),
    status: z.enum(['passed', 'failed', 'skipped', 'errored']),
    duration: z.number().optional(),
    errorMessage: z.string().optional(),
    stackTrace: z.string().optional(),
    retryCount: z.number().int().optional(),
    commit: z.string(),
    branch: z.string(),
  })).min(1),
});

export type RepositoryCreateInput = z.infer<typeof repositoryCreateSchema>;
export type BuildQueryInput = z.infer<typeof buildQuerySchema>;
export type LogSearchInput = z.infer<typeof logSearchSchema>;
export type AlertCreateInput = z.infer<typeof alertCreateSchema>;
export type BuildCompareInput = z.infer<typeof buildCompareSchema>;
export type TrendQueryInput = z.infer<typeof trendQuerySchema>;
export type LogIngestInput = z.infer<typeof logIngestSchema>;
export type TestResultIngestInput = z.infer<typeof testResultIngestSchema>;

export const dependencyCreateSchema = z.object({
  sourceRepository: z.string().min(1),
  targetRepository: z.string().min(1),
  dependencyType: z.enum(['build_triggers', 'artifact_depends', 'deploy_after']),
  isActive: z.boolean().default(true),
  metadata: z.record(z.any()).default({}),
});

export const bottleneckQuerySchema = z.object({
  repository: z.string().optional(),
  branch: z.string().optional(),
  days: z.coerce.number().int().min(1).max(90).default(30),
  percentile: z.coerce.number().min(50).max(99).default(90),
});

export const alertRoutingCreateSchema = z.object({
  repository: z.string().nullable().default(null),
  alertType: z.enum(['build_failure', 'duration_threshold', 'flaky_test', 'system_health']),
  responsibilityType: z.enum(['commit_author', 'repo_owner', 'on_call']),
  channels: z.array(z.enum(['websocket', 'email', 'slack'])).min(1),
  escalationDelayMinutes: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

export type DependencyCreateInput = z.infer<typeof dependencyCreateSchema>;
export type BottleneckQueryInput = z.infer<typeof bottleneckQuerySchema>;
export type AlertRoutingCreateInput = z.infer<typeof alertRoutingCreateSchema>;
