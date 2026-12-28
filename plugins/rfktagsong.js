const SONG_URLS = [
  'https://url.aswinsparky.qzz.io/YoU1IP.mp3',
  'https://url.aswinsparky.qzz.io/16sP9n.mp3'
];
const THUMB_URL = 'https://files.catbox.moe/c6gg07.jpg';

const quotedContact = {
  key: {
    fromMe: false,
    participant: '0@s.whatsapp.net',
    remoteJid: 'status@broadcast'
  },
  message: {
    contactMessage: {
      displayName: 'RFK CHEKUTHAAN',
      vcard:
        'BEGIN:VCARD\n' +
        'VERSION:3.0\n' +
        'N:XL;RFK,;;;\n' +
        'FN:RFK,\n' +
        'item1.TEL;waid=917907228818:917907228818\n' +
        'item1.X-ABLabel:Ponsel\n' +
        'END:VCARD'
    }
  }
};

Cosmo(
  {
    on: 'text',
    fromMe: false,
    desc: 'Auto send tag song when mentioned',
    type: 'misc'
  },
  async (message) => {
    try {
      const sock = message.sock;
      const jid = message.jid || message.chat || message.key?.remoteJid;
      if (!sock || typeof sock.sendMessage !== 'function' || !jid) return;

      const mentioned =
        message.mention ||
        message.mentionedJid ||
        message.msg?.message?.extendedTextMessage?.contextInfo?.mentionedJid ||
        [];

      const botNumber = (sock.user?.id || '').split(':')[0].split('@')[0];
      const botJid = botNumber ? `${botNumber}@s.whatsapp.net` : '';

      const isTagged = Array.isArray(mentioned) && botJid && mentioned.includes(botJid);
      if (!isTagged) return;

      const selectedSong = SONG_URLS[Math.floor(Math.random() * SONG_URLS.length)];
      if (!selectedSong) return;

      await sock.sendMessage(
        jid,
        {
          audio: { url: selectedSong },
          mimetype: 'audio/mp4',
          ptt: true,
          waveform: [0, 99, 0, 99, 99, 0, 99, 0],
          contextInfo: {
            mentionedJid: [botJid],
            externalAdReply: {
              title: 'RFK CHEKUTHAAN',
              body: 'RFK MOS',
              mediaType: 1,
              thumbnailUrl: THUMB_URL,
              renderLargerThumbnail: false
            }
          }
        },
        { quoted: quotedContact }
      );
    } catch (_) {}
  }
);
