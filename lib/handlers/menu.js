
'use strict';

const os = require('os');
const config = require('../../config');

// Track the last viewed menu page per chat for "next" / "prev" commands
const lastPageMap = new Map();

/**
 * Formats process uptime into hours, minutes, and seconds.
 */
function formatUptime(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  return `${h}h ${m}m ${s}s`;
}

/**
 * Parses MENU_INFO / MENU_DATA environment variable while defaulting to RFK BOT.
 */
function parseData(raw, defaults = {}) {
  const res = {
    name: defaults.name || 'RFK BOT',
    owner: defaults.owner || 'RFK MODS',
    url: defaults.url || '',
  };
  if (!raw || !String(raw).trim()) return res;
  const str = String(raw).trim();
  if (/^(https?:\/\/|(image|video|gif|sticker):|\.{0,2}\/)/i.test(str)) {
    res.url = str;
    return res;
  }
  const parts = str.split(',').map((s) => s.trim());
  if (parts[0]) res.name = parts[0];
  if (parts[1]) res.owner = parts[1];
  if (parts[2]) res.url = parts[2];
  return res;
}

/**
 * Groups available bot commands cleanly by category.
 */
function getGroupedCommands(plugins) {
  const catMap = {};
  const list = Array.isArray(plugins) ? plugins : [];

  for (const cmd of list) {
    if (!cmd || cmd.dontAddCommandList || !cmd.pattern) continue;

    const cleanName = String(cmd.pattern)
      .replace(/^\^/, '')
      .replace(/\?\(\.\*\).*$/, '')
      .replace(/\(\.\*\).*$/, '')
      .replace(/[\^\$\(\)\[\]\?\*\+\\]/g, '')
      .trim()
      .split('|')[0];

    if (!cleanName || cleanName.length > 25) continue;

    const category = (cmd.type || 'GENERAL').toUpperCase();
    if (!catMap[category]) catMap[category] = new Set();
    catMap[category].add(cleanName.toUpperCase());
  }

  return Object.keys(catMap)
    .sort()
    .map((cat) => ({
      name: cat,
      cmds: Array.from(catMap[cat]).sort(),
    }));
}

/**
 * Builds the paginated menu text for RFK BOT.
 */
