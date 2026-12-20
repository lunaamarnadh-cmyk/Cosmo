'use strict';

const fs = require('fs');
const path = require('path');
const { Cosmo } = require('../lib');

let resolveSongPayload = null;
try {
  ({ resolveSongPayload } = require('./audio_setter'));
} catch {
  resolveSongPayload = null;
}

function getPluginCount() {
  try {
    const pluginsDir = path.join(__dirname);
    const files = fs.readdirSync(pluginsDir).filter((f) => f.endsWith('.js'));
    return files.length || 109;
  } catch {
    return 109;
  }
}

function formatUptime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h}h ${m}m ${r}s`;
  if (m > 0) return `${m}m ${r}s`;
  return `${r}s`;
}

function buildAlwaysOnRfkMenu(ctx) {
  const cfg = ctx?.config || {};
  const botName = cfg.BOT_NAME || 'RFK BOT';
  const ownerName = cfg.BOT_OWNER || 'RFK MODS';
  const userName = cfg.USER_NAME || ctx?.pushName || 'OG CYBER GHOST';
  const mode = String(cfg.MODE || 'PUBLIC').toUpperCase();
  const rawPrefix = typeof cfg.PREFIX === 'string' ? cfg.PREFIX.trim() : '';
  const prefix = !rawPrefix || rawPrefix.toLowerCase() === 'none' ? '' : rawPrefix;
  const pluginsCount = getPluginCount();
  const platform = process.env.RENDER ? 'RENDER' : 'TERMUX';
  const version = cfg.VERSION || '1.1.0';
  const uptime = formatUptime(process.uptime());
  const dateStr = new Date().toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

  const sections = [
    ['CONVERTER', ['circle', 'crop', 'exif', 'gif', 'mp3', 'photo', 'sticker', 'take', 'trim']],
    ['DOWNLOAD', ['fb', 'insta', 'pinterest', 'play', 'song', 'spotify', 'yta', 'ytv']],
    ['GROUP', ['active', 'add', 'create', 'demote', 'gadd', 'gapprove', 'gdesc', 'ginfo', 'gjid', 'glock', 'gname', 'goodbye', 'gpp', 'greject', 'gunlock', 'inactive', 'invite', 'join', 'kick', 'left', 'lock', 'mute', 'promote', 'revoke', 'tag', 'tagall', 'unlock', 'unmute', 'vote', 'warn', 'welcome']],
    ['MANAGE', ['antibot', 'antidelete', 'antidemote', 'antifake', 'antilink', 'antipromote', 'antiviewones', 'antiword', 'automute', 'autounmute', 'delschedule', 'detcmd', 'dlt', 'gcaccess', 'getmute', 'getschedule', 'listcmd', 'pdm', 'setcmd', 'setschedule']],
    ['MISC', ['intro', 'introset', 'mention', 'vv']],
    ['SEARCH', ['find']],
    ['SERVER', ['config', 'mode', 'platform', 'runtime', 'uptime']],
    ['TOOLS', ['enhance', 'fancy', 'getimage', 'resetmenu', 'setimage', 'tts', 'url']],
    ['WHATSAPP', ['archive', 'block', 'caption', 'chatpin', 'clear', 'delete', 'forward', 'jid', 'msgpin', 'pp', 'setbio', 'setname', 'unarchive', 'unblock', 'unpin', 'vv', 'whois']],
    ['GENERAL', ['alive', 'getalive', 'menu', 'rfk', 'ping', 'resetalive', 'setalive']],
    ['OWNER', ['delvar', 'getsudo', 'getvar', 'plugin', 'plugins', 'setsudo', 'setvar']],
  ];

  const lines = [
    `╭━━━〔 ${botName} 〕━━━···▸`,
    '┃╭──────────────',
    '┃│',
    `┃│  *OWNER* : ${ownerName}`,
    `┃│  *USER* : ${userName}`,
    `┃│  *MODE* : ${mode}`,
    `┃│  *PLUGINS* : ${pluginsCount}`,
    `┃│  *PLATFORM* : ${platform}`,
    `┃│  *VERSION* : ${version}`,
    `┃│  *UPTIME* : ${uptime}`,
    `┃│  *DATE* : ${dateStr}`,
    '┃│',
    '┃╰──────────────',
    '╰━━━━━━━━━━━━━━━━━━···▸',
    '',
  ];

  for (const [title, cmds] of sections) {
    lines.push(`╭━━〔 ${title} 〕`);
    lines.push('┃');
    for (const cmd of cmds) {
      lines.push(`┃  ➛ ${prefix}${cmd}`);
    }
    lines.push('╰━━━━━━━━━━━━━━');
    lines.push('');
  }

  lines.push('╭━━━━━━━━━━━━━━━━━━');
  lines.push(`┃  ${botName}`);
  lines.push('╰━━━━━━━━━━━━━━━━━━');

  return lines.join('\n');
}

Cosmo(
  {
    pattern: '^(rfk|rfkmenu|rfk ?menu)$',
    fromMe: true,
    desc: 'Always-on SPIDER-MD style RFK BOT menu with audio',
    type: 'general',
  },
  async (ctx) => {
    const { sock, msg, jid } = ctx;
    const text = buildAlwaysOnRfkMenu(ctx);
    await sock.sendMessage(jid, { text, _rfkMenuAudioSent: true }, { quoted: msg });

    try {
      if (typeof resolveSongPayload === 'function') {
        const song = await resolveSongPayload(ctx);
        if (song?.audio) {
          await sock.sendMessage(
            jid,
            { audio: song.audio, mimetype: song.mimetype || 'audio/mpeg', ptt: Boolean(song.ptt) },
            { quoted: msg }
          );
          return;
        }
      }
      await sock.sendMessage(
        jid,
        {
          audio: { url: 'https://cosmo-uploader.onrender.com/d1/dSYlTVQzqxD-' },
          mimetype: 'audio/mpeg',
          ptt: false,
        },
        { quoted: msg }
      );
    } catch {
      // ഓഡിയോ കിട്ടിയില്ലെങ്കിൽ മെനു മാത്രം അയക്കും
    }
  }
);
