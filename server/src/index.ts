import http from 'http';
import { createApp } from './app';
import { connectDatabase } from './config/database';
import { initWebSocket } from './websocket';
import { config } from './config';
import { logger } from './utils/logger';
import { eventBus } from './events/EventBus';
import { flakyTestService } from './services/FlakyTestService';
import './services/AlertService';
import './services/ImpactAnalysisService';
import './services/StatusSyncService';

async function main() {
  await connectDatabase();

  const app = createApp();
  const server = http.createServer(app);

  initWebSocket(server);

  eventBus.on('build:completed', async (data) => {
    try {
      await flakyTestService.analyzeAfterBuild(data.buildId, data.repoId);
    } catch (err) {
      logger.error({ err, buildId: data.buildId }, 'Flaky analysis after build failed');
    }
  });

  server.listen(config.port, () => {
    logger.info(`Server running on port ${config.port}`);
  });
}

main().catch((err) => {
  logger.error(err, 'Failed to start server');
  process.exit(1);
});