function buildMenu(options = {}) {
  const {
    plugins = [],
    botName = 'RFK BOT',
    ownerName = 'RFK MODS',
    prefix = '',
    chatId = 'default',
    rawText = '',
  } = options;

  const categories = getGroupedCommands(plugins);
  const rawPrefix = typeof prefix === 'string' ? prefix : '';
  const isNonePrefix = !rawPrefix || rawPrefix.trim().toLowerCase() === 'none';
  const displayPrefix = isNonePrefix ? 'NONE' : rawPrefix.trim();
  const cmdPrefix = isNonePrefix ? '' : rawPrefix.trim();
  const mode = (process.env.MODE || config.MODE || 'PRIVATE').toUpperCase();

  const arg = String(rawText || '')
    .trim()
    .toLowerCase()
    .replace(/^[.!#\/]?(menu|help|list)\s*/i, '')
    .trim();

  const usedRam = ((os.totalmem() - os.freemem()) / 1024 / 1024 / 1024).toFixed(2);
  const totalRam = (os.totalmem() / 1024 / 1024 / 1024).toFixed(2);
  const uptime = formatUptime(process.uptime());

  if (arg === 'all') {
    let fullText = [
      `╭━━━〔 ⚡ *${botName} - FULL MENU* ⚡ 〕━━━╮`,
      `┃ 👑 *Owner*   : ${ownerName}`,
      `┃ ⚙️ *Mode*    : ${mode}`,
      `┃ 🔣 *Prefix*  : ${displayPrefix}`,
      `┃ ⏱️ *Uptime*  : ${uptime}`,
      `┃ 💾 *RAM*     : ${usedRam}GB / ${totalRam}GB`,
      `╰━━━━━━━━━━━━━━━━━━━━━╯`,
      ``,
    ].join('\n');

    for (const cat of categories) {
      fullText += `╭──〔 📌 *${cat.name}* 〕──╮\n`;
      for (const c of cat.cmds) {
        fullText += `┃ ▸ ${cmdPrefix}${c}\n`;
      }
      fullText += `╰──────────────────╯\n\n`;
    }

    fullText += `> *${botName}*`;
    return fullText;
  }

  const CATS_PER_PAGE = 3;
  const totalPages = Math.max(1, Math.ceil(categories.length / CATS_PER_PAGE));

  let page = 1;
  if (arg === 'next') {
    page = (lastPageMap.get(chatId) || 1) + 1;
  } else if (arg === 'prev' || arg === 'back') {
    page = (lastPageMap.get(chatId) || 1) - 1;
  } else if (arg) {
    const parsed = parseInt(arg, 10);
    if (!isNaN(parsed)) page = parsed;
  }

  if (page < 1) page = totalPages;
  if (page > totalPages) page = 1;
  lastPageMap.set(chatId, page);

  const startIdx = (page - 1) * CATS_PER_PAGE;
  const pageCats = categories.slice(startIdx, startIdx + CATS_PER_PAGE);

  let text = [
    `╭━━━〔 ⚡ *${botName}* ⚡ 〕━━━╮`,
    `┃ 👑 *Owner*   : ${ownerName}`,
    `┃ 📄 *Page*    : ${page} / ${totalPages}`,
    `┃ ⚙️ *Mode*    : ${mode}`,
    `┃ 🔣 *Prefix*  : ${displayPrefix}`,
    `┃ ⏱️ *Uptime*  : ${uptime}`,
    `┃ 💾 *RAM*     : ${usedRam}GB / ${totalRam}GB`,
    `╰━━━━━━━━━━━━━━━━━━╯`,
    ``,
  ].join('\n');

  if (pageCats.length === 0) {
    text += `┃ ▸ ${cmdPrefix}MENU\n┃ ▸ ${cmdPrefix}PING\n┃ ▸ ${cmdPrefix}ALIVE\n┃ ▸ ${cmdPrefix}ANTIDELETE\n\n`;
  } else {
    for (const cat of pageCats) {
      text += `╭──〔 📌 *${cat.name}* 〕──╮\n`;
      for (const c of cat.cmds) {
        text += `┃ ▸ ${cmdPrefix}${c}\n`;
      }
      text += `╰──────────────────╯\n\n`;
    }
  }

  const nextPage = page < totalPages ? page + 1 : 1;
  text += [
    `📖 *Change Page:* Type *${cmdPrefix}menu ${nextPage}* (or *${cmdPrefix}menu next*)`,
    `📑 *Full List:* Type *${cmdPrefix}menu all*`,
    `> *${botName}*`,
  ].join('\n');

  return text;
}

/**
 * Sends menu text with optional image or video media attachment.
 */
async function sendInteractiveMenu(sock, chatId, quoted, text, mediaUrl) {
  if (!sock || !chatId) return;
  const qOpt = quoted ? { quoted } : {};

  if (mediaUrl && /^https?:\/\//i.test(mediaUrl)) {
    const isVideo = /\.(mp4|mkv|webm|mov)(\?|$)/i.test(mediaUrl);
    try {
      if (isVideo) {
        return await sock.sendMessage(chatId, { video: { url: mediaUrl }, caption: text }, qOpt);
      }
      return await sock.sendMessage(chatId, { image: { url: mediaUrl }, caption: text }, qOpt);
    } catch (_) {
      // Fallback to plain text if media URL fails
    }
  }

  return await sock.sendMessage(chatId, { text }, qOpt);
}

/**
 * Main menu handler supporting both (ctx, sock) and (sock, m, options) call signatures.
 */
async function sendMenu(arg1 = {}, arg2, arg3 = {}) {
  let sock = arg2 || arg1.sock || arg1.client;
  let ctx = arg1;

  // Support (sock, m, options) signature used by core event handlers
  if (arg1 && typeof arg1.sendMessage === 'function' && arg2) {
    sock = arg1;
    ctx = { ...arg3, ...arg2 };
  }

  const chatId = ctx.jid || ctx.chat || ctx.key?.remoteJid;
  if (!sock || !chatId) return;

  let plugins = ctx.plugins || ctx.commands;
  if (!Array.isArray(plugins)) {
    try {
      plugins = require('../index').commands || [];
    } catch (_) {
      plugins = [];
    }
  }

  const info = parseData(process.env.MENU_INFO || process.env.MENU_DATA, {
    name: 'RFK BOT',
    owner: 'RFK MODS',
    url: '',
  });

  const rawText =
    ctx.body ||
    ctx.text ||
    ctx.match ||
    ctx.msg?.message?.conversation ||
    ctx.msg?.message?.extendedTextMessage?.text ||
    '';
  const prefix = ctx.prefix !== undefined ? ctx.prefix : config.PREFIX || '';

  const menuText = buildMenu({
    plugins,
    botName: 'RFK BOT',
    ownerName: 'RFK MODS',
    prefix,
    chatId,
    rawText,
  });

  return await sendInteractiveMenu(sock, chatId, ctx.msg || ctx, menuText, info.url);
}

const replyMenu = sendMenu;

module.exports = {
  parseData,
  buildMenu,
  sendInteractiveMenu,
  sendMenu,
  replyMenu,
};
