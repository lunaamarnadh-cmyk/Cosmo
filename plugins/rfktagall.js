Cosmo(
    {
        pattern: "tagall",
        fromMe: true,
        desc: "Tag all members in a group without admin restriction",
        type: "group"
    },
    async (message, match) => {
        const reply = async (txt, extra = {}) => {
            const sock = message.sock || message.client;
            const jid = message.jid || message.chat || message.key?.remoteJid;
            if (!sock || !jid) return;
            return await sock.sendMessage(
                jid,
                { text: txt, ...extra },
                { quoted: message.msg || message }
            );
        };

        try {
            const sock = message.sock || message.client;
            const jid = message.jid || message.chat || message.key?.remoteJid;

            if (!sock || !jid || !jid.endsWith("@g.us")) {
                return await reply("*This command only works in groups.*");
            }

            let participants = [];
            if (typeof sock.groupMetadata === "function") {
                const meta = await sock.groupMetadata(jid);
                participants = Array.isArray(meta?.participants) ? meta.participants : [];
            }

            const mentions = participants
                .map((p) => p?.id || p?.jid)
                .filter(Boolean);

            if (!mentions.length) {
                return await reply("*No group members found to tag.*");
            }

            const rawMsg = message.msg?.message || message.message || {};
            const unwrapped =
                rawMsg?.ephemeralMessage?.message ||
                rawMsg?.viewOnceMessage?.message ||
                rawMsg;
            const contextInfo =
                unwrapped?.extendedTextMessage?.contextInfo ||
                unwrapped?.imageMessage?.contextInfo ||
                unwrapped?.videoMessage?.contextInfo ||
                message.contextInfo ||
                {};

            const quotedText =
                message.reply_message?.text ||
                message.reply_message?.body ||
                contextInfo?.quotedMessage?.conversation ||
                contextInfo?.quotedMessage?.extendedTextMessage?.text ||
                "";

            const customNote = (match || "").trim() || String(quotedText || "").trim();
            const header = customNote
                ? `📢 *TAG ALL*\n💬 ${customNote}\n`
                : `📢 *TAG ALL*\n`;

            const listLines = mentions.map((u) => {
                const num = String(u).split(":")[0].split("@")[0];
                return `• @${num}`;
            });

            const fullText = `${header}\n${listLines.join("\n")}`;
            return await reply(fullText, { mentions });
        } catch (err) {
            console.error("[TAGALL]", err);
            return await reply(`*Failed to tag all:* ${err.message}`);
        }
    }
);
