import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import http from 'http';
import { createApp } from '../../src/app';
import { initWebSocket } from '../../src/websocket';
import { LogEntry } from '../../src/models/LogEntry';
import { logService } from '../../src/services/LogService';

let mongod: MongoMemoryServer;
let server: http.Server;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  const app = createApp();
  server = http.createServer(app);
  initWebSocket(server);
  await new Promise<void>((resolve) => server.listen(0, resolve));
});

afterAll(async () => {
  server.close();
  await mongoose.disconnect();
  await mongod.stop();
});

describe('Log Ingestion Stress Test - 100,000 Lines', () => {
  const BUILD_ID = new mongoose.Types.ObjectId().toString();
  const TOTAL_LINES = 100000;

  it('should ingest 100,000 log lines within acceptable time', async () => {
    const lines = [];
    for (let i = 0; i < TOTAL_LINES; i++) {
      lines.push({
        stage: 'build',
        job: 'compile',
        lineNumber: i + 1,
        timestamp: new Date(),
        level: i % 100 === 0 ? 'error' as const : i % 20 === 0 ? 'warn' as const : 'info' as const,
        content: `[${new Date().toISOString()}] Line ${i + 1}: ${generateLogContent(i)}`,
      });
    }

    const startTime = Date.now();
    await logService.ingestLogs(BUILD_ID, lines);
    const elapsed = Date.now() - startTime;

    const count = await LogEntry.countDocuments({ build: BUILD_ID });
    expect(count).toBe(TOTAL_LINES);

    console.log(`\n=== LOG INGESTION STRESS TEST REPORT ===`);
    console.log(`Total lines ingested: ${TOTAL_LINES}`);
    console.log(`Time elapsed: ${elapsed}ms`);
    console.log(`Throughput: ${Math.round(TOTAL_LINES / (elapsed / 1000))} lines/sec`);
    console.log(`Result: ${elapsed < 60000 ? 'PASS' : 'FAIL'} (target: < 60s)`);
    console.log(`=========================================\n`);

    expect(elapsed).toBeLessThan(60000);
  }, 120000);

  it('should search 100,000 lines with text query in under 2 seconds', async () => {
    const startTime = Date.now();
    const result = await logService.searchLogs(BUILD_ID, 'ERROR_MARKER', {
      page: 1,
      limit: 100,
    });
    const elapsed = Date.now() - startTime;

    console.log(`\n=== LOG SEARCH STRESS TEST REPORT ===`);
    console.log(`Total lines in DB: ${TOTAL_LINES}`);
    console.log(`Search query: "ERROR_MARKER"`);
    console.log(`Results found: ${result.total}`);
    console.log(`Time elapsed: ${elapsed}ms`);
    console.log(`Result: ${elapsed < 2000 ? 'PASS' : 'FAIL'} (target: < 2000ms)`);
    console.log(`=====================================\n`);

    expect(elapsed).toBeLessThan(2000);
  }, 30000);

  it('should support paginated retrieval of 100,000 lines', async () => {
    const startTime = Date.now();
    const result = await logService.getLogsByBuild(BUILD_ID, { offset: 50000, limit: 500 });
    const elapsed = Date.now() - startTime;

    expect(result.logs.length).toBe(500);
    expect(result.total).toBe(TOTAL_LINES);

    console.log(`\n=== LOG PAGINATION TEST REPORT ===`);
    console.log(`Offset: 50000, Limit: 500`);
    console.log(`Retrieved: ${result.logs.length} lines`);
    console.log(`Time elapsed: ${elapsed}ms`);
    console.log(`Result: ${elapsed < 1000 ? 'PASS' : 'FAIL'} (target: < 1000ms)`);
    console.log(`==================================\n`);

    expect(elapsed).toBeLessThan(1000);
  });
});

function generateLogContent(index: number): string {
  if (index % 1000 === 0) return `ERROR_MARKER Critical failure at step ${index}`;
  if (index % 100 === 0) return `Warning: slow operation detected at ${index}ms`;
  if (index % 50 === 0) return `Compiling module ${Math.floor(index / 50)}...`;
  return `Processing task ${index}: operation completed successfully in ${Math.random() * 100 | 0}ms`;
}
