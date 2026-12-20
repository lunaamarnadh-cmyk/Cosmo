'use strict';

const fs = require('fs');
const path = require('path');
const { Cosmo } = require('../lib');

const STATE_FILE = path.join(__dirname, '..', 'lib', 'rfk_menu_mode.json');
const MODES = ['off', 'rfk', 'compact'];

const RFK_MENU_HEADER = [
  '╭━━━〔 ☭ 𝐑𝐅𝐊 𝐁𝐎𝐓 ☭ 〕━━━┈⊷',
  '┃  ༝╭──────────',
  '┃  ༝│ `OWNER    :` RFK MODS',
  '┃  ༝│ `USER     :` vishnu',
  '┃  ༝│ `COMMANDS :` 252',
  '┃  ༝│ `MODE     :` private',
  '┃  ༝│ `',
  '┃  ༝│ `RAM      :` 19.50 GB / 30.65 GB',
  '┃  ༝│ `VERSION  :` 1.0.2',
  '┃  ༝╰─────────',
  '╰━━━━━━━━━━━━━━━┈⊷',
].join('\n');

const RFK_MENU_BODY = `

╭─  \`〔𝗜𝗡𝗙𝗢〕\`  ────❍
│⬩ .ᴍᴇɴᴜ    .ᴩɪɴɢ 
│⬩ .ʀᴜɴᴛɪᴍᴇ .ꜱᴩᴇᴇᴅ 
│⬩ .ᴀʟɪᴠᴇ    .ᴩʟᴀᴛꜰᴏʀᴍ 
│⬩ .ɪɴꜰᴏ     .ʀᴇᴩᴏ 
│⬩ .ᴩʀɪᴠᴀᴄʏ  .ʜᴇʟᴩ 
│⬩ .ᴏᴡɴᴇʀ   .ʟɪꜱᴛ 
│⬩ .ɢɪᴛʀᴇᴩᴏ  .ɢʀᴏᴜᴩꜱ 
│⬩ .ᴍᴇᴇ
╰──────────❍

╭─  \`〔𝗨𝗧𝗜𝗟𝗜𝗧𝗬〕\`  ────❍
│⬩ .ᴩᴏʟʟ       .ᴡᴇᴀᴛʜᴇʀ 
│⬩ .ᴄᴀʟᴇɴᴅᴀʀ  .ǫʀ 
│⬩ .ʀᴇᴀᴅǫʀ    .ꜱʜᴏʀᴛ 
│⬩ .ᴄᴀʟᴄ       .ᴛʀᴛ 
│⬩ .ɪᴅ          .ʀᴇᴠᴇʀꜱᴇ 
│⬩ .ᴜᴩᴩᴇʀ      .ʟᴏᴡᴇʀ 
│⬩ .ᴄᴏᴜɴᴛ      .ᴡᴏʀᴅꜱ 
│⬩ .ʟɪɴᴋ        .ʀᴇᴀᴅᴍᴏʀᴇ 
│⬩ .ꜰᴇᴇᴅʙᴀᴄᴋ   .ꜱᴇᴛᴄᴍᴅ 
│⬩ .ᴅᴇʟᴄᴍᴅ     .ʟɪꜱᴛᴄᴍᴅ 
│⬩ .ᴛᴇxᴛᴩᴅꜰ     .ɪᴍᴀɢᴇᴛᴏᴛᴇxᴛ 
│⬩ .ᴩʜᴏᴛᴏᴩᴅꜰ   .ᴩᴅꜰᴛᴏᴛᴇxᴛ 
│⬩ .ꜰᴀɴᴄʏ
╰──────────❍

╭─  \`〔𝗠𝗘𝗗𝗜𝗔〕\`  ────❍
│⬩ .ᴛᴏɪᴍɢ    .ᴛᴏᴠɪᴅᴇᴏ 
│⬩ .ᴛᴏᴍᴩ4   .ᴍᴩ3 
│⬩ .ᴛᴛꜱ │   .ᴛᴛꜱʟᴀɴɢꜱ 
│⬩ .ꜱᴛɪᴄᴋᴇʀ  .ᴄʀᴏᴩ 
│⬩ .ᴛᴀᴋᴇ    .ꜱᴛᴇᴀʟ 
│⬩ .ᴄɪʀᴄʟᴇ   .ᴛᴛᴩ 
│⬩ .ᴀᴛᴛᴩ     .ᴜʀʟ 
│⬩ .ᴡᴀᴠᴇ    .ʙʟᴀᴄᴋ 
│⬩ .ᴠᴠ
╰──────────❍

╭─  \`〔𝗦𝗧𝗜𝗖𝗞𝗘𝗥〕\`  ────❍
│⬩ .ꜱʀᴇᴀᴄᴛ  .ᴀᴅᴅꜱʀ 
│⬩ .ᴅᴇʟꜱʀ
╰──────────❍

╭─  \`〔𝗧𝗢𝗢𝗟𝗦〕\`  ────❍
│⬩ .ᴜᴜɪᴅ         .ᴩᴀꜱꜱᴡᴏʀᴅ 
│⬩ .ʀᴀɴᴅᴏᴍ      .ᴜʀʟᴇɴᴄᴏᴅᴇ 
│⬩ .ᴜʀʟᴅᴇᴄᴏᴅᴇ   .ᴊꜱᴏɴꜰᴍᴛ 
│⬩ .ᴊꜱᴏɴᴍɪɴ      .ʙᴀꜱᴇᴄᴏɴᴠ 
│⬩ .ʀᴏᴍᴀɴ       .ɴᴜᴍᴡᴏʀᴅ 
│⬩ .ɪꜱᴩʀɪᴍᴇ       .ꜰᴀᴄᴛᴏʀꜱ 
│⬩ .ɢᴄᴅ           .ʟᴄᴍ 
│⬩ .ꜰɪʙ            .ꜰᴀᴄᴛᴏʀɪᴀʟ 
│⬩ .ᴩᴇʀᴄᴇɴᴛ       .ᴀᴠᴇʀᴀɢᴇ 
│⬩ .ᴇᴍɪ           .ᴅɪꜱᴄᴏᴜɴᴛ 
│⬩ .ᴛɪᴩ            .ʙᴍɪ 
│⬩ .ᴀɢᴇ           .ᴅᴀʏꜱʟᴇꜰᴛ 
│⬩ .ᴛɪᴍᴇɪɴ         .ᴇᴩᴏᴄʜ 
│⬩ .ᴄᴏɴᴠᴇʀᴛ       .ᴄᴏʟᴏʀ 
│⬩ .ᴢᴏᴅɪᴀᴄ         .ʟᴇᴀᴩʏᴇᴀʀ 
│⬩ .ꜱᴇᴛᴩɪɴɢꜱᴏɴɢ   .ꜱᴇᴛᴍᴇɴᴜꜱᴏɴɢ 
│⬩ .ʀᴇꜱᴇᴛᴩɪɴɢꜱᴏɴɢ .ʀᴇꜱᴇᴛᴍᴇɴᴜꜱᴏɴɢ 
│⬩ .ɢᴇᴛꜱᴏɴɢꜱ      .ʀꜰᴋ 
│⬩ .ᴀɴɪᴍᴀᴛᴇ       .ᴄʜᴇᴄᴋʙʟᴏᴄᴋ 
│⬩ .ʀꜰᴋᴄʜᴇᴄᴋ      .ꜱᴀᴠᴇᴩᴩ 
│⬩ .ꜱᴏɴɢ          .ᴜᴩʟᴏᴀᴅᴜʀʟ 
│⬩ .ᴠᴏɪᴄᴇᴍꜱɢ      .ᴀʟʟɢʀᴏᴜᴩ 
│⬩ .ᴄᴀꜱᴛ           .ᴀᴅᴅᴄᴀꜱᴛ 
│⬩ .ʀᴇᴍᴄᴀꜱᴛ       .ᴄᴀꜱᴛʟɪꜱᴛ
╰──────────❍

╭─  \`〔𝗪𝗘𝗕〕\`  ────❍
│⬩ .ᴡɪᴋɪ      .ᴅᴇꜰɪɴᴇ 
│⬩ .ᴄᴏᴜɴᴛʀʏ  .ᴄᴜʀʀᴇɴᴄʏ 
│⬩ .ᴄʀʏᴩᴛᴏ   .ɪᴩɪɴꜰᴏ 
│⬩ .ᴩɪɴᴄᴏᴅᴇ  .ɪꜰꜱᴄ 
│⬩ .ɢɪᴛʜᴜʙ   .ɴᴩᴍ 
│⬩ .ᴩʀᴀʏᴇʀ   .ǫᴜʀᴀɴ 
│⬩ .ᴜʀʙᴀɴ   .ᴀɴɪᴍᴇ 
│⬩ .ʙᴏᴏᴋ    .ᴛᴠꜱʜᴏᴡ 
│⬩ .ʀᴇᴄɪᴩᴇ   .ᴄᴀᴛ 
│⬩ .ᴅᴏɢ
╰──────────❍

╭─  \`〔𝗔𝗜〕\`  ────❍
│⬩ .ꜱᴜᴍᴍᴀʀɪᴢᴇ  .ᴇxᴩʟᴀɪɴ 
│⬩ .ɢʀᴀᴍᴍᴀʀ   .ᴀɪᴄᴏᴅᴇ 
│⬩ .ɪᴍᴀɢɪɴᴇ
╰──────────❍

╭─  \`〔𝗦𝗘𝗔𝗥𝗖𝗛〕\`  ────❍
│⬩ .ʟʏʀɪᴄꜱ   .ɪᴍɢ 
│⬩ .ɢʀᴇᴩᴏ   .ʏᴛꜱᴇᴀʀᴄʜ
╰──────────❍

╭─  \`〔𝗗𝗢𝗪𝗡𝗟𝗢𝗔𝗗𝗘𝗥〕\`  ────❍
│⬩ .ᴩɪɴᴛᴇʀᴇꜱᴛ   .ꜱᴩᴩʟᴀʏʟɪꜱᴛ 
│⬩ .ꜱᴩᴏᴛɪꜰʏ     .ꜰʙ  
│⬩ .ᴛɪᴋᴛᴏᴋ      .ᴛᴡᴅʟ 
│⬩ .ᴛʜʀᴇᴀᴅꜱ    .ꜱɴᴀᴩᴄʜᴀᴛ 
│⬩ .ɢᴅʀɪᴠᴇ     .ᴍᴇᴅɪᴀꜰɪʀᴇ 
│⬩ .ɢɪᴛᴅʟ       .ꜰʙᴀᴜᴅɪᴏ 
│⬩ .ʏᴛᴠ         .ʏᴛᴀ 
│⬩ .ᴠɪᴅᴇᴏ       .ʏᴛᴠɪᴅᴇᴏ
│⬩ .ɪɴꜱᴛᴀ
╰──────────❍

╭─  \`〔𝗚𝗔𝗠𝗘〕\`  ────❍
│⬩ .ᴛᴛᴛ            .ᴄ4 
│⬩ .ᴡᴏʀᴅʟᴇ       .ʜᴀɴɢᴍᴀɴ
│⬩ .ᴛʀɪᴠɪᴀ         .ᴍᴀᴛʜʀᴀᴄᴇ 
│⬩ .ʀᴩꜱ            .ᴅɪᴄᴇ 
│⬩ .ꜰʟɪᴩ            .ꜱʟᴏᴛꜱ 
│⬩ .8ʙᴀʟʟ          .ᴛᴏᴩ 
│⬩ .ᴇɴᴅɢᴀᴍᴇ
╰──────────❍

╭─  \`〔𝗚𝗥𝗢𝗨𝗣〕\`  ────❍
│⬩ .ꜱᴇᴛᴅᴇꜱᴄ      .ꜱᴇᴛɴᴀᴍᴇ 
│⬩ .ɪɴᴠɪᴛᴇ        .ᴅᴇʟᴩᴩ 
│⬩ .ɢᴩᴩ          .ᴀɴɴᴏᴜɴᴄᴇ
│⬩ .ᴛᴀɢᴀʟʟ       .ɢʀᴏᴜᴩɪᴅ 
│⬩ .ɢʀᴏᴜᴩɪɴꜰᴏ   .ᴀᴅᴍɪɴꜱ 
│⬩ .ʀᴇᴍᴏᴠᴇ      .ᴩʀᴏᴍᴏᴛᴇ 
│⬩ .ᴅᴇᴍᴏᴛᴇ      .ᴍᴜᴛᴇ 
│⬩ .ᴜɴᴍᴜᴛᴇ      .ᴡᴀʀɴ 
│⬩ .ᴡᴀʀɴɪɴɢꜱ    .ᴀɴᴛɪl
│⬩ .ʀᴇꜱᴇᴛᴡᴀʀɴ   .ᴀᴅᴅ 
│⬩ .ᴡᴇʟᴄᴏᴍᴇ     .ɢᴏᴏᴅʙʏᴇ 


_☭ RFK BOT ☭_`;

