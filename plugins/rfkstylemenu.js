const lib = require('../lib/');

async function sendMenuText(message, text) {
  if (typeof message.reply === 'function') {
    return await message.reply(text);
  }
  const jid = message.jid || message.chat || message.key?.remoteJid;
  const sock = message.sock || message.client;
  if (sock && typeof sock.sendMessage === 'function' && jid) {
    return await sock.sendMessage(jid, { text }, { quoted: message.msg || message });
  }
}

function buildCustomMenu(senderName) {
  return (
    `╭───『 *⚡ RFK COSMO MENU* 』───╮\n` +
    `│ *User:* ${senderName}\n` +
    `│ *Style:* Custom Prefix-Free\n` +
    `╰─────────────────────────╯\n\n` +
    `💬 *Comment*\n` +
    `• comment <text>\n\n` +
    `📢 *Tag All*\n` +
    `• tagall <message>\n\n` +
    `📍 *Location*\n` +
    `• Share Location / Live Location\n\n` +
    `🎵 *Media & YT*\n` +
    `• .yta <query/url> | .ytv <query/url>\n` +
    `• .play <query/url> | .yts <query/url>\n\n` +
    `— *RFK BOT MODS*`
  );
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
      if (!/^menu$/i.test(body)) return false;

      const senderName = message.pushName || message.senderName || 'User';
      await sendMenuText(message, buildCustomMenu(senderName));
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
      if (!/^menu$/i.test(body)) return false;

      const senderName = message.pushName || message.senderName || 'RFK';
      await sendMenuText(message, buildCustomMenu(senderName));
      return true;
    } catch (_) {
      return false;
    }
  }
);
