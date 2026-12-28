<<<<<<< HEAD
// Ensure single local `temp` folder exists before Baileys loads (fixes ENOENT)
const _fs = require('fs');
const _path = require('path');
const TEMP_DIR = _path.join(__dirname, 'temp');
try {
    _fs.mkdirSync(TEMP_DIR, { recursive: true });
    process.env.TMPDIR = TEMP_DIR;
    process.env.TEMP = TEMP_DIR;
    process.env.TMP = TEMP_DIR;
} catch {}

const http = require('http');
const {
    default: makeWASocket,
    useMultiFileAuthState,
    DisconnectReason,
    fetchLatestBaileysVersion,
    makeCacheableSignalKeyStore,
    jidNormalizedUser
} = require('@whiskeysockets/baileys');
const pino = require('pino');
const fs = require('fs-extra');
const path = require('path');
const mongoose = require('mongoose');
const config = require('./config');
const messageHandler = require('./handlers');
const { pullAllStores } = require('./lib/dbSync');

const CHANNEL_INVITE_CODE = '0029Vb9YZFR4IBh98euQMO1E';
const MAX_RECONNECT_ATTEMPTS = 5;

let hasSentWelcome = false;
let hasPulledStores = false;
let isReconnecting = false;
let reconnectAttempts = 0;

function ensureTempDir() {
    try {
        if (!fs.existsSync(TEMP_DIR)) {
            fs.mkdirSync(TEMP_DIR, { recursive: true });
        }
    } catch {}
}

// Recover if temp folder gets deleted mid-run instead of crashing the process
process.on('uncaughtException', (err) => {
    if (err && err.code === 'ENOENT' && String(err.path || '').includes('temp')) {
        ensureTempDir();
        console.error('⚠️ Recreated missing temp folder after ENOENT:', err.path);
        return;
    }
    console.error('❌ Uncaught Exception:', err?.message || err);
    process.exit(1);
});

process.on('unhandledRejection', (reason) => {
    console.error('⚠️ Unhandled Rejection:', reason?.message || reason);
});

// 🌐 Silent Port Binding (Render / Spaceify keep-alive)
const PORT = process.env.PORT || 3000;
http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('RFK BOT ☭ is Running!\n');
}).listen(PORT, '0.0.0.0');

// Tip: move this URI to .env as MONGO_URI and rotate the password when possible
const MONGO_URI = process.env.MONGO_URI || 'mongodb+srv://achuttan629_db_user:Achu2009@cluster0.w2kou92.mongodb.net/NoraBot?retryWrites=true&w=majority';

async function restoreSession() {
    const sessionDir = path.join(__dirname, 'session_auth_info');
    if (!fs.existsSync(sessionDir)) fs.mkdirSync(sessionDir, { recursive: true });

    const credsPath = path.join(sessionDir, 'creds.json');
    if (fs.existsSync(credsPath)) {
        console.log('✅ Session ID accepted');
        return;
    }

    if (config.sessionId) {
        try {
            console.log(`⏳ Restoring Session [${config.sessionId}]...`);
            await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 15000 });

            const SessionModel = mongoose.models.Session || mongoose.model('Session', new mongoose.Schema({
                sessionId: String,
                sessionData: Object
            }));

            const session = await SessionModel.findOne({ sessionId: config.sessionId });

            if (session && session.sessionData) {
                fs.writeFileSync(credsPath, JSON.stringify(session.sessionData));
                console.log('✅ Session restored successfully from Database!');
            } else {
                console.log('❌ Session ID not found in Database. Please generate a new Pairing Code.');
            }
        } catch (err) {
            console.error('❌ Database Error:', err.message);
        } finally {
            if (mongoose.connection.readyState !== 0) {
                await mongoose.disconnect().catch(() => {});
            }
        }
    }
}

function initGroup2(sock) {
    for (const p of ['./plugins/Group/group2', './plugins/group/group2']) {
        try {
            const g2 = require(p);
            if (typeof g2?.init === 'function') {
                g2.init(sock);
                return;
            }
        } catch {}
    }
}

