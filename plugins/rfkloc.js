const lib = require('../lib/');
const isPrivate = typeof lib.isPrivate !== 'undefined' ? lib.isPrivate : false;

async function replyText(message, text) {
  if (typeof message.reply === 'function') {
    return await message.reply(text);
  }
  const jid = message.jid || message.chat || message.key?.remoteJid;
  const sock = message.sock || message.client;
  if (sock && typeof sock.sendMessage === 'function' && jid) {
    return await sock.sendMessage(jid, { text }, { quoted: message.msg || message });
  }
}

Cosmo(
  {
    on: 'text',
    fromMe: isPrivate,
    dontAddCommandList: true
  },
  async (message) => {
    try {
      const mObj = message.msg?.message || message.message || {};
      const loc =
        mObj.locationMessage ||
        mObj.liveLocationMessage ||
        message.msg?.message?.locationMessage ||
        message.msg?.message?.liveLocationMessage;

      if (!loc) return false;

      const lat = loc.degreesLatitude;
      const lng = loc.degreesLongitude;
      if (typeof lat !== 'number' || typeof lng !== 'number') return false;

      const label = loc.name || loc.address || 'Shared Location';
      const mapUrl = `https://maps.google.com/?q=${lat},${lng}`;

      await replyText(
        message,
        `📍 *LOCATION RECEIVED*\n\n*Place:* ${label}\n*Latitude:* ${lat}\n*Longitude:* ${lng}\n*Map:* ${mapUrl}`
      );
      return true;
    } catch (_) {
      return false;
    }
  }
);
