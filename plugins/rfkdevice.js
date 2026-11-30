function guessDeviceFromId(msgId) {
  if (!msgId || typeof msgId !== 'string') return 'Unknown';
  if (msgId.startsWith('3EB0')) return 'iOS / WhatsApp Web / Baileys Bot';
  if (/^[A-F0-9]{20,}$/i.test(msgId)) return 'WhatsApp Web / Desktop / Bot';
  if (/^[A-Z0-9]{10,16}$/.test(msgId)) return 'Android / Mobile';
  return 'Standard WhatsApp Client';
}

async function checkDevice(message) {
  const jid = message?.jid || message?.chat || message?.key?.remoteJid || '';
  if (!jid || jid === 'status@broadcast' || jid.endsWith('@newsletter')) return false;

  const quotedMsg =
    message?.msg?.message?.extendedTextMessage?.contextInfo?.quotedMessage ||
    message?.quoted ||
    null;

  const stanzaId =
    message?.msg?.message?.extendedTextMessage?.contextInfo?.stanzaId ||
    message?.key?.id ||
    'N/A';

  const sender =
    message?.msg?.message?.extendedTextMessage?.contextInfo?.participant ||
    message?.participant ||
    message?.sender ||
    message?.key?.participant ||
    message?.from ||
    'Unknown';

  const deviceHint = guessDeviceFromId(stanzaId);

  const text = [
    `╭───『 *📱 DEVICE INFO* 』───╮`,
    `│ *Sender :* ${sender}`,
    `│ *Msg ID :* ${stanzaId}`,
    `│ *Hint   :* ${deviceHint}`,
    `│ *Note   :* Exact phone model is hidden by WhatsApp`,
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
    return await checkDevice(message);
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
    return await checkDevice(message);
  }
);
