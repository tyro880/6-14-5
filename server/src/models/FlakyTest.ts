import mongoose, { Schema, Document } from 'mongoose';
import type { FlakyTestStatus } from '@ci-monitor/shared';

export interface IFlakyTest extends Document {
  repository: mongoose.Types.ObjectId;
  testName: string;
  suite: string;
  flakinessScore: number;
  passRate: number;
  totalRuns: number;
  lastAnalyzedAt: Date;
  firstDetectedAt: Date;
  status: FlakyTestStatus;
  recentResults: Array<{
    buildId: mongoose.Types.ObjectId;
    status: 'passed' | 'failed';
    date: Date;
  }>;
  updatedAt: Date;
}

const flakyTestSchema = new Schema<IFlakyTest>(
  {
    repository: { type: Schema.Types.ObjectId, ref: 'Repository', required: true },
    testName: { type: String, required: true },
    suite: { type: String, required: true },
    flakinessScore: { type: Number, default: 0 },
    passRate: { type: Number, default: 0 },
    totalRuns: { type: Number, default: 0 },
    lastAnalyzedAt: { type: Date, default: Date.now },
    firstDetectedAt: { type: Date, default: Date.now },
    status: { type: String, enum: ['active', 'resolved'], default: 'active' },
    recentResults: [
      {
        buildId: { type: Schema.Types.ObjectId, ref: 'Build' },
        status: { type: String, enum: ['passed', 'failed'] },
        date: { type: Date },
        _id: false,
      },
    ],
  },
  { timestamps: { updatedAt: true, createdAt: false } }
);

flakyTestSchema.index({ repository: 1, status: 1, flakinessScore: -1 });
flakyTestSchema.index({ repository: 1, testName: 1 }, { unique: true });

export const FlakyTest = mongoose.model<IFlakyTest>('FlakyTest', flakyTestSchema);
