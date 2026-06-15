import mongoose, { Schema, Document } from 'mongoose';
import type { AlertDeliveryStatus } from '@ci-monitor/shared';
import { ALERT_ROUTING } from '@ci-monitor/shared';

export interface IAlertDelivery extends Document {
  alert: mongoose.Types.ObjectId;
  recipient: mongoose.Types.ObjectId;
  channel: 'websocket' | 'email' | 'slack';
  target: string;
  status: AlertDeliveryStatus;
  attempts: number;
  lastAttemptAt: Date | null;
  deliveredAt: Date | null;
  errorMessage: string | null;
  createdAt: Date;
}

const alertDeliverySchema = new Schema<IAlertDelivery>(
  {
    alert: { type: Schema.Types.ObjectId, ref: 'Alert', required: true },
    recipient: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    channel: { type: String, enum: ['websocket', 'email', 'slack'], required: true },
    target: { type: String, required: true },
    status: { type: String, enum: ['pending', 'sent', 'delivered', 'failed'], default: 'pending' },
    attempts: { type: Number, default: 0 },
    lastAttemptAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
    errorMessage: { type: String, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

alertDeliverySchema.index({ alert: 1, recipient: 1 });
alertDeliverySchema.index({ status: 1, createdAt: -1 });
alertDeliverySchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: ALERT_ROUTING.DELIVERY_TTL_DAYS * 24 * 60 * 60 }
);

export const AlertDelivery = mongoose.model<IAlertDelivery>('AlertDelivery', alertDeliverySchema);
