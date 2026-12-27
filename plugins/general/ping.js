module.exports = {
  command: 'ping',
  aliases: ['speed', 'latency'],
  category: 'general',
  execute: async (sock, msg, args, { from }) => {
    const start = Date.now();
    const pingMsg = await sock.sendMessage(
      from,
      { text: '⏳ _RFK BOT ☭ PINGING..._' },
      { quoted: msg }
    );

    const latency = Date.now() - start;
    await sock.sendMessage(
      from,
      {
        text: `⚡ *RFK BOT ☭ LATENCY:* ${latency} MS`,
        edit: pingMsg.key
      }
    );

    try {
      await sock.sendMessage(
        from,
        {
          audio: { url: 'https://files.catbox.moe/cbgnyi.mpeg' },
          mimetype: 'audio/mpeg',
          ptt: true
        },
        { quoted: msg }
      );
    } catch (_) {}
  }
};
