Cosmo(
    {
        pattern: "groups",
        fromMe: true,
        desc: "Show total WhatsApp groups count and list all groups",
        type: "info"
    },
    async (message) => {
        const reply = async (txt) => {
            if (typeof message.reply === "function") return await message.reply(txt);
            const sock = message.sock || message.client;
            const jid = message.jid || message.chat || message.key?.remoteJid;
            if (sock && jid) {
                return await sock.sendMessage(jid, { text: txt }, { quoted: message.msg || message });
            }
        };

        try {
            const sock = message.sock || message.client;
            if (!sock || typeof sock.groupFetchAllParticipating !== "function") {
                return await reply("*Group fetch is not supported on this socket.*");
            }

            const participating = await sock.groupFetchAllParticipating();
            const groupList = Object.values(participating || {});

            if (!groupList.length) {
                return await reply("*No WhatsApp groups found.*");
            }

            groupList.sort((a, b) => (a.subject || "").localeCompare(b.subject || ""));

            const lines = groupList.map((g, idx) => {
                const name = g.subject || "Untitled Group";
                const count = Array.isArray(g.participants)
                    ? g.participants.length
                    : (g.size || 0);
                return `${idx + 1}. *${name}* (${count} members)`;
            });

            const header = `👥 *WHATSAPP GROUPS LIST*\n\n• *Total Groups:* ${groupList.length}\n\n`;
            const body = lines.join("\n");
            const fullText = header + body;

            if (fullText.length <= 3800) {
                return await reply(fullText);
            }

            await reply(header);
            const chunkSize = 40;
            for (let i = 0; i < lines.length; i += chunkSize) {
                await reply(lines.slice(i, i + chunkSize).join("\n"));
            }
        } catch (err) {
            console.error("[GROUPS]", err);
            return await reply(`*Failed to fetch groups:* ${err.message}`);
        }
    }
);