function readMode() {
  try {
    const raw = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    const mode = String(raw?.mode || 'off').toLowerCase();
    return MODES.includes(mode) ? mode : 'off';
  } catch {
    return 'off';
  }
}

function writeMode(mode) {
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify({ mode }, null, 2) + '\n', 'utf8');
}

Cosmo(
  {
    pattern: 'menuswitch ?(.*)',
    alias: ['മെനുസ്വിച്ച്'],
    fromMe: true,
    desc: 'Switch ☭ RFK BOT ☭ menu mode without touching menu audio',
    type: 'manage',
  },
  async (ctx) => {
    const { sock, msg, jid, match } = ctx;
    const current = readMode();
    const arg = String(match?.[1] || '').trim().toLowerCase();

    let next = null;
    if (arg === 'on') next = 'rfk';
    else if (MODES.includes(arg)) next = arg;

    if (!next) {
      await sock.sendMessage(
        jid,
        { text: `☭ ഉപയോഗം: menuswitch [off | on | rfk | compact]\nനിലവിലുള്ളത്: *${current}*` },
        { quoted: msg }
      );
      return;
    }

    writeMode(next);
    await sock.sendMessage(
      jid,
      {
        text:
          `☭ *Menu Switch Updated*\n` +
          `• Previous: \`${current}\`\n` +
          `• Current: *${next}*\n` +
          `• Menu Audio: *Untouched*`,
      },
      { quoted: msg }
    );
  }
);

Cosmo(
  {
    pattern: 'rfkmenu$',
    alias: ['☭മെനു'],
    fromMe: false,
    desc: 'Show ☭ RFK BOT ☭ menu only when switched ON',
    type: 'general',
  },
  async (ctx) => {
    const { sock, msg, jid } = ctx;
    const mode = readMode();
    if (mode === 'off') return;
    const text = mode === 'compact' ? RFK_MENU_HEADER : `${RFK_MENU_HEADER}\n${RFK_MENU_BODY}`;
    await sock.sendMessage(jid, { text }, { quoted: msg });
  }
);
