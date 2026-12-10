'use strict';

const { Cosmo, dbController } = require('../lib');

const DB_NAME = 'autostatus';
const BOOT = Date.now();
const DEFAULTS = {
  enabled: true,
  react: false,
  emojis: ['❤️', '🔥', '😍', '👏', '😂'],
  delay: 0,
  ignore: [],
  viewed: 0,
  reacted: 0
};

let state = { ...DEFAULTS };
try { state = { ...DEFAULTS, ...dbController.read(DB_NAME, {}) }; } catch (_) {}
const saveState = () => { try { dbController.write(DB_NAME, state); } catch (_) {} };

const log = (...a) => console.log('[AUTOSTATUS]', ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const digits = (j) => String(j || '').split('@')[0].split(':')[0].replace(/\D/g, '');

const hooked = new WeakSet();
const seen = new Set();

function posterOf(m) {
  const k = m.key || {};
  return k.participant || k.participantPn || k.participantAlt || m.participant || m.participantPn || null;
}

function isIgnored(m) {
  const ids = [m.key?.participant, m.key?.participantPn, m.key?.participantAlt, m.participant, m.participantPn]
    .filter(Boolean).map(digits);
  return state.ignore.some((n) => ids.includes(n));
}

async function handleStatus(sock, m) {
  const id = m.key?.id;
  if (!id || seen.has(id)) return;
  seen.add(id);
  if (seen.size > 2000) seen.delete(seen.values().next().value);

  if (isIgnored(m)) return;
  if (state.delay > 0) await sleep(state.delay * 1000);

  const poster = posterOf(m);

  try {
    await sock.readMessages([m.key]);
    state.viewed++;
    log('viewed status', id, 'from', poster);
  } catch (e) {
    log('view failed:', e.message);
    return;
  }

  if (state.react && state.emojis.length) {
    try {
      const emoji = state.emojis[Math.floor(Math.random() * state.emojis.length)];
      const me = sock.user?.id;
      const list = [poster, me].filter(Boolean);
      await sock.sendMessage(
        'status@broadcast',
        { react: { text: emoji, key: m.key } },
        { statusJidList: list }
      );
      state.reacted++;
      log('reacted', emoji, 'to', id);
    } catch (e) {
      log('react failed:', e.message);
    }
  }
  if ((state.viewed + state.reacted) % 5 === 0) saveState();
}

function ensureListener(sock) {
  if (!sock?.ev || hooked.has(sock)) return;
  hooked.add(sock);
  log('listener attached');
  sock.ev.on('messages.upsert', async ({ messages }) => {
    if (!state.enabled || !Array.isArray(messages)) return;
    for (const m of messages) {
      try {
        if (m.key?.remoteJid !== 'status@broadcast' || m.key.fromMe || !m.message) continue;
        if (m.message.protocolMessage || m.message.senderKeyDistributionMessage) continue;
        const ts = Number(m.messageTimestamp) || 0;
        if (ts && ts * 1000 < BOOT - 30000) continue;
        await handleStatus(sock, m);
      } catch (e) {
        log('error:', e.message);
      }
    }
  });
}

Cosmo({ on: 'ready' }, (sock) => ensureListener(sock));
Cosmo({ on: 'text' }, (ctx) => { if (ctx?.sock) ensureListener(ctx.sock); });

const statusText = () => `*Auto status view*
View: ${state.enabled ? 'ON' : 'OFF'} | React: ${state.react ? 'ON' : 'OFF'} | Delay: ${state.delay}s
Emojis: ${state.emojis.join(' ') || '_none_'}
Ignored: ${state.ignore.length ? state.ignore.join(', ') : '_none_'}
Viewed: ${state.viewed} | Reacted: ${state.reacted}
_autostatus on | off_
_autostatus react on | off_
_autostatus emoji ❤️ 🔥 😍_
_autostatus delay 5_
_autostatus ignore add | del | list <number>_
_autostatus reset_`;

Cosmo({
  pattern: 'autostatus',
  alias: ['autoviewstatus', 'statusview'],
  fromMe: true,
  desc: () => 'Automatically view (and react to) statuses the moment they are posted',
  type: 'owner'
}, async (ctx) => {
  const { sock, msg, args } = ctx;
  ensureListener(sock);
  const reply = (t) => sock.sendMessage(ctx.jid, { text: t }, { quoted: msg });
  const [sub = '', a = '', b = ''] = args.map((x) => String(x));
  const cmd = sub.toLowerCase();

  try {
    if (!cmd || cmd === 'status') return void await reply(statusText());

    if (cmd === 'on' || cmd === 'off') {
      state.enabled = cmd === 'on'; saveState();
      return void await reply(`_Auto status view ${state.enabled ? 'enabled ✅' : 'disabled ❌'}_`);
    }

    if (cmd === 'react') {
      if (!/^(on|off)$/i.test(a)) return void await reply('_Use: autostatus react on | off_');
      state.react = a.toLowerCase() === 'on'; saveState();
      return void await reply(`_Auto react ${state.react ? 'enabled ✅' : 'disabled ❌'}_`);
    }

    if (cmd === 'emoji' || cmd === 'emojis') {
      const list = args.slice(1).join(' ').match(/\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*/gu) || [];
      if (!list.length) return void await reply('_Give at least one emoji: autostatus emoji ❤️ 🔥 😍_');
      state.emojis = [...new Set(list)].slice(0, 10); saveState();
      return void await reply(`_Reaction emojis: ${state.emojis.join(' ')}_`);
    }

    if (cmd === 'delay') {
      const n = Number(a);
      if (!Number.isFinite(n) || n < 0 || n > 3600) return void await reply('_Use: autostatus delay 0-3600 (seconds)_');
      state.delay = Math.round(n); saveState();
      return void await reply(`_Delay set to ${state.delay}s${state.delay ? '' : ' (instant)'}_`);
    }

    if (cmd === 'ignore') {
      const act = a.toLowerCase();
      if (act === 'list') return void await reply(state.ignore.length ? `*Ignored numbers*\n${state.ignore.join('\n')}` : '_No ignored numbers._');
      const num = digits(b);
      if (!['add', 'del', 'remove'].includes(act) || num.length < 8) {
        return void await reply('_Use: autostatus ignore add 919XXXXXXXXX | del 919XXXXXXXXX | list_');
      }
      const set = new Set(state.ignore);
      if (act === 'add') set.add(num); else set.delete(num);
      state.ignore = [...set]; saveState();
      return void await reply(`_${act === 'add' ? 'Ignoring' : 'No longer ignoring'} ${num}_`);
    }

    if (cmd === 'reset') {
      state = { ...DEFAULTS }; saveState();
      return void await reply('_Auto status settings reset._');
    }

    return void await reply(statusText());
  } catch (e) {
    return void await reply(`*Auto status failed:* ${String(e.message).slice(0, 200)}`);
  }
});
