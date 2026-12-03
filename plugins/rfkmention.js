const fs = require("fs");
const path = require("path");

const DATA_FILE = path.join(__dirname, "..", "rfk_mention_data.json");

function loadStore() {
    try {
        if (fs.existsSync(DATA_FILE)) {
            return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
        }
    } catch (_) {}
    return { enabled: true, message: "" };
}

function saveStore(data) {
    try {
        fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
        return true;
    } catch (err) {
        console.error("[RFKMENTION SAVE]", err);
        return false;
    }
}

async function sendReply(message, content) {
    const sock = message.sock || message.client;
    const jid = message.jid || message.chat || message.key?.remoteJid;
    if (typeof content === "string") {
        if (typeof message.reply === "function") {
            return await message.reply(content);
        }
        if (sock && jid) {
            return await sock.sendMessage(jid, { text: content }, { quoted: message.msg || message });
        }
    } else if (sock && jid) {
        return await sock.sendMessage(jid, content, { quoted: message.msg || message });
    }
}

Cosmo(
    {
        pattern: "mention",
        fromMe: true,
        desc: "Configure mention status and message in Cosmo",
        type: "manage"
    },
    async (message, match) => {
        try {
            const store = loadStore();
            const arg = String(match || "").trim();

            if (!arg) {
                return await sendReply(
                    message,
                    `*MENTION SETTINGS*\n\n• *Status:* ${store.enabled ? "ON" : "OFF"}\n• *Message:* ${store.message ? "Set" : "Not set"}\n\nUse: *mention on* / *mention off* / *mention get* / *mention <text or json>*`
                );
            }

            const lower = arg.toLowerCase();

            if (lower === "get") {
                return await sendReply(
                    message,
                    store.message || "_*Mention not set yet*_"
                );
            }

            if (lower === "on") {
                store.enabled = true;
                const ok = saveStore(store);
                return await sendReply(message, ok ? "_Mention Updated (ON)_" : "_Error in updating_");
            }

            if (lower === "off") {
                store.enabled = false;
                const ok = saveStore(store);
                return await sendReply(message, ok ? "_Mention Updated (OFF)_" : "_Error in updating_");
            }

            store.message = arg;
            store.enabled = true;
            const ok = saveStore(store);
            return await sendReply(message, ok ? "_Mention Updated_" : "_Error in updating_");
        } catch (err) {
            console.error("[RFKMENTION]", err);
            return await sendReply(message, `*Failed to run mention:* ${err.message}`);
        }
    }
);
