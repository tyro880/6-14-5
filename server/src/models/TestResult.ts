import mongoose, { Schema, Document } from 'mongoose';
import type { TestStatus } from '@ci-monitor/shared';

export interface ITestResult extends Document {
  build: mongoose.Types.ObjectId;
  repository: mongoose.Types.ObjectId;
  suite: string;
  name: string;
  status: TestStatus;
  duration: number;
  errorMessage: string | null;
  stackTrace: string | null;
  retryCount: number;
  commit: string;
  branch: string;
  environment: string;
  createdAt: Date;
}

const testResultSchema = new Schema<ITestResult>(
  {
    build: { type: Schema.Types.ObjectId, ref: 'Build', required: true },
    repository: { type: Schema.Types.ObjectId, ref: 'Repository', required: true },
    suite: { type: String, required: true },
    name: { type: String, required: true },
    status: { type: String, enum: ['passed', 'failed', 'skipped', 'errored'], required: true },
    duration: { type: Number, default: 0 },
    errorMessage: { type: String, default: null },
    stackTrace: { type: String, default: null },
    retryCount: { type: Number, default: 0 },
    commit: { type: String, required: true },
    branch: { type: String, required: true },
    environment: { type: String, default: 'default' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

testResultSchema.index({ build: 1 });
testResultSchema.index({ repository: 1, name: 1, createdAt: -1 });
testResultSchema.index({ repository: 1, name: 1, environment: 1, createdAt: -1 });
testResultSchema.index({ repository: 1, status: 1 });
testResultSchema.index({ name: 1, commit: 1 });

export const TestResult = mongoose.model<ITestResult>('TestResult', testResultSchema);
