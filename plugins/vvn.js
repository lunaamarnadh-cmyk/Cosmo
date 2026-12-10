const { Cosmo } = require('../lib');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { exec } = require('child_process');

Cosmo(
  {
    pattern: 'vvn',
    alias: ['videovn', 'vptt'],
    fromMe: true,
    desc: 'Convert replied video into a WhatsApp voice message (PTT)',
    type: 'converter',
  },
  async (message) => {
    try {
      if (!message.reply_message || !message.reply_message.video) {
        return await message.reply('_Please reply to a video!_');
      }

      const buff = await message.downloadMediaMessage(message.reply_message);
      if (!buff) {
        return await message.reply('_Failed to download video._');
      }

      const tmpDir = os.tmpdir();
      const id = Date.now() + '_' + Math.floor(Math.random() * 1000);
      const inPath = path.join(tmpDir, `vvn_in_${id}.mp4`);
      const outPath = path.join(tmpDir, `vvn_out_${id}.ogg`);

      fs.writeFileSync(inPath, buff);

      exec(
        `ffmpeg -y -i "${inPath}" -vn -c:a libopus -b:a 64k "${outPath}"`,
        async (err) => {
          try {
            if (!err && fs.existsSync(outPath)) {
              const voiceBuff = fs.readFileSync(outPath);
              await message.send(
                voiceBuff,
                {
                  mimetype: 'audio/ogg; codecs=opus',
                  ptt: true,
                  quoted: message.data,
                },
                'audio'
              );
            } else {
              await message.send(
                buff,
                {
                  mimetype: 'audio/mpeg',
                  ptt: true,
                  quoted: message.data,
                },
                'audio'
              );
            }
          } catch (sendErr) {
            await message.reply('_Error: ' + sendErr.message + '_');
          } finally {
            try { if (fs.existsSync(inPath)) fs.unlinkSync(inPath); } catch (_) {}
            try { if (fs.existsSync(outPath)) fs.unlinkSync(outPath); } catch (_) {}
          }
        }
      );
    } catch (e) {
      await message.reply('_VVN Error: ' + e.message + '_');
    }
  }
);
