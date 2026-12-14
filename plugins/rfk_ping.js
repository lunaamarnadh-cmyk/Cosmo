'use strict';

const { Cosmo } = require('../lib');

const hooked = new WeakSet();

function hookSimpleRfkPing(sock) {
  if (!sock || hooked.has(sock) || typeof sock.sendMessage !== 'function') return;
  hooked.add(sock);

  const origSend = sock.sendMessage.bind(sock);
  sock.sendMessage = async (jid, content, options) => {
    // 1. Block the initial dummy "_" or "Cosmo!" message completely so "You deleted this message" never appears
    if (
      content &&
      !content.edit &&
      typeof content.text === 'string' &&
      /^[_.\s]*$|^(pinging\.{0,3}|cosmo!?|testing\.{0,3})$/i.test(content.text.trim())
    ) {
      return {
        key: { remoteJid: jid, fromMe: true, id: 'RFK_SKIP_' + Date.now() },
        message: { extendedTextMessage: { text: content.text } },
      };
    }

    // 2. Replace the edited Latency message with a clean, simple single-line RFK message (no "Edited" tag)
    if (content && content.edit && typeof content.text === 'string' && /latency/i.test(content.text)) {
      const msMatch = content.text.match(/(\d+(?:\.\d+)?)\s*ms/i);
      const ms = msMatch ? msMatch[1] : '1';
      return await origSend(jid, { text: `☭ *RFK BOT* ☭\n⚡ *Latency:* _${ms}ms_` }, options);
    }

    return await origSend(jid, content, options);
  };
}

// Hook both on ready and on every incoming message so it works 100% reliably
Cosmo({ on: 'ready' }, (sock) => hookSimpleRfkPing(sock));
Cosmo({ on: 'text', dontAddCommandList: true }, async (ctx) => {
  if (ctx && ctx.sock) hookSimpleRfkPing(ctx.sock);
});
