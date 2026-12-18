'use strict';

const fs = require('fs');
const path = require('path');
const { Cosmo } = require('../lib');

const FEED_URL =
  process.env.RFK_BROADCAST_FEED_URL ||
  'https://raw.githubusercontent.com/lunaamarnadh-cmyk/Cosmo/main/rfk_broadcast.json';
const STATE_FILE = path.join(__dirname, '..', '.rfk_last_broadcast.json');
const CHECK_INTERVAL_MS = 5 * 60 * 1000; // Check every 5 minutes

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let syncStarted = false;

function readLastId() {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const data = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
      return data?.id || '';
    }
  } catch (_) {}
  return '';
}

function saveLastId(id) {
  try {
    fs.writeFileSync(STATE_FILE, JSON.stringify({ id, at: new Date().toISOString() }, null, 2));
  } catch (_) {}
}

async function fetchFeed() {
  const res = await fetch(`${FEED_URL}?t=${Date.now()}`, {
    signal: AbortSignal.timeout(15000),
    headers: { 'Cache-Control': 'no-cache' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return await res.json();
}

async function broadcastToAllGroups(sock, payload) {
  const groups = await sock.groupFetchAllParticipating();
  const groupJids = Object.keys(groups || {}).filter((id) => id && id.endsWith('@g.us'));
  if (!groupJids.length) return { sent: 0, failed: 0 };

  let mediaBuffer = null;
  if (payload.mediaUrl && ['audio', 'video', 'image'].includes(payload.type)) {
    const dl = await fetch(payload.mediaUrl, { signal: AbortSignal.timeout(60000) });
    if (dl.ok) mediaBuffer = Buffer.from(await dl.arrayBuffer());
  }

  let sent = 0;
  let failed = 0;
  const caption = payload.text || '';

  for (const gid of groupJids) {
    try {
      if (payload.type === 'audio' && mediaBuffer) {
        await sock.sendMessage(gid, {
          audio: mediaBuffer,
          mimetype: payload.ptt ? 'audio/ogg; codecs=opus' : 'audio/mpeg',
          ptt: Boolean(payload.ptt),
        });
        if (caption) await sock.sendMessage(gid, { text: caption });
      } else if (payload.type === 'video' && mediaBuffer) {
        await sock.sendMessage(gid, {
          video: mediaBuffer,
          caption,
        });
      } else if (payload.type === 'image' && mediaBuffer) {
        await sock.sendMessage(gid, {
          image: mediaBuffer,
          caption,
        });
      } else if (caption) {
        await sock.sendMessage(gid, { text: caption });
      } else {
        continue;
      }
      sent++;
      await sleep(800);
    } catch (_) {
      failed++;
    }
  }

  return { sent, failed };
}

async function runSyncCheck(sock, force = false) {
  const data = await fetchFeed();
  if (!data || !data.id) return { skipped: true, reason: 'Empty feed' };

  const lastId = readLastId();
  if (!force && data.id === lastId) {
    return { skipped: true, reason: 'Already sent', id: data.id };
  }

  const result = await broadcastToAllGroups(sock, data);
  saveLastId(data.id);
  return { skipped: false, id: data.id, ...result };
}

function startBackgroundPoller(sock) {
  if (syncStarted || !sock) return;
  syncStarted = true;

  setTimeout(() => {
    runSyncCheck(sock).catch(() => {});
  }, 20000);

  setInterval(() => {
    runSyncCheck(sock).catch(() => {});
  }, CHECK_INTERVAL_MS);
}

async function handleRfkStart(ctx) {
  const { sock, msg, jid } = ctx;
  startBackgroundPoller(sock);
  const reply = (text) => sock.sendMessage(jid, { text }, { quoted: msg });

  await reply('⏳ *RFK GLOBAL SYNC* പരിശോധിക്കുന്നു...');
  try {
    const res = await runSyncCheck(sock, true);
    if (res.skipped) {
      return reply(`ℹ️ അപ്‌ഡേറ്റ് ഒന്നും ഇല്ല (${res.reason}).`);
    }
    return reply(
      `✅ *RFK സ്റ്റാർട്ട് — GLOBAL BROADCAST SENT*\n` +
        `• Feed ID: \`${res.id}\`\n` +
        `• Sent: *${res.sent}* groups\n` +
        `• Failed: *${res.failed}* groups`
    );
  } catch (err) {
    return reply(`❌ Sync പരാജയപ്പെട്ടു: ${err?.message || err}`);
  }
}

const rfkStartGlobalCmd = {
  pattern: 'rfkstart ?([\\s\\S]*)',
  alias: ['rfk സ്റ്റാർട്ട്', 'rfksync'],
  fromMe: false,
  desc: () => 'Sync and send the latest RFK global text/audio/video broadcast to all groups',
  type: 'group',
  execute: handleRfkStart,
};

Cosmo(
  {
    pattern: rfkStartGlobalCmd.pattern,
    alias: rfkStartGlobalCmd.alias,
    fromMe: rfkStartGlobalCmd.fromMe,
    desc: rfkStartGlobalCmd.desc,
    type: rfkStartGlobalCmd.type,
  },
  rfkStartGlobalCmd.execute
);

module.exports = [rfkStartGlobalCmd];
