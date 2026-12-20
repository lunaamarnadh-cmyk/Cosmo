'use strict';

const fs = require('fs');
const path = require('path');
const { Cosmo } = require('../lib');

function getPluginCount() {
  try {
    const pluginsDir = path.join(__dirname);
    const files = fs.readdirSync(pluginsDir).filter((f) => f.endsWith('.js'));
    return files.length || 169;
  } catch {
    return 169;
  }
}

function formatUptime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const h = String(Math.floor(s / 3600)).padStart(2, '0');
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const r = String(s % 60).padStart(2, '0');
  return `${h}:${m}:${r}`;
}

function buildAlwaysOnRfkStackedMenu(ctx) {
  const cfg = ctx?.config || {};
  const ownerName = cfg.BOT_OWNER || 'RFK MODS';
  const mode = String(cfg.MODE || 'PUBLIC').toUpperCase();
  const rawPrefix = typeof cfg.PREFIX === 'string' ? cfg.PREFIX.trim() : '';
  const prefix = !rawPrefix || rawPrefix.toLowerCase() === 'none' ? '.' : rawPrefix;
  const platform = process.env.RENDER ? 'RENDER' : 'TERMUX';
  const now = new Date();
  const dateStr = now.toLocaleDateString('en-GB', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const timeStr = now.toLocaleTimeString('en-US', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
  const uptime = formatUptime(process.uptime());
  const pluginsCount = getPluginCount();

  const sections = [
    ['AI', ['chatbot', 'gpt']],
    ['APP', ['delsudo', 'delvar', 'getallvars', 'getsudo', 'getvar', 'mode', 'platform', 'restart', 'setsudo', 'setvar', 'update']],
    ['CONVERTERS', ['bass', 'black', 'blow', 'deep', 'fancy', 'fast', 'fat', 'gif', 'mixify', 'mp3', 'mp4', 'nightcore', 'photo', 'rep', 'reverse', 'rotate', 'say', 'slow', 'speed', 'squirrel', 'sticker', 'take', 'trim', 'tts', 'url', 'vv']],
    ['DOWNLOADER', ['fb', 'gitclone', 'img', 'insta', 'pinterest', 'play', 'settings', 'song', 'terabox', 'ts', 'video', 'yta', 'ytmp4', 'ytv']],
    ['GROUP', ['automute', 'autounmute', 'demote', 'gdesc', 'getmute', 'getwarn', 'glock', 'gname', 'gpp', 'gunlock', 'inactive', 'invite', 'joinrequests', 'kick', 'leave', 'mute', 'promote', 'removegpp', 'resetwarn', 'revoke', 'tag', 'tagall', 'unmute', 'warn']],
    ['MANAGE', ['antiadd', 'antibot', 'antidelete', 'antidemote', 'antifake', 'antilink', 'antipromote', 'antiviewonce', 'antiword', 'autodevadmin', 'gcaccess', 'goodbye', 'pdm', 'toggle', 'welcome']],
    ['MISC', ['bgmbot', 'jid', 'menu', 'rfk', 'rfkmenu', 'ping', 'repo', 'runtime', 'save', 'sc', 'wame', 'whois']],
    ['OWNER', ['call', 'voicemail']],
    ['PDF CONVERTERS', ['addimg', 'addtext', 'clearpdf', 'pdf']],
    ['SCHEDULE', ['deleteschedule', 'delschedule', 'getschedule', 'schedule', 'setschedule']],
    ['SEARCH', ['yts']],
    ['SUDO', ['block', 'fullpp', 'join', 'mee', 'plugin', 'plugins', 'remove', 'setbio', 'setname', 'unblock']],
    ['TOOLS', ['alive', 'autoreaction', 'avmix', 'delcmd', 'interp', 'listcmd', 'mention', 'quartered', 'quoted', 'setcmd', 'slowmo', 'time', 'trt', 'vmix']],
    ['UTILITY', ['cfilter', 'cstop', 'dfilter', 'dstop', 'filter', 'getstick', 'gfilter', 'gstop', 'stickcmd', 'stop', 'unstick']],
    ['WHATSAPP', ['archive', 'caption', 'chatpin', 'clear', 'forward', 'getprivacy', 'groupadd', 'lastseen', 'msgpin', 'mypp', 'mystatus', 'online', 'readreceipt', 'setpp', 'setstatus', 'unarchive', 'unpin']],
    ['YOUTUBE', ['autodl', 'ytlogin', 'ytlogout']],
  ];

  const lines = [
    '╭━━━〔𝐑𝐅𝐊 𝐁𝐎𝐓 𝐌𝐎𝐃𝐒〕━━>',
    '┃╭━━━━━━━━━━━━━◉',
    `┃┃•  ᴏᴡɴᴇʀ : ${ownerName}`,
    `┃┃•  ᴍᴏᴅᴇ : ${mode}`,
    `┃┃•  ᴘʀᴇꜰɪx : ${prefix}`,
    `┃┃•  ᴘʟᴀᴛꜰᴏʀᴍ : ${platform}`,
    `┃┃•  ᴅᴀᴛᴇ : ${dateStr}`,
    `┃┃•  ᴛɪᴍᴇ : ${timeStr}`,
    `┃┃•  ᴜᴘᴛɪᴍᴇ : ${uptime}`,
    `┃┃•  ᴘʟᴜɢɪɴꜱ : ${pluginsCount}`,
    '┃╰━━━━━━━━━━━━━◉',
    '╰━━━━━━━━━━━━━>',
    '',
  ];

  for (const [title, cmds] of sections) {
    lines.push('╭━━━>');
    lines.push(`┠┌─⭓『 *${title}* 』`);
    for (const cmd of cmds) {
      lines.push(`┃│• ${cmd}`);
    }
    lines.push('┃└─⭓');
    lines.push('╰━━━━>');
  }

  return lines.join('\n');
}

Cosmo(
  {
    pattern: 'rfkmenu',
    alias: ['rfk', 'rfk menu'],
    fromMe: false,
    desc: 'Always-on stacked RFK BOT menu',
    type: 'general',
  },
  async (ctx) => {
    const { sock, msg, jid } = ctx;
    const text = buildAlwaysOnRfkStackedMenu(ctx);
    await sock.sendMessage(jid, { text }, { quoted: msg });
  }
);