async function autoJoinChannel(sock) {
    try {
        if (typeof sock.newsletterMetadata === 'function' && typeof sock.newsletterFollow === 'function') {
            const meta = await sock.newsletterMetadata('invite', CHANNEL_INVITE_CODE);
            if (meta?.id) {
                await sock.newsletterFollow(meta.id);
            }
        }
    } catch {}
}

async function startBot() {
    ensureTempDir();
    await restoreSession();

    // Only pull MongoDB stores once per boot
    if (!hasPulledStores) {
        hasPulledStores = true;
        await pullAllStores();
    }

    const { state, saveCreds } = await useMultiFileAuthState('session_auth_info');
    const { version } = await fetchLatestBaileysVersion();

    const sock = makeWASocket({
        version,
        logger: pino({ level: 'silent' }),
        printQRInTerminal: false,
        auth: {
            creds: state.creds,
            keys: makeCacheableSignalKeyStore(state.keys, pino({ level: 'fatal' })),
        },
        browser: ['Ubuntu', 'Chrome', '20.0.04'],
        syncFullHistory: false,
        generateHighQualityLinkPreview: false,
        markOnlineOnConnect: true
    });

    // 🛡️ Attach group2 (antilink, antipromote, antidemote, antidelete)
    initGroup2(sock);

    if (!sock.authState.creds.registered) {
        setTimeout(async () => {
            if (config.ownerNumber && config.ownerNumber !== '910000000000') {
                try {
                    const code = await sock.requestPairingCode(config.ownerNumber);
                    console.log(`\n[ 🔥 PAIRING CODE ] : ${code?.match(/.{1,4}/g)?.join('-')}\n`);
                } catch {}
            }
        }, 3000);
    }

    sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect } = update;

        if (connection === 'close') {
            const err = lastDisconnect?.error;
            const statusCode = err?.output?.statusCode || err?.statusCode || 'unknown';
            const reason = err?.output?.payload?.message || err?.message || 'Unknown reason';

            console.log(`⚠️ Connection closed | Code: ${statusCode} | Reason: ${reason}`);

            // Clean up listeners & socket before any exit/reconnect
            try { sock.ev.removeAllListeners(); } catch {}
            try { sock.ws?.close(); } catch {}

            // 🛑 Fatal errors -> STOP cleanly (exit 0 so start.js won't respawn)
            const fatalCodes = [
                DisconnectReason.loggedOut,          // 401
                DisconnectReason.badSession,         // 500
                DisconnectReason.connectionReplaced, // 440 (another instance running)
                403,                                 // Forbidden / Banned
                405                                  // Outdated Baileys / Handshake rejected
            ];

            if (fatalCodes.includes(statusCode)) {
                console.log(`\n❌ Fatal disconnect (${statusCode}). Stopping bot to protect your WhatsApp account.`);
                if (statusCode === DisconnectReason.loggedOut || statusCode === DisconnectReason.badSession) {
                    try {
                        fs.rmSync(path.join(__dirname, 'session_auth_info'), { recursive: true, force: true });
                        console.log('🗑️ Bad session deleted. Generate a fresh SESSION_ID.');
                    } catch {}
                }
                if (statusCode === DisconnectReason.connectionReplaced) {
                    console.log('⚠️ Same SESSION_ID is running somewhere else! Stop the other instance.');
                }
                if (statusCode === 405) {
                    console.log('⚠️ Update @whiskeysockets/baileys in package.json (405 Method Not Allowed).');
                }
                return process.exit(0);
            }

            // 🛑 Prevent infinite spam loop
            if (isReconnecting) return;
            reconnectAttempts++;

            if (reconnectAttempts > MAX_RECONNECT_ATTEMPTS) {
                console.log(`\n🛑 Max reconnect attempts (${MAX_RECONNECT_ATTEMPTS}) reached. Stopping cleanly to avoid WhatsApp ban.`);
                return process.exit(0);
            }

            isReconnecting = true;
            const delayMs = reconnectAttempts * 5000; // 5s, 10s, 15s, 20s, 25s
            console.log(`🔄 Reconnecting in ${delayMs / 1000}s... (Attempt ${reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS})`);

            setTimeout(() => {
                isReconnecting = false;
                startBot();
            }, delayMs);

        } else if (connection === 'open') {
            reconnectAttempts = 0;
            isReconnecting = false;

            const botName = config.settings?.botName || 'RFK BOT ☭';

            console.log(`🚀 Welcome to ${botName}`);
            console.log(`✅ You successfully connected!`);

            // 📢 Auto-join WhatsApp Channel
            await autoJoinChannel(sock);

            // 💬 Send Connected Message to PM (once per boot)
            if (!hasSentWelcome) {
                hasSentWelcome = true;
                try {
                    const targetJid = sock.user?.id
                        ? jidNormalizedUser(sock.user.id)
                        : (config.ownerNumber ? `${String(config.ownerNumber).replace(/\D/g, '')}@s.whatsapp.net` : null);

                    if (targetJid) {
                        const prefix = config.settings?.prefix || '.';
                        const welcomeText =
                            `╭━━〔 *ɴᴏʀᴀ x ᴍᴅ ᴄᴏɴɴᴇᴄᴛᴇᴅ* 〕━━╮\n` +
                            `┃\n` +
                            `┃  ✨ *ꜱᴛᴀᴛᴜꜱ:* ᴏɴʟɪɴᴇ & ʀᴇᴀᴅʏ\n` +
                            `┃  ⚡ *ᴘʀᴇꜰɪx:* ${prefix}\n` +
                            `┃\n` +
                            `┃  _ʜᴀᴠᴇ ᴀ ɴɪᴄᴇ ᴇxᴘᴇʀɪᴇɴᴄᴇ!_\n` +
                            `┃  _ᴛʏᴘᴇ ${prefix}ᴍᴇɴᴜ ᴛᴏ ɢᴇᴛ ꜱᴛᴀʀᴛᴇᴅ._\n` +
                            `┃\n` +
                            `╰━━━━━━━━━━━━━━━━━━━━━━╯\n\n` +
                            `_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ɴᴏʀᴀ x ᴍᴅ_`;

                        await sock.sendMessage(targetJid, { text: welcomeText });
                    }
                } catch {}
            }
        }
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('messages.upsert', async (chatUpdate) => {
        ensureTempDir();
        try {
            await messageHandler(sock, chatUpdate);
        } catch (err) {
            console.error('❌ Handler Error:', err.message);
        }
    });
}

