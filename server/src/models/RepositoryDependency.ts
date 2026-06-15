import mongoose, { Schema, Document } from 'mongoose';
import type { DependencyType } from '@ci-monitor/shared';

export interface IRepositoryDependency extends Document {
  sourceRepository: mongoose.Types.ObjectId;
  targetRepository: mongoose.Types.ObjectId;
  dependencyType: DependencyType;
  isActive: boolean;
  metadata: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

const repositoryDependencySchema = new Schema<IRepositoryDependency>(
  {
    sourceRepository: { type: Schema.Types.ObjectId, ref: 'Repository', required: true },
    targetRepository: { type: Schema.Types.ObjectId, ref: 'Repository', required: true },
    dependencyType: {
      type: String,
      enum: ['build_triggers', 'artifact_depends', 'deploy_after'],
      required: true,
    },
    isActive: { type: Boolean, default: true },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

repositoryDependencySchema.index({ sourceRepository: 1, targetRepository: 1 }, { unique: true });
repositoryDependencySchema.index({ targetRepository: 1 });
repositoryDependencySchema.index({ sourceRepository: 1, isActive: 1 });

export const RepositoryDependency = mongoose.model<IRepositoryDependency>(
  'RepositoryDependency',
  repositoryDependencySchema
);
