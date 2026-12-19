'use strict';

const { Cosmo } = require('../lib');

const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

function extractPrompt(match, quotedText) {
  const arg = String(match?.[1] || '').trim();
  if (arg) return arg;
  if (quotedText && String(quotedText).trim()) return String(quotedText).trim();
  return 'ഇത് എന്താണെന്ന് ലളിതമായി മലയാളത്തിൽ പറഞ്ഞു തരൂ.';
}

async function getImageBuffer(ctx) {
  const { msg, sock } = ctx;
  const quoted = msg?.message?.extendedTextMessage?.contextInfo?.quotedMessage;
  const imgMsg = msg?.message?.imageMessage || quoted?.imageMessage;
  if (!imgMsg) return null;

  const targetMsg = msg?.message?.imageMessage
    ? msg
    : {
        key: {
          remoteJid: msg.key.remoteJid,
          id: msg.message.extendedTextMessage.contextInfo.stanzaId,
          participant: msg.message.extendedTextMessage.contextInfo.participant,
        },
        message: quoted,
      };

  const stream = await sock.downloadMediaMessage(targetMsg, 'buffer');
  if (Buffer.isBuffer(stream)) return stream;

  const chunks = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}

Cosmo(
  {
    pattern: 'gemini ?(.*)',
    alias: ['ask', 'vision', 'ജെമിനി'],
    fromMe: false,
    desc: 'Reply to a photo or send an image with prompt to identify using Gemini',
    type: 'ai',
  },
  async (ctx) => {
    const { sock, msg, jid, match } = ctx;
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      await sock.sendMessage(
        jid,
        { text: '⚠️ `GEMINI_API_KEY` Render Environment-ൽ സെറ്റ് ചെയ്തിട്ടില്ല.' },
        { quoted: msg }
      );
      return;
    }

    const buf = await getImageBuffer(ctx);
    if (!buf) {
      await sock.sendMessage(
        jid,
        { text: '📷 ഒരു ഫോട്ടോയ്ക്ക് റിപ്ലൈ ആയി `.gemini ഇത് എന്താണ്` എന്ന് അയക്കുക.' },
        { quoted: msg }
      );
      return;
    }

    const quoted = msg?.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const prompt = extractPrompt(match, quoted?.imageMessage?.caption);

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              {
                inline_data: {
                  mime_type: 'image/jpeg',
                  data: buf.toString('base64'),
                },
              },
            ],
          },
        ],
      }),
    });

    const data = await res.json();
    const replyText =
      data?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text)
        .filter(Boolean)
        .join('\n') || 'മറുപടി ലഭിച്ചില്ല; API കീ അല്ലെങ്കിൽ മോഡൽ പരിശോധിക്കുക.';

    await sock.sendMessage(jid, { text: replyText }, { quoted: msg });
  }
);
