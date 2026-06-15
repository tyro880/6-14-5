import mongoose, { Schema, Document } from 'mongoose';

export interface IRepository extends Document {
  name: string;
  fullName: string;
  provider: 'github' | 'gitlab' | 'jenkins' | 'gitee' | 'bitbucket';
  providerUrl: string;
  webhookSecret: string;
  defaultBranch: string;
  isActive: boolean;
  owner: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const repositorySchema = new Schema<IRepository>(
  {
    name: { type: String, required: true },
    fullName: { type: String, required: true },
    provider: { type: String, enum: ['github', 'gitlab', 'jenkins', 'gitee', 'bitbucket'], required: true },
    providerUrl: { type: String, required: true },
    webhookSecret: { type: String, required: true },
    defaultBranch: { type: String, default: 'main' },
    isActive: { type: Boolean, default: true },
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

repositorySchema.index({ fullName: 1, provider: 1 }, { unique: true });
repositorySchema.index({ owner: 1 });

export const Repository = mongoose.model<IRepository>('Repository', repositorySchema);
