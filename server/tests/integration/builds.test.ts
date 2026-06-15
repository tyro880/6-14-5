import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import http from 'http';
import request from 'supertest';
import { createApp } from '../../src/app';
import { initWebSocket } from '../../src/websocket';
import { Repository } from '../../src/models/Repository';
import { Build } from '../../src/models/Build';
import { buildService } from '../../src/services/BuildService';

let mongod: MongoMemoryServer;
let server: http.Server;
let app: any;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  app = createApp();
  server = http.createServer(app);
  initWebSocket(server);
  await new Promise<void>((resolve) => server.listen(0, resolve));
});

afterAll(async () => {
  server.close();
  await mongoose.disconnect();
  await mongod.stop();
});

describe('Integration Tests - Webhook to Build Flow', () => {
  let repoId: string;

  beforeAll(async () => {
    const repo = await Repository.create({
      name: 'test-repo',
      fullName: 'org/test-repo',
      provider: 'github',
      providerUrl: 'https://github.com/org/test-repo',
      webhookSecret: 'test-secret',
      defaultBranch: 'main',
      isActive: true,
      owner: new mongoose.Types.ObjectId(),
    });
    repoId = repo._id.toString();
  });

  it('should create a build from a GitHub workflow_run webhook', async () => {
    const payload = {
      action: 'completed',
      workflow_run: {
        id: 12345,
        name: 'CI Pipeline',
        status: 'completed',
        conclusion: 'success',
        head_branch: 'main',
        head_sha: 'abc1234567890',
        head_commit: {
          message: 'feat: add new feature',
          author: { name: 'Test User' },
        },
        event: 'push',
      },
      repository: {
        full_name: 'org/test-repo',
      },
    };

    const res = await request(app)
      .post('/api/webhooks/github')
      .set('x-github-event', 'workflow_run')
      .send(payload);

    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Webhook processed');

    const build = await Build.findOne({ externalId: '12345' });
    expect(build).not.toBeNull();
    expect(build!.status).toBe('success');
    expect(build!.branch).toBe('main');
  });

  it('should list builds with pagination', async () => {
    const res = await request(app)
      .get('/api/builds')
      .query({ page: 1, limit: 10 });

    expect(res.status).toBe(200);
    expect(res.body.builds).toBeDefined();
    expect(res.body.total).toBeGreaterThan(0);
  });

  it('should return health check', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
});
