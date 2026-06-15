import mongoose, { Schema, Document } from 'mongoose';
import type { AlertType, ResponsibilityType } from '@ci-monitor/shared';

export interface IAlertRoutingRule extends Document {
  repository: mongoose.Types.ObjectId | null;
  alertType: AlertType;
  responsibilityType: ResponsibilityType;
  channels: Array<'websocket' | 'email' | 'slack'>;
  escalationDelayMinutes: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const alertRoutingRuleSchema = new Schema<IAlertRoutingRule>(
  {
    repository: { type: Schema.Types.ObjectId, ref: 'Repository', default: null },
    alertType: {
      type: String,
      enum: ['build_failure', 'duration_threshold', 'flaky_test', 'system_health'],
      required: true,
    },
    responsibilityType: {
      type: String,
      enum: ['commit_author', 'repo_owner', 'on_call'],
      required: true,
    },
    channels: [{
      type: String,
      enum: ['websocket', 'email', 'slack'],
    }],
    escalationDelayMinutes: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

alertRoutingRuleSchema.index({ repository: 1, alertType: 1, isActive: 1 });

export const AlertRoutingRule = mongoose.model<IAlertRoutingRule>('AlertRoutingRule', alertRoutingRuleSchema);
