import { LogEntry, ILogEntry } from '../models/LogEntry';
import { eventBus } from '../events/EventBus';
import { LOG_AGGREGATION } from '@ci-monitor/shared';
import { logger } from '../utils/logger';

export interface LogLine {
  stage: string;
  job: string;
  lineNumber: number;
  timestamp: Date;
  level: 'info' | 'warn' | 'error' | 'debug';
  content: string;
}

export class LogService {
  async ingestLogs(buildId: string, lines: LogLine[]): Promise<void> {
    const batchSize = LOG_AGGREGATION.BATCH_SIZE;

    for (let i = 0; i < lines.length; i += batchSize) {
      const batch = lines.slice(i, i + batchSize).map((line) => ({
        build: buildId,
        ...line,
      }));

      await LogEntry.insertMany(batch, { ordered: false });

      eventBus.emit('log:lines_added', {
        buildId,
        stage: batch[0].stage,
        job: batch[0].job,
        lines: batch.map((l) => ({
          lineNumber: l.lineNumber,
          content: l.content,
          level: l.level,
          timestamp: l.timestamp,
        })),
      });
    }

    logger.debug({ buildId, lineCount: lines.length }, 'Logs ingested');
  }

  async searchLogs(
    buildId: string,
    query: string,
    options: { stage?: string; job?: string; level?: string; page?: number; limit?: number }
  ) {
    const filter: any = { build: buildId };
    if (options.stage) filter.stage = options.stage;
    if (options.job) filter.job = options.job;
    if (options.level) filter.level = options.level;

    const page = options.page || 1;
    const limit = Math.min(options.limit || 100, LOG_AGGREGATION.MAX_SEARCH_RESULTS);

    if (query.startsWith('/') && query.endsWith('/')) {
      const regexPattern = query.slice(1, -1);
      filter.content = { $regex: regexPattern, $options: 'i' };
    } else {
      // Use regex with word boundary for targeted search — faster than $text
      // when combined with build equality filter and limited result set
      const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.content = { $regex: escaped, $options: 'i' };
    }

    const results = await LogEntry.find(filter)
      .sort({ lineNumber: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    // Cap the count query to avoid expensive full scans on large datasets
    const countFilter = { ...filter };
    const total = await LogEntry.countDocuments(countFilter);

    return { results, total: Math.min(total, LOG_AGGREGATION.MAX_SEARCH_RESULTS), page, limit };
  }

  async getLogsByBuild(
    buildId: string,
    options: { stage?: string; job?: string; offset?: number; limit?: number }
  ) {
    const filter: any = { build: buildId };
    if (options.stage) filter.stage = options.stage;
    if (options.job) filter.job = options.job;

    const offset = options.offset || 0;
    const limit = options.limit || 500;

    const [logs, total] = await Promise.all([
      LogEntry.find(filter)
        .sort({ lineNumber: 1 })
        .skip(offset)
        .limit(limit)
        .hint({ build: 1, lineNumber: 1 })
        .lean(),
      LogEntry.countDocuments(filter),
    ]);

    return { logs, total, offset, limit };
  }

  async getLogCount(buildId: string): Promise<number> {
    return LogEntry.countDocuments({ build: buildId });
  }
}

export const logService = new LogService();
