import mongoose, { Schema, Document } from 'mongoose';
import type { BuildStatus, BuildTrigger, Provider, StageStatus } from '@ci-monitor/shared';

export interface IPipelineJob {
  id: string;
  name: string;
  status: StageStatus;
  startedAt: Date | null;
  finishedAt: Date | null;
  runner: string | null;
}

export interface IPipelineStage {
  id: string;
  name: string;
  status: StageStatus;
  startedAt: Date | null;
  finishedAt: Date | null;
  duration: number | null;
  dependsOn: string[];
  jobs: IPipelineJob[];
}

export interface IBuild extends Document {
  repository: mongoose.Types.ObjectId;
  buildNumber: number;
  externalId: string;
  provider: Provider;
  status: BuildStatus;
  branch: string;
  commit: {
    sha: string;
    message: string;
    author: string;
  };
  trigger: BuildTrigger;
  startedAt: Date | null;
  finishedAt: Date | null;
  duration: number | null;
  stages: IPipelineStage[];
  metadata: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

const pipelineJobSchema = new Schema<IPipelineJob>(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    status: { type: String, enum: ['pending', 'running', 'success', 'failure', 'skipped'], default: 'pending' },
    startedAt: { type: Date, default: null },
    finishedAt: { type: Date, default: null },
    runner: { type: String, default: null },
  },
  { _id: false }
);

const pipelineStageSchema = new Schema<IPipelineStage>(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    status: { type: String, enum: ['pending', 'running', 'success', 'failure', 'skipped'], default: 'pending' },
    startedAt: { type: Date, default: null },
    finishedAt: { type: Date, default: null },
    duration: { type: Number, default: null },
    dependsOn: [{ type: String }],
    jobs: [pipelineJobSchema],
  },
  { _id: false }
);

const buildSchema = new Schema<IBuild>(
  {
    repository: { type: Schema.Types.ObjectId, ref: 'Repository', required: true },
    buildNumber: { type: Number, required: true },
    externalId: { type: String, required: true },
    provider: { type: String, enum: ['github', 'gitlab', 'jenkins', 'gitee', 'bitbucket'], required: true },
    status: { type: String, enum: ['queued', 'running', 'success', 'failure', 'cancelled'], default: 'queued' },
    branch: { type: String, required: true },
    commit: {
      sha: { type: String, required: true },
      message: { type: String, default: '' },
      author: { type: String, default: '' },
    },
    trigger: { type: String, enum: ['push', 'pull_request', 'schedule', 'manual'], default: 'push' },
    startedAt: { type: Date, default: null },
    finishedAt: { type: Date, default: null },
    duration: { type: Number, default: null },
    stages: [pipelineStageSchema],
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

buildSchema.index({ repository: 1, buildNumber: -1 }, { unique: true });
buildSchema.index({ repository: 1, status: 1 });
buildSchema.index({ repository: 1, branch: 1, createdAt: -1 });
buildSchema.index({ 'commit.sha': 1 });
buildSchema.index({ status: 1, createdAt: -1 });
buildSchema.index({ startedAt: -1 });

export const Build = mongoose.model<IBuild>('Build', buildSchema);
