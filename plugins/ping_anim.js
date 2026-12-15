'use strict';

const { Cosmo } = require('../lib');

const PING_SONG_URL = 'https://cosmo-uploader.onrender.com/dl/ZWRY-JPDb2KE';
const hookedSockets = new WeakSet();

async function fetchAudioBuffer(url) {
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const arr = await res.arrayBuffer();
  return Buffer.from(arr);
}

function hookPingWithAudioNoEdit(sock) {
  if (!sock || hookedSockets.has(sock) || typeof sock.sendMessage !== 'function') return;
  hookedSockets.add(sock);

  const origSend = sock.sendMessage.bind(sock);

  sock.sendMessage = async (jid, content, options) => {
    const text = String(content?.text || '');

    // Intercept built-in Latency response: no edit (so "Edited" never appears) + send audio
    if (text.includes('Latency:') && !content._rfkHandled) {
      const latencyMatch = text.match(/Latency:\s*([0-9]+\s*ms)/i);
      const latStr = latencyMatch ? latencyMatch[1] : '12ms';

      const sentMsg = await origSend(
        jid,
        {
          text: `☭ *RFK BOT* ☭\n⚡ *Latency:* _${latStr}_`,
          _rfkHandled: true,
        },
        options
      );

      // Send Ping Audio right below it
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
            sentMsg ? { quoted: sentMsg } : options
          );
        } catch (err) {
          console.error('Ping Audio Error:', err.message);
        }
      }

      return sentMsg;
    }

    return await origSend(jid, content, options);
  };
}

Cosmo({ on: 'ready' }, (sock) => hookPingWithAudioNoEdit(sock));
