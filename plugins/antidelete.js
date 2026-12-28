const { System, isPrivate } = require("../lib/");

const msgStore = new Map();
const MAX_STORE = 500;
let antiDeleteEnabled = true;
let antiDeleteMode = "pm"; // "pm" (sends to your own inbox) or "chat" (sends in same chat)

System({
    pattern: "antidelete ?(.*)",
    alias: ["adl", "antidel"],
    fromMe: isPrivate,
    desc: "Manage anti-delete messages (on/off/pm/chat)",
    type: "manage",
}, async (message, match) => {
    const arg = (match || "").trim().toLowerCase();
    if (arg === "on") {
        antiDeleteEnabled = true;
        return await message.reply(`_*Anti-Delete Enabled!*_\n_Mode: ${antiDeleteMode.toUpperCase()}_`);
    } else if (arg === "off") {
        antiDeleteEnabled = false;
        return await message.reply("_*Anti-Delete Disabled!*_");
    } else if (arg === "pm") {
        antiDeleteMode = "pm";
        antiDeleteEnabled = true;
        return await message.reply("_*Anti-Delete set to PM (Your Inbox)*_");
    } else if (arg === "chat") {
        antiDeleteMode = "chat";
        antiDeleteEnabled = true;
        return await message.reply("_*Anti-Delete set to CHAT (Same Chat)*_");
    } else {
        return await message.reply(
            `*Anti-Delete Status:* ${antiDeleteEnabled ? "ON ✅" : "OFF ❌"}\n` +
            `*Target Mode:* ${antiDeleteMode.toUpperCase()}\n\n` +
            `*Commands:*\n` +
            `• _antidelete on_\n` +
            `• _antidelete off_\n` +
            `• _antidelete pm_\n` +
            `• _antidelete chat_`
        );
    }
});

System({
    on: "text",
    fromMe: false,
    dontAddCommandList: true,
}, async (message) => {
    try {
        if (!antiDeleteEnabled) return;

        const rawMsg = message.data || message.msg || message;
        const key = rawMsg?.key || message.key;
        const msgContent = rawMsg?.message || message.message;
        if (!key || !msgContent) return;

        // Check if this is a REVOKE (Delete for Everyone) message
        const proto = msgContent.protocolMessage;
        if (proto && (proto.type === 0 || proto.type === "REVOKE") && proto.key?.id) {
            const deletedId = proto.key.id;
            const saved = msgStore.get(deletedId);
            if (!saved) return;

            const sock = message.client || message.conn || global.conn;
            const myJid = (sock?.user?.id || message.user?.id || "").replace(/:\d+@/, "@");
            const targetJid = antiDeleteMode === "pm" && myJid ? myJid : saved.chatJid;

            const senderNum = (saved.sender || "").split("@")[0];
            const chatInfo = saved.chatJid.endsWith("@g.us") ? `Group (${saved.chatJid})` : `Private Chat`;
            const header =
                `🗑️ *ANTI-DELETE DETECTED*\n\n` +
                `👤 *From:* @${senderNum}\n` +
                `💬 *Chat:* ${chatInfo}\n` +
                `🕒 *Time:* ${saved.time}\n` +
                `───────────────\n`;

            if (saved.type === "text") {
                await sock.sendMessage(targetJid, {
                    text: header + saved.text,
                    mentions: [saved.sender],
                });
            } else if (saved.buffer) {
                const captionText = header + (saved.caption ? saved.caption : "");
                if (saved.type === "image") {
                    await sock.sendMessage(targetJid, { image: saved.buffer, caption: captionText, mentions: [saved.sender] });
                } else if (saved.type === "video") {
                    await sock.sendMessage(targetJid, { video: saved.buffer, caption: captionText, mentions: [saved.sender] });
                } else if (saved.type === "audio") {
                    await sock.sendMessage(targetJid, { text: header, mentions: [saved.sender] });
                    await sock.sendMessage(targetJid, { audio: saved.buffer, mimetype: saved.mimetype || "audio/ogg; codecs=opus", ptt: saved.ptt || false });
                } else if (saved.type === "sticker") {
                    await sock.sendMessage(targetJid, { text: header, mentions: [saved.sender] });
                    await sock.sendMessage(targetJid, { sticker: saved.buffer });
                } else if (saved.type === "document") {
                    await sock.sendMessage(targetJid, { document: saved.buffer, fileName: saved.fileName || "file", mimetype: saved.mimetype || "application/octet-stream", caption: captionText, mentions: [saved.sender] });
                }
            }
            msgStore.delete(deletedId);
            return;
        }

        // Ignore own messages or status broadcasts for storing
        if (key.fromMe || key.remoteJid === "status@broadcast") return;

        // Store incoming message for potential deletion recovery
        const sender = key.participant || key.remoteJid;
        const chatJid = key.remoteJid;
        const time = new Date().toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" });

        let entry = { chatJid, sender, time, type: "text", text: "" };

        const m = msgContent.ephemeralMessage?.message || msgContent.viewOnceMessage?.message || msgContent.viewOnceMessageV2?.message || msgContent;

        if (m.conversation || m.extendedTextMessage?.text) {
            entry.type = "text";
            entry.text = m.conversation || m.extendedTextMessage.text;
        } else if (m.imageMessage) {
            entry.type = "image";
            entry.caption = m.imageMessage.caption || "";
            entry.buffer = await message.downloadMediaMessage(rawMsg).catch(() => null);
        } else if (m.videoMessage) {
            entry.type = "video";
            entry.caption = m.videoMessage.caption || "";
            entry.buffer = await message.downloadMediaMessage(rawMsg).catch(() => null);
        } else if (m.audioMessage) {
            entry.type = "audio";
            entry.ptt = m.audioMessage.ptt || false;
            entry.mimetype = m.audioMessage.mimetype;
            entry.buffer = await message.downloadMediaMessage(rawMsg).catch(() => null);
        } else if (m.stickerMessage) {
            entry.type = "sticker";
            entry.buffer = await message.downloadMediaMessage(rawMsg).catch(() => null);
        } else if (m.documentMessage) {
            entry.type = "document";
            entry.fileName = m.documentMessage.fileName;
            entry.mimetype = m.documentMessage.mimetype;
            entry.caption = m.documentMessage.caption || "";
            entry.buffer = await message.downloadMediaMessage(rawMsg).catch(() => null);
        } else {
            return;
        }

        if (msgStore.size >= MAX_STORE) {
            const firstKey = msgStore.keys().next().value;
            msgStore.delete(firstKey);
        }
        msgStore.set(key.id, entry);
    } catch (_) {}
});
