const https = require('https');

function postJson(urlStr, payload, apiKey) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(urlStr);
    const body = JSON.stringify(payload);
    const headers = {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(body),
      'User-Agent': 'RFK-BOT-MODS-Song'
    };
    if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;

    const req = https.request(
      {
        protocol: parsed.protocol,
        hostname: parsed.hostname,
        port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
        path: parsed.pathname + parsed.search,
        method: 'POST',
        family: 4,
        timeout: 25000,
        headers
      },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            try {
              resolve(JSON.parse(data));
            } catch (_) {
              resolve({ raw: data });
            }
          } else {
            reject(new Error(`Song API HTTP ${res.statusCode}`));
          }
        });
      }
    );
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Song API timeout'));
    });
    req.on('error', (err) => reject(err));
    req.write(body);
    req.end();
  });
}

function fetchBuffer(urlStr) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      urlStr,
      { family: 4, timeout: 25000, headers: { 'User-Agent': 'Mozilla/5.0' } },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          return fetchBuffer(res.headers.location).then(resolve).catch(reject);
        }
        if (res.statusCode < 200 || res.statusCode >= 300) {
          return reject(new Error(`Audio download HTTP ${res.statusCode}`));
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

function buildNameSongLyrics(name) {
  return (
    `🎵 *${name} — Special Song*\n\n` +
    `കാറ്റിൽ പറന്നു വരും ഈണമായ്,\n` +
    `${name} എന്നൊരു പേരുമായ്...\n` +
    `നെഞ്ചിൽ വിരിഞ്ഞൊരു സ്വപ്നമായ്,\n` +
    `${name} കൂടെയുണ്ടെങ്കിൽ എല്ലാം സുന്ദരമായ്!\n\n` +
    `— *RFK BOT MODS*`
  );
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
    pattern: 'song',
    fromMe: false,
    desc: 'Generate a custom song with a given name',
    type: 'tools'
  },
  async (message, match) => {
    try {
      const sock = message.sock || message.client;
      const jid = message.jid || message.chat || message.key?.remoteJid;
      const name = (match || '').trim();

      if (!name) {
        await sendText(
          message,
          'പാട്ടിൽ ചേർക്കേണ്ട പേര് നൽകുക.\n\n*ഉദാഹരണം:*\n• *.song അനന്തു*'
        );
        return;
      }

      const apiUrl = (process.env.SONG_API_URL || '').trim();
      const apiKey = (process.env.SONG_API_KEY || '').trim();

      if (apiUrl && sock && typeof sock.sendMessage === 'function' && jid) {
        await sendText(message, `🎶 *${name}* എന്ന പേരിൽ പാട്ട് തയ്യാറാക്കുന്നു...`);
        const res = await postJson(apiUrl, { name, prompt: `Song featuring the name ${name}` }, apiKey);
        const audioUrl = res.audio_url || res.url || res.data?.url;
        if (audioUrl) {
          const audioBuf = await fetchBuffer(audioUrl);
          await sock.sendMessage(
            jid,
            {
              audio: audioBuf,
              mimetype: 'audio/mpeg',
              ptt: false
            },
            { quoted: message.msg || message }
          );
          return;
        }
      }

      await sendText(
        message,
        `${buildNameSongLyrics(name)}\n\nℹ️ *ശ്രദ്ധിക്കുക:* ഓഡിയോ ഫയൽ നേരിട്ട് ജനറേറ്റ് ചെയ്യാൻ *SONG_API_URL* (കൂടാതെ ആവശ്യമെങ്കിൽ *SONG_API_KEY*) Render Environment-ൽ സെറ്റ് ചെയ്യണം.`
      );
    } catch (err) {
      await sendText(message, `❌ Song Error: ${err.message || err}`);
    }
  }
);
