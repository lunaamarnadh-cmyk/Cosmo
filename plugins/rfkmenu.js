'use strict';

const fs = require('fs');
const path = require('path');
const { Cosmo } = require('../lib');

const SECTIONS = [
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

function getPluginCount() {
  try {
    const files = fs.readdirSync(__dirname).filter((f) => f.endsWith('.js'));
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

function getPrefix(ctx) {
  const raw = typeof ctx?.config?.PREFIX === 'string' ? ctx.config.PREFIX.trim() : '';
  return !raw || raw.toLowerCase() === 'none' ? '' : raw;
}

function formatSectionBox(title, cmds, prefix) {
  const lines = ['╭━━━>', `┠┌─⭓『 *${title}* 』`];
  for (const cmd of cmds) {
    lines.push(`┃│• ${prefix}${cmd}`);
  }
  lines.push('┃└─⭓');
  lines.push('╰━━━━>');
  return lines.join('\n');
}

function buildSwitchHub(ctx) {
  const cfg = ctx?.config || {};
  const ownerName = cfg.BOT_OWNER || 'RFK MODS';
  const mode = String(cfg.MODE || 'PUBLIC').toUpperCase();
  const prefix = getPrefix(ctx) || '.';
  const platform = process.env.RENDER ? 'RENDER' : 'TERMUX';
  const now = new Date();
  const dateStr = now.toLocaleDateString('en-GB', { timeZone: 'Asia/Kolkata' });
  const timeStr = now.toLocaleTimeString('en-US', { timeZone: 'Asia/Kolkata', hour12: true });
  const uptime = formatUptime(process.uptime());
  const pluginsCount = getPluginCount();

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
    '🎛️ *RFK SWITCH MENU* (ഒന്ന് തിരഞ്ഞെടുക്കൂ):',
  ];

  SECTIONS.forEach(([title], idx) => {
    lines.push(`• *${idx + 1}.* ${title}  →  \`rfk ${idx + 1}\``);
  });
  lines.push('• *ALL* →  `rfk all`');

  return lines.join('\n');
}

function extractArg(ctx, msg) {
  const rawBody =
    msg?.message?.conversation ||
    msg?.message?.extendedTextMessage?.text ||
    ctx?.body ||
    '';
  const parts = String(rawBody).trim().split(/\s+/);
  if (parts.length <= 1) return '';
  return parts.slice(1).join(' ').trim().toLowerCase();
}

Cosmo(
  {
    pattern: 'rfkmenu',
    alias: ['rfk', 'rfk menu'],
    fromMe: false,
    desc: 'Switch-based RFK BOT menu by section number or name',
    type: 'general',
  },
  async (ctx) => {
    const { sock, msg, jid } = ctx;
    const arg = extractArg(ctx, msg);
    const prefix = getPrefix(ctx);

    let text;
    if (!arg) {
      text = buildSwitchHub(ctx);
    } else if (arg === 'all') {
      text = [
        buildSwitchHub(ctx),
        '',
        ...SECTIONS.map(([title, cmds]) => formatSectionBox(title, cmds, prefix)),
      ].join('\n');
    } else {
      const num = Number(arg);
      let matched = null;
      if (Number.isInteger(num) && num >= 1 && num <= SECTIONS.length) {
        matched = SECTIONS[num - 1];
      } else {
        matched = SECTIONS.find(([title]) => title.toLowerCase().includes(arg)) || null;
      }

      if (!matched) {
        text = `❌ *${arg}* എന്ന സ്വിച്ച് കണ്ടെത്തിയില്ല.\nലിസ്റ്റ് കാണാൻ \`rfk\` അടിക്കുക.`;
      } else {
        text = formatSectionBox(matched[0], matched[1], prefix);
      }
    }

    await sock.sendMessage(jid, { text }, { quoted: msg });
  }
);
