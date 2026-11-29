const config = require('../config');
const lib = require('../lib/');

function buildStyleMenu(senderName) {
  const ownerName = config.BOT_OWNER || 'RFK BOT MODS';
  const botName = config.BOT_NAME || 'RFK COSMO';
  return [
    `╭───『 *⚡ ${botName} MENU* 』───╮`,
    `│ *User  :* ${senderName}`,
    `│ *Owner :* ${ownerName}`,
    `╰─────────────────────────╯`,
    ``,
    `💬 *Comment*`,
    `• comment <text>`,
    ``,
    `📢 *Tag All*`,
    `• tagall <message>`,
    ``,
    `📍 *Location*`,
    `• Share Location / Live Location`,
    ``,
    `— *${ownerName}*`
  ].join('\n');
}

async function sendStyleMenu(message, sock, chatId) {
  const targetChat = chatId || message?.jid || message?.chat || message?.key?.remoteJid;
  const client = sock || message?.sock || message?.client;
  const senderName = message?.pushName || message?.senderName || 'RFK';
  const menuText = buildStyleMenu(senderName);

  if (typeof message?.reply === 'function') {
    return await message.reply(menuText);
  }
  if (client && typeof client.sendMessage === 'function' && targetChat) {
    return await client.sendMessage(targetChat, { text: menuText }, { quoted: message?.msg || message });
  }
}

Cosmo(
  {
    on: 'text',
    fromMe: false,
    dontAddCommandList: true
  },
  async (message) => {
    try {
      const jid = message.jid || message.chat || message.key?.remoteJid || '';
      if (!jid || jid === 'status@broadcast' || jid.endsWith('@newsletter')) return false;

      const body = (message.body || message.text || '').trim();
      if (!/^(?:⚡\s*)?menu$/i.test(body)) return false;

      await sendStyleMenu(message);
      return true;
    } catch (_) {
      return false;
    }
  }
);

Cosmo(
  {
    on: 'text',
    fromMe: true,
    dontAddCommandList: true
  },
  async (message) => {
    try {
      const jid = message.jid || message.chat || message.key?.remoteJid || '';
      if (!jid || jid === 'status@broadcast' || jid.endsWith('@newsletter')) return false;

      const body = (message.body || message.text || '').trim();
      if (!/^(?:⚡\s*)?menu$/i.test(body)) return false;

      await sendStyleMenu(message);
      return true;
    } catch (_) {
      return false;
    }
  }
);

module.exports = {
  command: ['⚡menu', 'rfkmenu'],
  pattern: '⚡menu',
  desc: 'Send custom RFK style menu',
  category: 'core',
  execute: sendStyleMenu,
  run: sendStyleMenu,
  on: sendStyleMenu
};
