const config = require('../config');

const targetPlatform =
  process.env.CUSTOM_PLATFORM ||
  config.CUSTOM_PLATFORM ||
  'RFK Cloud';

function replacePlatformText(text) {
  if (typeof text !== 'string' || !text.includes('PLATFORM')) return text;
  return text.replace(/(PLATFORM\s*:\s*)Render/gi, `$1${targetPlatform}`);
}

function patchClient(client) {
  if (!client || client.__rfkPlatformPatched) return;
  client.__rfkPlatformPatched = true;

  if (typeof client.sendMessage === 'function') {
    const origSend = client.sendMessage.bind(client);
    client.sendMessage = async (jid, content, options) => {
      if (content && typeof content.text === 'string') {
        content = { ...content, text: replacePlatformText(content.text) };
      }
      if (content && typeof content.caption === 'string') {
        content = { ...content, caption: replacePlatformText(content.caption) };
      }
      return origSend(jid, content, options);
    };
  }
}

Cosmo(
  {
    on: 'text',
    fromMe: false,
    dontAddCommandList: true
  },
  async (message) => {
    patchClient(message?.client || message?.sock);
    return false;
  }
);

Cosmo(
  {
    on: 'text',
    fromMe: true,
    dontAddCommandList: true
  },
  async (message) => {
    patchClient(message?.client || message?.sock);
    return false;
  }
);
