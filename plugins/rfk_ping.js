'use strict';

const { Cosmo } = require('../lib');

const hooked = new WeakSet();

function hookPerfectRfkPing(sock) {
  if (!sock || hooked.has(sock) || typeof sock.sendMessage !== 'function') return;
  hooked.add(sock);

  const origSend = sock.sendMessage.bind(sock);
  sock.sendMessage = async (jid, content, options) => {
    // 1. Intercept the initial dummy ping message ("Pinging..." / "Cosmo!" / ".") and skip sending it
    if (
      content &&
      !content.edit &&
      typeof content.text === 'string' &&
      /^(\.|pinging\.{0,3}|cosmo!?|testing\.{0,3})$/i.test(content.text.trim())
    ) {
      return {
        key: { remoteJid: jid, fromMe: true, id: 'RFK_SKIP_' + Date.now() },
        message: { extendedTextMessage: { text: content.text } },
      };
    }

    // 2. Intercept the final Latency edit and send a clean, brand-new message with RFK Hammer & Sickle
    if (content && content.edit && typeof content.text === 'string' && /latency/i.test(content.text)) {
      const msMatch = content.text.match(/(\d+(?:\.\d+)?)\s*ms/i);
      const ms = msMatch ? msMatch[1] : '1';
      const rfkText = `╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n┃ ⚡ *Latency:* _${ms}ms_\n╰━━━━━━━━━━━━━━━━━━╯`;
      return await origSend(jid, { text: rfkText }, options);
    }

    return await origSend(jid, content, options);
  };
}

Cosmo({ on: 'ready' }, (sock) => hookPerfectRfkPing(sock));
