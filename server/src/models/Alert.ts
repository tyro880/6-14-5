import mongoose, { Schema, Document } from 'mongoose';
import type { AlertType } from '@ci-monitor/shared';

export interface IAlert extends Document {
  repository: mongoose.Types.ObjectId | null;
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
  lastTriggeredAt: Date | null;
  triggerCount: number;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const alertSchema = new Schema<IAlert>(
  {
    repository: { type: Schema.Types.ObjectId, ref: 'Repository', default: null },
    type: { type: String, enum: ['build_failure', 'duration_threshold', 'flaky_test', 'system_health'], required: true },
    condition: {
      metric: { type: String, required: true },
      operator: { type: String, enum: ['gt', 'lt', 'eq', 'consecutive_failures'], required: true },
      value: { type: Number, required: true },
    },
    channels: [
      {
        type: { type: String, enum: ['websocket', 'email', 'slack'], required: true },
        target: { type: String, required: true },
        _id: false,
      },
    ],
    isActive: { type: Boolean, default: true },
    lastTriggeredAt: { type: Date, default: null },
    triggerCount: { type: Number, default: 0 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

alertSchema.index({ repository: 1, type: 1, isActive: 1 });

export const Alert = mongoose.model<IAlert>('Alert', alertSchema);
