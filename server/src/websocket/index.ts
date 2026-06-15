import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import { eventBus } from '../events/EventBus';
import { logger } from '../utils/logger';
import { setSocketIOInstance } from '../services/dispatchers';
import jwt from 'jsonwebtoken';
import { config } from '../config';

let io: Server;

const broadcastQueue = new Map<string, Array<{ event: string; payload: any }>>();
let flushScheduled = false;

function enqueueBroadcast(room: string, event: string, payload: any) {
  if (!broadcastQueue.has(room)) {
    broadcastQueue.set(room, []);
  }
  broadcastQueue.get(room)!.push({ event, payload });

  if (!flushScheduled) {
    flushScheduled = true;
    queueMicrotask(flushBroadcastQueue);
  }
}

function flushBroadcastQueue() {
  flushScheduled = false;
  for (const [room, messages] of broadcastQueue) {
    for (const { event, payload } of messages) {
      io.to(room).emit(event, payload);
    }
  }
  broadcastQueue.clear();
}

export function initWebSocket(httpServer: HttpServer): Server {
  io = new Server(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
    pingInterval: 10000,
    pingTimeout: 3000,
    connectTimeout: 5000,
    perMessageDeflate: false,
    maxHttpBufferSize: 1e6,
  });

  io.on('connection', (socket: Socket) => {
    logger.info({ socketId: socket.id }, 'Client connected');

    // Auto-join user's personal room for targeted alerts
    const token = socket.handshake.auth?.token || socket.handshake.query?.token;
    if (token) {
      try {
        const decoded = jwt.verify(token as string, config.jwtSecret) as any;
        if (decoded?.userId) {
          socket.join(`user:${decoded.userId}`);
          logger.debug({ socketId: socket.id, userId: decoded.userId }, 'Joined user room');
        }
      } catch {
        // Token invalid, skip personal room - still allow general subscriptions
      }
    }

    socket.on('subscribe', (payload: { channels: string[] }) => {
      for (const channel of payload.channels) {
        socket.join(channel);
        logger.debug({ socketId: socket.id, channel }, 'Client subscribed');
      }
    });

    socket.on('unsubscribe', (payload: { channels: string[] }) => {
      for (const channel of payload.channels) {
        socket.leave(channel);
      }
    });

    socket.on('log:follow', (payload: { buildId: string; stage?: string; job?: string }) => {
      socket.join(`logs:${payload.buildId}`);
    });

    socket.on('log:unfollow', (payload: { buildId: string }) => {
      socket.leave(`logs:${payload.buildId}`);
    });

    socket.on('disconnect', () => {
      logger.debug({ socketId: socket.id }, 'Client disconnected');
    });
  });

  setupEventBroadcasting();
  setSocketIOInstance(io);
  return io;
}

function setupEventBroadcasting(): void {
  eventBus.on('build:status_changed', (data) => {
    const payload = {
      buildId: data.buildId,
      repoId: data.repoId,
      status: data.status,
      branch: data.branch,
      commit: data.commit,
      updatedAt: new Date().toISOString(),
    };
    enqueueBroadcast(`repo:${data.repoId}`, 'build:status', payload);
    enqueueBroadcast(`build:${data.buildId}`, 'build:status', payload);
  });

  eventBus.on('stage:status_changed', (data) => {
    const payload = {
      buildId: data.buildId,
      stageId: data.stageId,
      status: data.status,
      startedAt: data.startedAt?.toISOString() || null,
      finishedAt: data.finishedAt?.toISOString() || null,
    };
    enqueueBroadcast(`build:${data.buildId}`, 'stage:status', payload);
  });

  eventBus.on('log:lines_added', (data) => {
    io.to(`logs:${data.buildId}`).volatile.emit('log:lines', {
      buildId: data.buildId,
      stage: data.stage,
      job: data.job,
      lines: data.lines.map((l) => ({
        ...l,
        timestamp: l.timestamp instanceof Date ? l.timestamp.toISOString() : l.timestamp,
      })),
    });
  });

  eventBus.on('alert:fired', (data) => {
    enqueueBroadcast('alerts', 'alert:fired', {
      ...data,
      timestamp: new Date().toISOString(),
    });
  });

  eventBus.on('flaky:detected', (data) => {
    enqueueBroadcast(`repo:${data.repository}`, 'flaky:detected', data);
  });

  eventBus.on('impact:detected', (data) => {
    enqueueBroadcast('impacts', 'impact:detected', data);
    for (const node of data.affectedNodes) {
      enqueueBroadcast(`repo:${node.repositoryId}`, 'impact:detected', data);
    }
  });
}

export function getIO(): Server {
  return io;
}
