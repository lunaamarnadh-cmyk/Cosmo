const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

const DEFAULT_SONGS = [
  'https://url.aswinsparky.qzz.io/YoU1IP.mp3',
  'https://litter.catbox.moe/9j4prm.mpeg'
];

function fetchBuffer(urlStr, redirectCount = 0) {
  return new Promise((resolve, reject) => {
    if (redirectCount > 5) {
      return reject(new Error('Too many redirects'));
    }

    const parsed = new URL(urlStr);
    const client = parsed.protocol === 'http:' ? http : https;

    const req = client.get(
      urlStr,
      {
        family: 4,
        timeout: 25000,
        headers: {
          'User-Agent': 'Mozilla/5.0'
        }
      },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          const nextUrl = new URL(res.headers.location, urlStr).toString();
          return fetchBuffer(nextUrl, redirectCount + 1).then(resolve).catch(reject);
        }
        if (res.statusCode < 200 || res.statusCode >= 300) {
          return reject(new Error(`Audio HTTP ${res.statusCode}`));
        }
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => resolve(Buffer.concat(chunks)));
      }
    );

    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Audio download timeout'));
    });
    req.on('error', (err) => reject(err));
  });
}

function getMimetypeFromUrl(urlStr) {
  const clean = (urlStr || '').split('?')[0].toLowerCase();
  if (clean.endsWith('.mpeg') || clean.endsWith('.mpg')) return 'audio/mpeg';
  if (clean.endsWith('.ogg') || clean.endsWith('.opus')) return 'audio/ogg; codecs=opus';
  if (clean.endsWith('.m4a')) return 'audio/mp4';
  return 'audio/mpeg';
}

async function getSongAudio(argText) {
  const localAudioPath = path.join(process.cwd(), 'media', 'ping-song.mp3');
  if (fs.existsSync(localAudioPath)) {
    return {
      buffer: fs.readFileSync(localAudioPath),
      mimetype: 'audio/mpeg',
      source: 'local'
    };
  }

  const trimmed = (argText || '').trim().toLowerCase();
  const envUrl = (process.env.PING_SONG_URL || '').trim();

  const orderedUrls = [];
  if (trimmed === '2' || trimmed === 'second' || trimmed === 'alt') {
    orderedUrls.push(DEFAULT_SONGS[1], DEFAULT_SONGS[0]);
  } else {
    if (envUrl) orderedUrls.push(envUrl);
    for (const u of DEFAULT_SONGS) {
      if (!orderedUrls.includes(u)) orderedUrls.push(u);
    }
  }

  let lastErr = null;
  for (const url of orderedUrls) {
    try {
      const buf = await fetchBuffer(url);
      if (buf && buf.length > 0) {
        return {
          buffer: buf,
          mimetype: getMimetypeFromUrl(url),
          source: url
        };
      }
    } catch (err) {
      lastErr = err;
    }
  }

  throw lastErr || new Error('No audio available');
}

async function sendText(message, text) {
  if (typeof message.reply === 'function') {
    return await message.reply(text);
  }
  const jid = message.jid || message.chat || message.key?.remoteJid;
  if (message.sock && typeof message.sock.sendMessage === 'function' && jid) {
    return await message.sock.sendMessage(jid, { text }, { quoted: message.msg || message });
  }
}

Cosmo(
  {
    pattern: 'ping',
    fromMe: false,
    desc: 'Ping speed test with a song/audio response',
    type: 'tools'
  },
  async (message, match) => {
    const start = Date.now();
    try {
      const sock = message.sock || message.client;
      const jid = message.jid || message.chat || message.key?.remoteJid;
      const speed = Date.now() - start;

      await sendText(
        message,
        `🏓 *PONG!*\n⚡ *Speed:* ${speed} ms\n🎶 പാട്ട് അയക്കുന്നു...`
      );

      const audioData = await getSongAudio(match);
      if (audioData?.buffer && sock && typeof sock.sendMessage === 'function' && jid) {
        await sock.sendMessage(
          jid,
          {
            audio: audioData.buffer,
            mimetype: audioData.mimetype,
            ptt: false
          },
          { quoted: message.msg || message }
        );
      } else {
        await sendText(message, '❌ ഓഡിയോ അയക്കാൻ കഴിഞ്ഞില്ല.');
      }
    } catch (err) {
      await sendText(message, `❌ Ping Song Error: ${err.message || err}`);
    }
  }
);
