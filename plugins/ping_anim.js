'use strict';

const { Cosmo } = require('../lib');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hookedSockets = new WeakSet();

function hookPingAnim(sock) {
  if (!sock || hookedSockets.has(sock) || typeof sock.sendMessage !== 'function') return;
  hookedSockets.add(sock);

  const origSend = sock.sendMessage.bind(sock);

  sock.sendMessage = async (jid, content, options) => {
    const text = String(content?.text || '');

    // Intercept built-in Latency response and run clean animation (no audio)
    if (text.includes('Latency:') && !content._rfkHandled) {
      const latencyMatch = text.match(/Latency:\s*([0-9]+\s*ms)/i);
      const latStr = latencyMatch ? latencyMatch[1] : '12ms';

      const frames = [
        `☭ *RFK BOT* ☭\n⚡ _Checking speed..._ [▰▱▱▱▱] 20%`,
        `☭ *RFK BOT* ☭\n⚡ _Checking speed..._ [▰▰▱▱▱] 45%`,
        `☭ *RFK BOT* ☭\n⚡ _Checking speed..._ [▰▰▰▰▱] 80%`,
        `☭ *RFK BOT* ☭\n⚡ *Latency:* _${latStr}_`,
      ];

      const animMsg = await origSend(jid, { text: frames[0], _rfkHandled: true }, options);

      if (animMsg && animMsg.key) {
        for (let i = 1; i < frames.length; i++) {
          await sleep(280);
          try {
            await origSend(jid, {
              text: frames[i],
              edit: animMsg.key,
              _rfkHandled: true,
            });
          } catch (_) {
            break;
          }
        }
      }

      return animMsg;
    }

    return await origSend(jid, content, options);
  };
}

Cosmo({ on: 'ready' }, (sock) => hookPingAnim(sock));
