const config = require('../config');

function guessDeviceFromId(msgId) {
  if (!msgId || typeof msgId !== 'string') return 'Unknown';
  if (msgId.startsWith('3EB0')) return 'iOS / WhatsApp Web / Baileys Bot';
  if (/^[A-F0-9]{20,}$/i.test(msgId)) return 'WhatsApp Web / Desktop / Bot';
  if (/^[A-Z0-9]{10,16}$/.test(msgId)) return 'Android / Mobile';
  return 'Standard WhatsApp Client';
}

async function replyDeviceInfo(message) {
  const jid = message?.jid || message?.chat || message?.key?.remoteJid || '';
  if (!jid || jid === 'status@broadcast' || jid.endsWith('@newsletter')) return false;

  const quotedStanza =
    message?.msg?.message?.extendedTextMessage?.contextInfo?.stanzaId ||
    message?.quoted?.key?.id ||
    message?.reply_message?.key?.id ||
    message?.key?.id ||
    'N/A';

  const quotedSender =
    message?.msg?.message?.extendedTextMessage?.contextInfo?.participant ||
    message?.quoted?.participant ||
    message?.reply_message?.sender ||
    message?.participant ||
    message?.sender ||
    message?.jid ||
    'Unknown';

  const hint = guessDeviceFromId(quotedStanza);
  const text = [
    `╭───『 *📱 DEVICE INFO* 』───╮`,
    `│ *Sender :* ${quotedSender}`,
    `│ *Msg ID :* ${quotedStanza}`,
    `│ *Hint   :* ${hint}`,
    `│ *Note   :* Exact model is hidden by WhatsApp`,
    `╰───────────────────────────╯`
  ].join('\n');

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

if (typeof Cosmo === 'function') {
  Cosmo(
    {
      on: 'text',
      fromMe: false,
      dontAddCommandList: true
    },
    async (message) => {
      const body = String(
        message?.body ||
        message?.text ||
        message?.msg?.conversation ||
        message?.msg?.extendedTextMessage?.text ||
        ''
      ).trim();

      if (!/^[.!/#?]?device$/i.test(body)) return false;
      return await replyDeviceInfo(message);
    }
  );

  Cosmo(
    {
      on: 'text',
      fromMe: true,
      dontAddCommandList: true
    },
    async (message) => {
      const body = String(
        message?.body ||
        message?.text ||
        message?.msg?.conversation ||
        message?.msg?.extendedTextMessage?.text ||
        ''
      ).trim();

      if (!/^[.!/#?]?device$/i.test(body)) return false;
      return await replyDeviceInfo(message);
    }
  );
}

module.exports = {
  command: ['device'],
  pattern: 'device',
  desc: 'Check message device hint',
  category: 'core',
  execute: replyDeviceInfo,
  run: replyDeviceInfo
};
