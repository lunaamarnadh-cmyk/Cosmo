'use strict';

const { Cosmo } = require('../lib');

const PING_SONG_URL = 'https://cosmo-uploader.onrender.com/dl/ZWRY-JPDb2KE';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hookedSockets = new WeakSet();

async function fetchAudioBuffer(url) {
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const arr = await res.arrayBuffer();
  return Buffer.from(arr);
}

function hookPingAndAudio(sock) {
  if (!sock || hookedSockets.has(sock) || typeof sock.sendMessage !== 'function') return;
  hookedSockets.add(sock);

  const origSend = sock.sendMessage.bind(sock);

  sock.sendMessage = async (jid, content, options) => {
    const text = String(content?.text || '');

    // Intercept the built-in Latency response from ping command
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

      // Download audio as Buffer so cosmo-uploader always plays reliably
      const songUrl = (process.env.PING_SONG || PING_SONG_URL).trim();
      if (songUrl && /^https?:\/\//i.test(songUrl)) {
        try {
          const audioBuf = await fetchAudioBuffer(songUrl);
          await origSend(
            jid,
            {
              audio: audioBuf,
              mimetype: 'audio/mp4',
              ptt: false,
              _rfkHandled: true,
            },
            animMsg ? { quoted: animMsg } : options
          );
        } catch (err) {
          console.error('Ping Audio Error:', err.message);
        }
      }

      return animMsg;
    }

    return await origSend(jid, content, options);
  };
}

Cosmo({ on: 'ready' }, (sock) => hookPingAndAudio(sock));
