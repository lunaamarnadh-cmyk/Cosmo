'use strict';

const fs = require('fs');
const path = require('path');
const { Cosmo } = require('../lib');

function getCommandCount() {
  try {
    const pluginsDir = path.join(__dirname);
    const files = fs.readdirSync(pluginsDir).filter((f) => f.endsWith('.js'));
    let total = 0;
    for (const file of files) {
      const content = fs.readFileSync(path.join(pluginsDir, file), 'utf8');
      const matches = content.match(/Cosmo\s*\(/g);
      if (matches) total += matches.length;
    }
    return total || 257;
  } catch {
    return 257;
  }
}

function buildCompactMenu(ctx) {
  const cfg = ctx?.config || {};
  const botName = cfg.BOT_NAME || 'RFK BOT';
  const ownerName = cfg.BOT_OWNER || 'RFK MODS';
  const mode = String(cfg.MODE || 'private').toLowerCase();
  const rawPrefix = typeof cfg.PREFIX === 'string' ? cfg.PREFIX.trim() : '';
  const prefix = !rawPrefix || rawPrefix.toLowerCase() === 'none' ? '' : rawPrefix;
  const ramUsed = (process.memoryUsage().rss / 1024 / 1024).toFixed(0);
  const cmdCount = getCommandCount();

  return [
    '╭─〔 ☭ 𝐑𝐅𝐊 𝐁𝐎𝐓 ☭ 〕─',
    `│ *Owner:* ${ownerName} | *Mode:* ${mode}`,
    `│ *Cmds:* ${cmdCount} | *RAM:* ${ramUsed} MB`,
    `│ *Prefix:* ${prefix || 'NONE'}`,
    `│ ${prefix}menu · ${prefix}rfk · ${prefix}rmenu`,
    `│ ${prefix}ping · ${prefix}alive · ${prefix}owner`,
    `│ ${prefix}setmenusong · ${prefix}voicemail`,
    `╰─ ${botName}`,
  ].join('\n');
}

Cosmo(
  {
    pattern: '^(menu|rfk)$',
    fromMe: false,
    desc: 'Compact ☭ RFK BOT ☭ menu with command count',
    type: 'general',
  },
  async (ctx) => {
    const { sock, msg, jid } = ctx;
    const text = buildCompactMenu(ctx);
    await sock.sendMessage(jid, { text }, { quoted: msg });
  }
);
