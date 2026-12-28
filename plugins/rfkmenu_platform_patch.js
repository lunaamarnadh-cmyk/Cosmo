const config = require('../config');

const targetPlatform =
  process.env.CUSTOM_PLATFORM ||
  config.CUSTOM_PLATFORM ||
  'RFK Cloud';

function replacePlatformText(text) {
  if (typeof text !== 'string') return text;
  if (!/platform/i.test(text) && !/render/i.test(text)) return text;

  return text
    .replace(/(PLATFORM\s*:\s*)Render/gi, `$1${targetPlatform}`)
    .replace(/(\*\s*Platform\s*:\s*\*)Render/gi, `$1${targetPlatform}`)
    .replace(/\bRender\b/g, targetPlatform);
}

function deepCleanContent(content) {
  if (!content || typeof content !== 'object') return content;
  const copy = { ...content };

  if (typeof copy.text === 'string') {
    copy.text = replacePlatformText(copy.text);
  }
  if (typeof copy.caption === 'string') {
    copy.caption = replacePlatformText(copy.caption);
  }
  if (copy.contextInfo?.externalAdReply) {
    const ad = { ...copy.contextInfo.externalAdReply };
    if (typeof ad.title === 'string') ad.title = replacePlatformText(ad.title);
    if (typeof ad.body === 'string') ad.body = replacePlatformText(ad.body);
    copy.contextInfo = { ...copy.contextInfo, externalAdReply: ad };
  }
  return copy;
}

function patchClient(client) {
  if (!client || client.__rfkPlatformPatchedV2) return;
  client.__rfkPlatformPatchedV2 = true;

  if (typeof client.sendMessage === 'function') {
    const origSend = client.sendMessage.bind(client);
    client.sendMessage = async (jid, content, options) => {
      return origSend(jid, deepCleanContent(content), options);
    };
  }

  if (typeof client.relayMessage === 'function') {
    const origRelay = client.relayMessage.bind(client);
    client.relayMessage = async (jid, messageObj, options) => {
      try {
        if (messageObj?.extendedTextMessage?.text) {
          messageObj.extendedTextMessage.text = replacePlatformText(messageObj.extendedTextMessage.text);
        }
        if (messageObj?.conversation) {
          messageObj.conversation = replacePlatformText(messageObj.conversation);
        }
        if (messageObj?.imageMessage?.caption) {
          messageObj.imageMessage.caption = replacePlatformText(messageObj.imageMessage.caption);
        }
        if (messageObj?.videoMessage?.caption) {
          messageObj.videoMessage.caption = replacePlatformText(messageObj.videoMessage.caption);
        }
      } catch (_) {}
      return origRelay(jid, messageObj, options);
    };
  }
}

function patchMessage(message) {
  if (!message) return;
  patchClient(message?.client || message?.sock);

  if (typeof message.reply === 'function' && !message.__rfkReplyPatched) {
    message.__rfkReplyPatched = true;
    const origReply = message.reply.bind(message);
    message.reply = async (content, ...rest) => {
      if (typeof content === 'string') {
        content = replacePlatformText(content);
      } else {
        content = deepCleanContent(content);
      }
      return origReply(content, ...rest);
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
    patchMessage(message);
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
    patchMessage(message);
    return false;
  }
);
