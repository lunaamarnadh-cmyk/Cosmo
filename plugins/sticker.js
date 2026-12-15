'use strict';

const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { Cosmo } = require('../lib');

let ffmpegPath = 'ffmpeg';
try {
  ffmpegPath = require('ffmpeg-static');
} catch (_) {}

let webp = null;
try {
  webp = require('node-webpmux');
} catch (_) {}

async function downloadMedia(msgContent, type) {
  const stream = await downloadContentFromMessage(msgContent, type);
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function runFFmpeg(args) {
  return new Promise((resolve, reject) => {
    execFile(ffmpegPath, args, (err, stdout, stderr) => {
      if (err) reject(new Error(stderr || err.message));
      else resolve(stdout);
    });
  });
}

async function addStickerExif(webpBuffer, packname = '☭ RFK BOT ☭', author = '𝐑𝐅𝐊 𝐂𝐇𝐄𝐊𝐔𝐓𝐇𝐀𝐀𝐍') {
  if (!webp) return webpBuffer;
  try {
    const img = new webp.Image();
    await img.load(webpBuffer);

    const json = {
      'sticker-pack-id': crypto.randomBytes(16).toString('hex'),
      'sticker-pack-name': packname,
      'sticker-pack-publisher': author,
      emojis: ['☭', '🔥'],
    };

    const exifAttr = Buffer.from([
      0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00,
      0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00, 0x00,
      0x00, 0x00, 0x16, 0x00, 0x00, 0x00,
    ]);
    const jsonBuff = Buffer.from(JSON.stringify(json), 'utf-8');
    const exif = Buffer.concat([exifAttr, jsonBuff]);
    exif.writeUIntLE(jsonBuff.length, 14, 4);

    img.exif = exif;
    return await img.save(null);
  } catch (_) {
    return webpBuffer;
  }
}

const stickerCommand = {
  pattern: 'sticker',
  alias: ['s', 'stiker'],
  desc: () => 'Convert image or video to RFK BOT sticker',
  type: 'converter',
  async execute(ctx) {
    const { sock, msg, jid } = ctx;
    const sendReply = async (text) => {
      if (typeof ctx.reply === 'function') return await ctx.reply(text);
      return await sock.sendMessage(jid, { text }, { quoted: msg });
    };

    const m =
      msg.message?.ephemeralMessage?.message ||
      msg.message?.viewOnceMessage?.message ||
      msg.message;

    const quoted = m?.extendedTextMessage?.contextInfo?.quotedMessage;
    const target =
      quoted?.ephemeralMessage?.message ||
      quoted?.viewOnceMessage?.message ||
      quoted ||
      m;

    const isImage = Boolean(target?.imageMessage);
    const isVideo = Boolean(target?.videoMessage);

    if (!isImage && !isVideo) {
      return await sendReply(
        '╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n┃ ❌ *ഏതെങ്കിലും ഒരു ഫോട്ടോയ്‌ക്കോ വീഡിയോയ്ക്കോ Reply ആയി `.sticker` എന്ന് അയക്കുക!*\n╰━━━━━━━━━━━━━━━━━━╯'
      );
    }

    const tmpDir = os.tmpdir();
    const id = Date.now();
    const inputPath = path.join(tmpDir, `in_${id}.${isImage ? 'jpg' : 'mp4'}`);
    const outputPath = path.join(tmpDir, `out_${id}.webp`);

    try {
      const buffer = await downloadMedia(
        isImage ? target.imageMessage : target.videoMessage,
        isImage ? 'image' : 'video'
      );
      fs.writeFileSync(inputPath, buffer);

      if (isImage) {
        await runFFmpeg([
          '-i', inputPath,
          '-vf', 'scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:-1:-1:color=white@0.0',
          '-vcodec', 'libwebp',
          '-lossless', '1',
          '-q:v', '80',
          '-preset', 'default',
          '-an',
          '-vsync', '0',
          outputPath,
        ]);
      } else {
        await runFFmpeg([
          '-i', inputPath,
          '-t', '6',
          '-vf', 'fps=15,scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:-1:-1:color=white@0.0',
          '-vcodec', 'libwebp',
          '-lossless', '0',
          '-compression_level', '6',
          '-q:v', '50',
          '-loop', '0',
          '-preset', 'default',
          '-an',
          '-vsync', '0',
          outputPath,
        ]);
      }

      const rawWebpBuffer = fs.readFileSync(outputPath);
      const finalSticker = await addStickerExif(rawWebpBuffer, '☭ RFK BOT ☭', '𝐑𝐅𝐊 𝐂𝐇𝐄𝐊𝐔𝐓𝐇𝐀𝐀𝐍');

      await sock.sendMessage(jid, { sticker: finalSticker }, { quoted: msg });
    } catch (err) {
      console.error('Sticker Error:', err.message);
      await sendReply(`╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n┃ ❌ *Sticker Error:* ${err.message}\n╰━━━━━━━━━━━━━━━━━━╯`);
    } finally {
      if (fs.existsSync(inputPath)) fs.unlinkSync(inputPath);
      if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
    }
  },
};

Cosmo(
  {
    pattern: stickerCommand.pattern,
    alias: stickerCommand.alias,
    fromMe: false,
    desc: stickerCommand.desc,
    type: stickerCommand.type,
  },
  stickerCommand.execute
);

module.exports = [stickerCommand];
