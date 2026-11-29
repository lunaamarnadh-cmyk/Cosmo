Cosmo(
  {
    pattern: 'rping',
    fromMe: false,
    desc: 'RFK BT ping command',
    type: 'tools'
  },
  async (message) => {
    const start = Date.now();
    const reply = typeof message.reply === 'function'
      ? (t) => message.reply(t)
      : (t) => message.sock?.sendMessage(message.jid, { text: t }, { quoted: message.msg || message });
    const latency = Date.now() - start;
    await reply(`RFK BT\nLatency: ${latency}ms`);
  }
);
