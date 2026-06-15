import { EventEmitter } from 'events';
import type { BuildStatus, StageStatus, CascadeImpact } from '@ci-monitor/shared';

export interface BuildStatusEvent {
  buildId: string;
  repoId: string;
  status: BuildStatus;
  branch: string;
  commit: { sha: string; message: string; author: string };
}

export interface StageStatusEvent {
  buildId: string;
  stageId: string;
  status: StageStatus;
  startedAt: Date | null;
  finishedAt: Date | null;
}

export interface LogLinesEvent {
  buildId: string;
  stage: string;
  job: string;
  lines: Array<{
    lineNumber: number;
    content: string;
    level: string;
    timestamp: Date;
  }>;
}

export interface AlertFiredEvent {
  alertId: string;
  type: string;
  message: string;
  repository: string | null;
  severity: 'info' | 'warning' | 'critical';
}

export interface FlakyDetectedEvent {
  testName: string;
  repository: string;
  flakinessScore: number;
  passRate: number;
}

export interface EventMap {
  'build:status_changed': BuildStatusEvent;
  'stage:status_changed': StageStatusEvent;
  'log:lines_added': LogLinesEvent;
  'alert:fired': AlertFiredEvent;
  'flaky:detected': FlakyDetectedEvent;
  'build:completed': BuildStatusEvent;
  'impact:detected': CascadeImpact;
}

class TypedEventBus {
  private emitter = new EventEmitter();

  constructor() {
    this.emitter.setMaxListeners(100);
  }

  emit<K extends keyof EventMap>(event: K, data: EventMap[K]): void {
    this.emitter.emit(event, data);
  }

  on<K extends keyof EventMap>(event: K, listener: (data: EventMap[K]) => void): void {
    this.emitter.on(event, listener);
  }

  off<K extends keyof EventMap>(event: K, listener: (data: EventMap[K]) => void): void {
    this.emitter.off(event, listener);
  }

  once<K extends keyof EventMap>(event: K, listener: (data: EventMap[K]) => void): void {
    this.emitter.once(event, listener);
  }
}

export const eventBus = new TypedEventBus();
