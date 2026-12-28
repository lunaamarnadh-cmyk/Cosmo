const { System } = require('../lib/');

System({
  pattern: "auto_status_sender",
  on: 'text',
  fromMe: false,
  desc: "Automatic status forwarder to self/owner chat",
  dontAddCommandList: true,
},
async (message, match) => {
  try {
    const isStatus = message.from === "status@broadcast" || message.key?.remoteJid === "status@broadcast";
    if (!isStatus) return;

    const targetJid = message.client?.user?.id
      ? message.client.user.id.split(':')[0] + '@s.whatsapp.net'
      : message.from;

    await message.client.forwardMessage(targetJid, message.data, { quoted: message.data });
  } catch (err) {
    console.error("Auto status error:", err);
  }
});
