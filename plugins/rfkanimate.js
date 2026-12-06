const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFile } = require('child_process');
const { promisify } = require('util');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');

const execFileAsync = promisify(execFile);

async function getImageBuffer(message) {
  const candidates = [
    message.quoted?.message || message.quoted?.msg?.message,
    message.msg?.message?.extendedTextMessage?.contextInfo?.quotedMessage,
    message.msg?.message,
    message.message
  ].filter(Boolean);

  for (const container of candidates) {
    const node = container.imageMessage;
    if (node) {
      const stream = await downloadContentFromMessage(node, 'image');
      const chunks = [];
      for await (const chunk of stream) {
        chunks.push(chunk);
      }
      return Buffer.concat(chunks);
    }
  }
  return null;
}

async function hasFfmpeg() {
  try {
    await execFileAsync('ffmpeg', ['-version']);
    return true;
  } catch (_) {
    return false;
  }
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
    pattern: 'animate',
    fromMe: false,
    desc: 'Create an animated MP4 video from a replied photo',
    type: 'tools'
  },
  async (message, match) => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rfk-anim-'));
    const inputPath = path.join(tmpDir, 'input.jpg');
    const outputPath = path.join(tmpDir, 'output.mp4');

    try {
      const sock = message.sock || message.client;
      const jid = message.jid || message.chat || message.key?.remoteJid;
      if (!sock || typeof sock.sendMessage !== 'function' || !jid) {
        await sendText(message, '❌ Bot socket ലഭ്യമല്ല.');
        return;
      }

      const imgBuffer = await getImageBuffer(message);
      if (!imgBuffer || !imgBuffer.length) {
        await sendText(
          message,
          'ഒരു ഫോട്ടോയ്ക്ക് *reply* ആയി *.animate* എന്ന് അയക്കുക.\n\n*Styles:* zoom, pan, pulse'
        );
        return;
      }

      const ffmpegOk = await hasFfmpeg();
      if (!ffmpegOk) {
        await sendText(
          message,
          '❌ ഈ ഹോസ്റ്റിംഗ് സെർവറിൽ *ffmpeg* ഇൻസ്റ്റാൾ ചെയ്തിട്ടില്ല. Render/server-ൽ ffmpeg ഉണ്ടെങ്കിൽ മാത്രമേ ലോക്കലായി ഫോട്ടോയിൽ നിന്ന് MP4 അനിമേഷൻ ഉണ്ടാക്കാൻ കഴിയൂ.'
        );
        return;
      }

      const style = (match || 'zoom').trim().toLowerCase();
      await sendText(message, `🎬 ഫോട്ടോ *${style}* അനിമേഷൻ വീഡിയോ ആക്കുന്നു...`);

      fs.writeFileSync(inputPath, imgBuffer);

      let filterGraph =
        "scale=720:720:force_original_aspect_ratio=decrease,pad=720:720:(ow-iw)/2:(oh-ih)/2:black,zoompan=z='min(zoom+0.0025,1.35)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=125:s=720x720:fps=25";

      if (style === 'pan') {
        filterGraph =
          "scale=960:720:force_original_aspect_ratio=decrease,pad=960:720:(ow-iw)/2:(oh-ih)/2:black,zoompan=z='1.15':x='if(gte(on,1),x+2,0)':y='ih/2-(ih/zoom/2)':d=125:s=720x720:fps=25,crop=720:720";
      } else if (style === 'pulse') {
        filterGraph =
          "scale=720:720:force_original_aspect_ratio=decrease,pad=720:720:(ow-iw)/2:(oh-ih)/2:black,zoompan=z='1.12+0.08*sin(on/10)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=125:s=720x720:fps=25";
      }

      await execFileAsync('ffmpeg', [
        '-y',
        '-i',
        inputPath,
        '-vf',
        filterGraph,
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-t',
        '5',
        outputPath
      ]);

      const videoBuffer = fs.readFileSync(outputPath);
      await sock.sendMessage(
        jid,
        {
          video: videoBuffer,
          mimetype: 'video/mp4',
          caption: `✨ *RFK BOT MODS* — Animation (${style})`
        },
        { quoted: message.msg || message }
      );
    } catch (err) {
      await sendText(message, `❌ Animate Error: ${err.message || err}`);
    } finally {
      try {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      } catch (_) {}
    }
  }
);
