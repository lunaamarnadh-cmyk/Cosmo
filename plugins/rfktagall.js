Cosmo(
    {
        pattern: "tall",
        fromMe: true,
        desc: "Tag all group members without admin check",
        type: "group"
    },
    async (message, match) => {
        const reply = async (txt, extra = {}) => {
            const sock = message.sock || message.client;
            const jid = message.jid || message.chat || message.key?.remoteJid;
            if (!sock || !jid) return;
            if (typeof message.send === "function") {
                return await message.send(txt, { quoted: message.msg || message, ...extra });
            }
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
                .map((p) => p?.id || p?.jid || p?.lid)
                .filter(Boolean);

            if (!mentions.length) {
                return await reply("*No group members found.*");
            }

            const customNote = (match || "").trim();
            const header = customNote ? `📢 *TAG ALL*\n💬 ${customNote}\n` : `📢 *TAG ALL*\n`;
            const tags = mentions
                .map((u) => `• @${String(u).split(":")[0].split("@")[0]}`)
                .join("\n");

            return await reply(`${header}\n${tags}`, { mentions });
        } catch (err) {
            console.error("[TALL]", err);
            return await reply(`*Failed to tag all:* ${err.message}`);
        }
    }
);
