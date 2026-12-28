const config = require('../config');

// Environment / config തലത്തിൽ പുതിയ പ്ലാറ്റ്ഫോം പേര് സെറ്റ് ചെയ്യാനുള്ള ഹെൽപ്പർ
const customPlatform =
  process.env.CUSTOM_PLATFORM ||
  config.CUSTOM_PLATFORM ||
  config.PLATFORM ||
  'RFK Cloud';

function formatPlatformMessage(senderName) {
  const botName = config.BOT_NAME || 'RFK COSMO';
  const ownerName = config.BOT_OWNER || 'RFK BOT MODS';
  return [
    `╭───『 *⚡ ${botName} SYSTEM* 』───╮`,
    `│ *User     :* ${senderName}`,
    `│ *Platform :* ${customPlatform}`,
    `│ *Owner    :* ${ownerName}`,
    `╰────────────────────────────╯`
  ].join('\n');
}

async function handlePlatformCmd(message) {
  const jid = message?.jid || message?.chat || message?.key?.remoteJid || '';
  if (!jid || jid === 'status@broadcast' || jid.endsWith('@newsletter')) return false;

  const senderName = message?.pushName || message?.senderName || 'RFK';
  const text = formatPlatformMessage(senderName);

  if (typeof message?.reply === 'function') {
    await message.reply(text);
    return true;
  }

  const sock = message?.sock || message?.client;
  if (sock && typeof sock.sendMessage === 'function') {
    await sock.sendMessage(jid, { text }, { quoted: message?.msg || message });
    return true;
  }

  return false;
}

Cosmo(
  {
    on: 'text',
    fromMe: false,
    dontAddCommandList: true
  },
  async (message) => {
    try {
      const body = String(
        message?.body ||
        message?.text ||
        message?.msg?.conversation ||
        message?.msg?.extendedTextMessage?.text ||
        ''
      ).trim();

      if (!/^[.!/#?]?platform$/i.test(body)) return false;
      return await handlePlatformCmd(message);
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
      const body = String(
        message?.body ||
        message?.text ||
        message?.msg?.conversation ||
        message?.msg?.extendedTextMessage?.text ||
        ''
      ).trim();

      if (!/^[.!/#?]?platform$/i.test(body)) return false;
      return await handlePlatformCmd(message);
    } catch (_) {
      return false;
    }
  }
);

module.exports = {
  command: ['platform'],
  pattern: 'platform',
  desc: 'Show custom platform info',
  category: 'core',
  execute: handlePlatformCmd,
  run: handlePlatformCmd
};
