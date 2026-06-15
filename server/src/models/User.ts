import mongoose, { Schema, Document } from 'mongoose';
import type { UserRole } from '@ci-monitor/shared';

export interface IUser extends Document {
  username: string;
  email: string;
  role: UserRole;
  repositories: mongoose.Types.ObjectId[];
  preferences: {
    defaultView: 'developer' | 'operations';
    notifications: boolean;
  };
  createdAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    username: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: true },
    role: { type: String, enum: ['developer', 'operator', 'admin'], default: 'developer' },
    repositories: [{ type: Schema.Types.ObjectId, ref: 'Repository' }],
    preferences: {
      defaultView: { type: String, enum: ['developer', 'operations'], default: 'developer' },
      notifications: { type: Boolean, default: true },
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const User = mongoose.model<IUser>('User', userSchema);
