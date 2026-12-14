'use strict';

const { Cosmo } = require('../lib');

const hooked = new WeakSet();

function hookNoEditPing(sock) {
  if (!sock || hooked.has(sock) || typeof sock.sendMessage !== 'function') return;
  hooked.add(sock);

  const origSend = sock.sendMessage.bind(sock);
  sock.sendMessage = async (jid, content, options) => {
    if (content && content.edit && typeof content.text === 'string' && content.text.includes('Latency:')) {
      try {
        await origSend(jid, { delete: content.edit });
      } catch (_) {}
      const cleanText = content.text.replace(/\*?Cosmo!\*?\s*/gi, '').trim();
      return await origSend(jid, { text: cleanText }, options);
    }
    return await origSend(jid, content, options);
  };
}

Cosmo({ on: 'ready' }, (sock) => hookNoEditPing(sock));
