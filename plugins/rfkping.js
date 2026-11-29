async function runPing(sock, m, extra = {}) {
  const start = Date.now();
  const chatId = m?.chat || m?.key?.remoteJid;
  if (typeof extra.reply === 'function') {
    await extra.reply('RFK BT');
    return;
  }
  if (sock && typeof sock.sendMessage === 'function' && chatId) {
    const latency = Date.now() - start;
    await sock.sendMessage(chatId, { text: `RFK BT\nLatency: ${latency}ms` }, { quoted: m });
  }
}

module.exports = {
  command: ['ping'],
  pattern: 'ping',
  desc: 'RFK BT ping command',
  category: 'core',
  execute: runPing,
  run: runPing,
  on: runPing
};
