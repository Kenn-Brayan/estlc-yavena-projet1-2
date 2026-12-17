// websocket/server/server.js
// Point d'entrée du serveur : HTTP statique, Socket.IO, chiffrement et dispatch vers handlers/.
// Utilise db.js, crypto.js, state.js et handlers/{auth,messages,groupes,sessions}.js.
const http = require('http');
const fs = require('fs');
const path = require('path');
const socketio = require('socket.io');
const ChatDB = require('./db');
const {
  ENCRYPTION_ON,
  createKeyPair,
  deriveAesKey,
  encryptPayload,
  decryptPayload,
  containsPlaintextSensitive
} = require('./crypto');
const { createState } = require('./state');
const auth = require('./handlers/auth');
const messages = require('./handlers/messages');
const groupes = require('./handlers/groupes');
const sessions = require('./handlers/sessions');

const DEFAULT_PORT = Number(process.env.PORT) || 3636;
const REACT_DIST_DIR = path.resolve(__dirname, '../web-react/dist');
const LEGACY_WEB_DIR = path.resolve(__dirname, '../web');

function redactPasswords(value) {
  if (Array.isArray(value)) return value.map(redactPasswords);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([field, item]) => [
    field,
    field === 'password' && typeof item === 'string' ? '[REDACTED]' : redactPasswords(item)
  ]));
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
};

function resolveStaticRoot(customWebDir) {
  if (customWebDir || process.env.WEB_DIR) {
    return path.resolve(customWebDir || process.env.WEB_DIR);
  }
  if (process.env.USE_LEGACY_WEB !== 'true' && fs.existsSync(path.join(REACT_DIST_DIR, 'index.html'))) {
    return REACT_DIST_DIR;
  }
  return LEGACY_WEB_DIR;
}