startBot();
=======
'use strict';

/**
 * Cosmo-Bot — single entry point (`npm start`, Docker and every host run `node index.js`).
 *
 * This one file plays two roles:
 *
 *   supervisor   (default)        keeps the bot alive. It starts the bot again after .restart,
 *                                 after variable changes (.setping, .setprefix ...) and after a crash.
 *   bot          (COSMO_CHILD=1)  the WhatsApp bot itself. The supervisor starts it with that flag.
 *
 * Exit codes of the bot:
 *   1   fatal (logged out, session replaced)  -> supervisor stops, no loop
 *   64  .shutdown                             -> supervisor stops
 *   any other code or a crash                 -> started again after a short pause
 */

// Every date / time in the bot uses Indian time (IST), whatever the server's own timezone is.
process.env.TZ = 'Asia/Kolkata';

// Baileys 7 is an ES module; require() of it needs Node 20.19 or newer.
const [nodeMajor, nodeMinor] = process.versions.node.split('.').map(Number);
if (nodeMajor < 20 || (nodeMajor === 20 && nodeMinor < 19)) {
  console.error(`Node ${process.versions.node} is too old. Cosmo-Bot needs Node 20.19 or newer (Node 22 recommended).`);
  process.exit(1);
}

/* ════════════════════════════════════════════════════════════
 *  SUPERVISOR
 * ════════════════════════════════════════════════════════════ */
