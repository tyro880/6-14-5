import mongoose, { Schema, Document } from 'mongoose';
import type { LogLevel } from '@ci-monitor/shared';

export interface ILogEntry extends Document {
  build: mongoose.Types.ObjectId;
  stage: string;
  job: string;
  lineNumber: number;
  timestamp: Date;
  level: LogLevel;
  content: string;
  createdAt: Date;
}

const logEntrySchema = new Schema<ILogEntry>(
  {
    build: { type: Schema.Types.ObjectId, ref: 'Build', required: true },
    stage: { type: String, required: true },
    job: { type: String, required: true },
    lineNumber: { type: Number, required: true },
    timestamp: { type: Date, default: Date.now },
    level: { type: String, enum: ['info', 'warn', 'error', 'debug'], default: 'info' },
    content: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

logEntrySchema.index({ build: 1, lineNumber: 1 });
logEntrySchema.index({ build: 1, stage: 1, job: 1, lineNumber: 1 });
logEntrySchema.index({ content: 'text' }, { weights: { content: 1 }, default_language: 'none' });
logEntrySchema.index({ build: 1, level: 1 });
logEntrySchema.index({ createdAt: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60 });

export const LogEntry = mongoose.model<ILogEntry>('LogEntry', logEntrySchema);
