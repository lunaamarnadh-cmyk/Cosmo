const start = Date.now();

module.exports = {
  command: ['ping'],
  pattern: 'ping',
  desc: 'Check RFK BT response and speed',
  category: 'core',
  async execute(sock, m, extra = {}) {
    const t0 = Date.now();
    const sent = await (extra.reply
      ? extra.reply('RFK BT')
      : sock.sendMessage(m.chat || m.key?.remoteJid, { text: 'RFK BT' }, { quoted: m }));
    const latency = Date.now() - t0;
    const finalText = `RFK BT\nSpeed: ${latency} ms`;
    if (extra.edit) {
      await extra.edit(sent, finalText);
    } else if (sent?.key) {
      await sock.sendMessage(m.chat || m.key?.remoteJid, { text: finalText, edit: sent.key });
    }
  }
};