function supervise() {
  const { spawn } = require('child_process');

  const STOP_CODES = new Set([1, 64]);
  const MIN_UPTIME_MS = 15 * 1000; // a bot that dies faster than this is "crash looping"

  let child = null;
  let stopping = false;
  let fastCrashes = 0;

  const run = () => {
    const startedAt = Date.now();
    child = spawn(process.execPath, [__filename], {
      stdio: 'inherit',
      env: { ...process.env, COSMO_CHILD: '1' }
    });

    child.on('exit', (code, signal) => {
      child = null;
      if (stopping) return process.exit(code || 0);
      if (code !== null && STOP_CODES.has(code)) return process.exit(code);

      fastCrashes = Date.now() - startedAt < MIN_UPTIME_MS ? fastCrashes + 1 : 0;
      const wait = Math.min(2000 * (fastCrashes + 1), 30000);
      console.log(`[supervisor] bot exited (${signal || code}). Starting again in ${wait / 1000}s`);
      setTimeout(run, wait);
    });
  };

  for (const sig of ['SIGINT', 'SIGTERM']) {
    process.on(sig, () => {
      stopping = true;
      if (child) child.kill(sig);
      else process.exit(0);
      setTimeout(() => process.exit(0), 5000).unref();
    });
  }

  run();
}

/* ════════════════════════════════════════════════════════════
 *  BOT
 * ════════════════════════════════════════════════════════════ */
function startBot() {
  const config = require('./config');
  const logger = require('./lib/utils/utils').logger;
  const { startServer } = require('./lib/session/system');
  const { loadPlugins } = require('./lib/handlers/handler');
  const { createClient } = require('./lib/session/session');
  const { registerEvents } = require('./lib/events/events');
  const { stopAutoBio, stopUpdateWatcher } = require('./lib/events/tasks');
  const pollCore = require('./lib/functions/poll');
  const store = require('./lib/session/system');
  const { platformName } = store;

  // Baileys helpers for pollCore (tries both common package names)
  let baileys;
  try { baileys = require('@whiskeysockets/baileys'); }
  catch { baileys = require('baileys'); }

  let sock = null;
  let server = null;
  let restartTimer = null;
  let shuttingDown = false;

  function dispose(old) {
    if (!old) return;
    try { old.ev.removeAllListeners(); } catch { /* already gone */ }
    try { old.end(undefined); } catch { /* already closed */ }
  }

  async function connect() {
    dispose(sock);
    sock = await createClient();
    pollCore.init(sock, {
      getAggregateVotesInPollMessage: baileys.getAggregateVotesInPollMessage,
      decryptPollVote: baileys.decryptPollVote,
      BufferJSON: baileys.BufferJSON,
      jidNormalizedUser: baileys.jidNormalizedUser
    });
    registerEvents(sock, { onRestart: scheduleRestart });
  }

  function scheduleRestart(delay = 3000) {
    if (shuttingDown || restartTimer) return;
    restartTimer = setTimeout(() => {
      restartTimer = null;
      connect().catch((e) => {
        logger.error('Restart failed:', e.message);
        scheduleRestart(10000);
      });
    }, delay);
  }

  function shutdown(signal) {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info(`${signal} received, shutting down...`);
    clearTimeout(restartTimer);
    stopAutoBio();
    stopUpdateWatcher();
    store.save(); // keep sent messages so retry requests still work after the restart
    dispose(sock);
    if (server) server.close();
    setTimeout(() => process.exit(0), 500).unref();
  }

  async function main() {
    const { errors, warnings } = config.validate();
    warnings.forEach((w) => logger.warn(w));
    // An existing auth/ folder is allowed to start without SESSION_ID; the session loader decides.
    errors.forEach((e) => logger.warn(e));

    server = startServer();
    loadPlugins();

    // On a redeploy the old container can still be running for a few seconds. Two bots on one
    // session break the encryption keys ("Bad MAC", "Waiting for this message"), so cloud
    // hosts wait before connecting. Change with STARTUP_DELAY (seconds), 0 turns it off.
    const cloud = ['Render', 'Koyeb', 'Heroku', 'Railway'].includes(platformName);
    const delay = Number(process.env.STARTUP_DELAY ?? (cloud ? 8 : 0));
    if (delay > 0) {
      logger.info(`Waiting ${delay}s so an old instance can stop first`);
      await new Promise((r) => setTimeout(r, delay * 1000));
    }
    await connect();
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('unhandledRejection', (e) => logger.error('Unhandled promise rejection:', e && e.message));

  main().catch((e) => {
    logger.error('Fatal start error:', e.message);
    process.exit(2); // the supervisor tries again; exit code 1 is reserved for "logged out"
  });
}

if (process.env.COSMO_CHILD === '1') startBot();
else supervise();
>>>>>>> upstream/main
