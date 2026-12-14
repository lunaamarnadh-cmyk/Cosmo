
'use strict';

const os = require('os');
const config = require('../../config');

// Track the last viewed menu page per chat for the "next" command
const lastPageMap = new Map();

/**
 * Format process uptime into human-readable hours, minutes, and seconds
 */
function formatUptime(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  return `${h}h ${m}m ${s}s`;
}

/**
 * Extract and group all registered bot commands by category
 */
function getGroupedCommands(commandsList) {
  const catMap = {};
  const list = Array.isArray(commandsList) ? commandsList : [];

  for (const cmd of list) {
    if (!cmd || cmd.dontAddCommandList || !cmd.pattern) continue;

    // Clean regex patterns (e.g., "^menu ?(.*)" -> "menu")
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
 * Main menu handler exported for lib/handlers/menu.js
 */
async function menu(options = {}) {
  try {
    const sock = options.sock || options.client || options.conn;
    const msg = options.msg || options.message || options.m;
    const chatId = options.jid || options.chat || msg?.jid || msg?.chat || msg?.key?.remoteJid;

    if (!sock || !chatId) return;

    // Load commands dynamically from lib if not passed in options
    let commandsList = options.plugins || options.commands;
    if (!Array.isArray(commandsList)) {
      try {
        const lib = require('../index');
        commandsList = lib.commands || [];
      } catch (_) {
        commandsList = [];
      }
    }

    const categories = getGroupedCommands(commandsList);
    const botName = 'RFK BOT';
    const ownerName = 'RFK MODS';
    const rawPrefix = typeof config.PREFIX === 'string' ? config.PREFIX : '';
    const isNonePrefix = !rawPrefix || rawPrefix.trim().toLowerCase() === 'none';
    const displayPrefix = isNonePrefix ? 'NONE' : rawPrefix.trim();
    const cmdPrefix = isNonePrefix ? '' : rawPrefix.trim();
    const mode = (process.env.MODE || config.MODE || 'PRIVATE').toUpperCase();

    // Parse requested page or "all" from user text
    const rawText = (
      options.text ||
      options.match ||
      options.body ||
      msg?.body ||
      msg?.text ||
      ''
    )
      .toString()
      .trim()
      .toLowerCase();

    const arg = rawText.replace(/^[.!#\/]?(menu|help|list)\s*/i, '').trim();

    const usedRam = ((os.totalmem() - os.freemem()) / 1024 / 1024 / 1024).toFixed(2);
    const totalRam = (os.totalmem() / 1024 / 1024 / 1024).toFixed(2);
    const uptime = formatUptime(process.uptime());

    // Handle "menu all" request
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

      fullText += `> *Powered by ${botName}*`;
      return await sock.sendMessage(chatId, { text: fullText }, { quoted: msg });
    }

    // Pagination logic (3 categories per page)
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
      `> *Powered by ${botName}*`,
    ].join('\n');

    return await sock.sendMessage(chatId, { text }, { quoted: msg });
  } catch (err) {
    console.error('[RK BOT MENU ERROR]', err);
  }
}

module.exports = menu;
module.exports.menu = menu;
module.exports.default = menu;
