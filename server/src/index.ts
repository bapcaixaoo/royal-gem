import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import compression from 'compression';
import { WebSocketServer, type WebSocket } from 'ws';
import type { ClientMessage, ServerMessage, TurnTimerSeconds } from '@royal-gem/shared';
import { RoomManager } from './RoomManager.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CLIENT_DIST = path.resolve(__dirname, '../../client/dist');
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const app = express();
const roomManager = new RoomManager();

// Compress JSON/HTML/JS/CSS only; skip pre-compressed binary assets
app.use(
  compression({
    filter: (req, res) => {
      if (/\.(webp|png|jpg|jpeg|mp3|ogg|wav|woff2)$/i.test(req.path)) {
        return false;
      }
      return compression.filter(req, res);
    },
  })
);

app.use(express.json({ limit: '64kb' }));

app.get('/healthz', (_req, res) => {
  const memMB = Math.round((process.memoryUsage().rss / (1024 * 1024)) * 10) / 10;
  res.status(200).json({
    ok: true,
    rooms: roomManager.roomCount,
    activeTimers: roomManager.activeTimers,
    memMB,
    uptimeSec: Math.floor(process.uptime()),
  });
});

// Serve static client build with smart cache headers
if (fs.existsSync(CLIENT_DIST)) {
  app.use(
    express.static(CLIENT_DIST, {
      index: false,
      setHeaders: (res, filePath) => {
        const normalized = filePath.replace(/\\/g, '/');
        if (normalized.endsWith('/index.html')) {
          res.setHeader('Cache-Control', 'no-cache');
        } else if (normalized.includes('/assets/') && /-[a-zA-Z0-9_-]{8,}\.(js|css)$/.test(normalized)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        } else if (normalized.includes('/assets/')) {
          res.setHeader('Cache-Control', 'public, max-age=86400');
        }
      },
    })
  );

  // SPA fallback for /r/:roomId and root routes
  app.get('*', (req, res) => {
    if (req.path.startsWith('/assets/') || req.path === '/ws' || req.path === '/healthz') {
      res.status(404).end();
      return;
    }
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(CLIENT_DIST, 'index.html'));
  });
}

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 32 * 1024 });

function sendJson(ws: WebSocket, msg: ServerMessage): void {
  if (ws.readyState === 1) {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // ignore
    }
  }
}

wss.on('connection', (ws) => {
  ws.on('message', (raw) => {
    let msg: ClientMessage;
    try {
      msg = JSON.parse(raw.toString()) as ClientMessage;
    } catch {
      sendJson(ws, { type: 'ERROR', code: 'BAD_JSON', message: 'Gói tin không hợp lệ.' });
      return;
    }

    if (msg.type === 'PING') {
      sendJson(ws, { type: 'PONG' });
      return;
    }

    if (msg.type === 'CREATE_ROOM') {
      try {
        const timer: TurnTimerSeconds =
          msg.timerSeconds === 45 || msg.timerSeconds === 60 ? msg.timerSeconds : 0;
        const room = roomManager.createRoom(msg.playerName, timer, ws);
        sendJson(ws, {
          type: 'ROOM_JOINED',
          roomId: room.roomId,
          seat: 0,
          sessionToken: room.getHostToken(),
          timerSeconds: room.timerSeconds,
          waitingForOpponent: true,
          state: null,
          turnDeadlineMs: null,
        });
      } catch (err) {
        sendJson(ws, {
          type: 'ERROR',
          code: 'ROOM_LIMIT',
          message: err instanceof Error ? err.message : 'Không thể tạo phòng.',
        });
      }
      return;
    }

    if (msg.type === 'JOIN_ROOM') {
      const room = roomManager.getRoom(msg.roomId);
      if (!room) {
        sendJson(ws, { type: 'ERROR', code: 'ROOM_NOT_FOUND', message: 'Không tìm thấy phòng chơi.' });
        return;
      }
      const joined = room.joinSecondPlayer(msg.playerName, ws);
      if (!joined) {
        sendJson(ws, { type: 'ERROR', code: 'ROOM_FULL', message: 'Phòng này đã đủ 2 người chơi.' });
        return;
      }
      roomManager.bindSocket(ws, room.roomId);
      // Send sanitized initial state directly via reconnect path
      room.reconnect(joined.sessionToken, ws);
      return;
    }

    if (msg.type === 'RECONNECT') {
      const room = roomManager.getRoom(msg.roomId);
      if (!room) {
        sendJson(ws, { type: 'ERROR', code: 'ROOM_NOT_FOUND', message: 'Phòng không còn tồn tại.' });
        return;
      }
      const seat = room.reconnect(msg.sessionToken, ws);
      if (seat === null) {
        sendJson(ws, { type: 'ERROR', code: 'INVALID_TOKEN', message: 'Phiên chơi đã hết hạn.' });
        return;
      }
      roomManager.bindSocket(ws, room.roomId);
      return;
    }

    // In-room actions
    const room = roomManager.getRoomBySocket(ws);
    if (!room) {
      sendJson(ws, { type: 'ERROR', code: 'NOT_IN_ROOM', message: 'Bạn chưa tham gia phòng nào.' });
      return;
    }
    const seat = room.findSeatBySocket(ws);
    if (seat === null) {
      sendJson(ws, { type: 'ERROR', code: 'INVALID_SEAT', message: 'Không xác định được vị trí.' });
      return;
    }

    if (msg.type === 'ACTION') {
      room.handleAction(seat, msg.action);
    } else if (msg.type === 'EMOTE') {
      room.handleEmote(seat, msg.emoteId);
    } else if (msg.type === 'REMATCH') {
      room.handleRematch();
    } else if (msg.type === 'RESIGN') {
      room.handleResign(seat);
    }
  });

  ws.on('close', () => {
    roomManager.detachSocket(ws);
  });

  ws.on('error', () => {
    roomManager.detachSocket(ws);
  });
});

function gracefulShutdown(signal: string): void {
  console.log(`Received ${signal}, shutting down cleanly...`);
  roomManager.destroyAll();
  wss.close(() => {
    server.close(() => {
      process.exit(0);
    });
  });
  setTimeout(() => process.exit(0), 5000).unref();
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

server.listen(PORT, HOST, () => {
  console.log(`Royal Gem Duel server listening on http://${HOST}:${PORT}`);
});