function createStaticHandler(rootDir) {
  const resolvedRoot = path.resolve(rootDir);
  const defaultFile = fs.existsSync(path.join(resolvedRoot, 'index-whatsapp.html'))
    ? 'index-whatsapp.html'
    : 'index.html';

  return (req, res) => {
    const rawPath = (req.url || '/').split('?')[0];
    let decodedPath;
    try {
      decodedPath = decodeURIComponent(rawPath);
    } catch (_) {
      res.writeHead(400);
      res.end('Bad Request');
      return;
    }

    const relPath = decodedPath === '/' ? defaultFile : decodedPath.replace(/^\/+/, '');
    const fullPath = path.resolve(resolvedRoot, relPath);
    const relativePath = path.relative(resolvedRoot, fullPath);
    if (relativePath.startsWith('..') || path.isAbsolute(relativePath)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
    fs.readFile(fullPath, (err, content) => {
      if (err) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(fullPath);
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      res.end(content);
    });
  };
}

async function createWebSocketServer({ dbPath, webDir } = {}) {
  const db = new ChatDB(dbPath);
  await db.init();

  const staticRoot = resolveStaticRoot(webDir);
  const httpServer = http.createServer(createStaticHandler(staticRoot));
  const io = socketio(httpServer);
  const state = createState(io);
  const handlers = [auth, messages, groupes, sessions];

  io.on('connection', (socket) => {
    let currentUser = null;
    let aesKey = null;
    const serverKeyPair = createKeyPair();
    const originalSocketEmit = socket.emit.bind(socket);
    socket.emit = (eventName, payload, ...rest) => {
      if (eventName === 'message') {
        if (ENCRYPTION_ON() && !aesKey) {
          originalSocketEmit('key-exchange-error', { msg: 'Échange de clés requis avant tout message' });
          return socket;
        }
        const encrypted = encryptPayload(aesKey, payload);
        if ((process.env.DEBUG || '').toLowerCase() === 'true') {
          console.log('[DEBUG] socket:sent', JSON.stringify(encrypted));
          console.log('[DEBUG] socket:decrypted', JSON.stringify(redactPasswords(payload)));
        }
        return originalSocketEmit(eventName, encrypted, ...rest);
      }
      return originalSocketEmit(eventName, payload, ...rest);
    };

    const emitEncrypted = (payload) => {
      originalSocketEmit('message', encryptPayload(aesKey, payload));
    };

    const ctx = {
      socket,
      db,
      state,
      getUser: () => currentUser,
      setUser: (value) => { currentUser = value; },
      getAesKey: () => aesKey,
      setAesKey: (value) => { aesKey = value; },
      emitEncrypted,
      sendError: (msg, action = null) => {
        emitEncrypted({
          type: 'error',
          status: 'error',
          ...(action ? { action } : {}),
          sender: 'server',
          msg,
          message: msg,
          event: 'error',
          timestamp: new Date().toISOString()
        });
      }
    };

    socket.on('key-exchange', (data = {}) => {
      try {
        if (typeof data.publicKey !== 'string') {
          socket.emit('key-exchange-error', { msg: 'Clé publique ECDH invalide' });
          return;
        }
        const peerPublicKey = Buffer.from(data.publicKey, 'base64');
        if (peerPublicKey.length !== 65 || peerPublicKey[0] !== 0x04 || peerPublicKey.toString('base64') !== data.publicKey) {
          socket.emit('key-exchange-error', { msg: 'Clé publique ECDH invalide' });
          return;
        }
        aesKey = deriveAesKey(serverKeyPair.ecdh, data.publicKey);
        state.socketKeys.set(socket.id, aesKey);
        socket.emit('key-exchange', { publicKey: serverKeyPair.publicKey });
      } catch (_) {
        socket.emit('key-exchange-error', { msg: 'Échec de l’échange de clés ECDH' });
      }
    });

    socket.on('send', async (data = {}) => {
      try {
        const receivedWirePayload = data;
        if ((process.env.DEBUG || '').toLowerCase() === 'true') {
          console.log('[DEBUG] socket:received-wire', JSON.stringify(redactPasswords(receivedWirePayload)));
        }
        if (ENCRYPTION_ON() && !aesKey) {
          ctx.sendError('Échange de clés requis avant tout message', data.action);
          return;
        }
        if (ENCRYPTION_ON()) {
          try {
            if (containsPlaintextSensitive(data)) {
              ctx.sendError('Contenu sensible non chiffré', data.action);
              return;
            }
            data = decryptPayload(aesKey, data);
          } catch (error) {
            ctx.sendError(error.message || 'Déchiffrement échoué', data.action);
            return;
          }
        }
        if ((process.env.DEBUG || '').toLowerCase() === 'true') {
          console.log('[DEBUG] socket:received-decrypted', JSON.stringify(redactPasswords(data)));
        }
        const action = data.action;
        if (action === 'connection' || action === 'client-hello') {
          await auth.handle(ctx, action, data);
          return;
        }

        if (!currentUser) {
          ctx.sendError('Non connecté : envoyez client-hello d\'abord', action);
          return;
        }

        for (const handler of handlers) {
          if (await handler.handle(ctx, action, data)) return;
        }
        ctx.sendError(`Action non supportée: ${action}`, action);
      } catch (err) {
        ctx.sendError(`Erreur serveur: ${err.message}`);
      }
    });

    socket.on('disconnect', () => {
      state.socketKeys.delete(socket.id);
      auth.onDisconnect(ctx).catch(() => {});
    });
  });

  return { httpServer, io, db, users: state.users, socketKeys: state.socketKeys };
}

if (require.main === module) {
  createWebSocketServer()
    .then(({ httpServer }) => {
      httpServer.listen(DEFAULT_PORT, () => {
        console.log(`Serveur TD6 (Socket.IO + Web UI + SQLite) sur http://localhost:${DEFAULT_PORT}`);
      });
    })
    .catch((err) => {
      console.error('Erreur démarrage serveur TD6:', err);
      process.exit(1);
    });
}

module.exports = { createWebSocketServer };
