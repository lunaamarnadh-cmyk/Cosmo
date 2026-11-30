const plugins = require("../lib/system");
const { System, isPrivate, config } = require("../lib");
const { uptime } = require("os");
const { version } = require("../package.json");
const { isUrl, readMore, clockString } = require("./client/");

System({
    pattern: "menu|m|list",
    fromMe: isPrivate,
    dontAddCommandList: true
}, async (message, match) => {
    let [date, time] = new Date().toLocaleString("en-IN", { timeZone: config.TIMEZONE }).split(",");
    let filterType = match ? match.trim().toUpperCase() : null;

    let menu = `╭━━━〔 ☭ ${config.BOT_INFO.split(";")[0]} ☭ 〕━━━┈⊷
┃☭╭──────────────
┃☭│ *owner* :  ${config.BOT_INFO.split(";")[0]}
┃☭│ *user* : ${message.pushName.replace(/[\r\n]+/gm, "")}
┃☭│ *plugins* : ${plugins.commands.length}
┃☭│ *prefix* : ${message.prefix}
┃☭│ *date* : ${date}
┃☭│ *time* : ${time}
┃☭│ *uptime* : ${clockString(uptime())} 
┃☭│ *version* : ᴠ${version}
┃☭╰──────────────
╰━━━━━━━━━━━━━━━┈⊷
${await readMore()}
╭━━━━━━━━━━━━━━━┈⊷\n╽`;

    let cmnd = [];
    let cmd;
    let category = [];
    plugins.commands.map((command) => {
        if (command.pattern) {
            cmd = command.pattern.toString().match(/(\W*)([A-Za-züşiğ öç1234567890]*)/)[2];
        }

        if (!command.dontAddCommandList && cmd !== undefined) {
            let type = command.type ? command.type.toLowerCase() : "misc";
            if (filterType && type !== filterType) return;

            cmnd.push({ cmd, type });
            if (!category.includes(type)) category.push(type);
        }
    });

    cmnd.sort();
    category.sort().forEach((cmmd) => {
        menu += `
┃  ╭─────────────┈⊷
┃  │  ☭ *${cmmd} ⏎*
┃  ╰┬────────────┈⊷
┃  ┌┤`;
        let comad = cmnd.filter(({ type }) => type == cmmd);
        comad.forEach(({ cmd }) => {
            menu += `\n┃  │ ☭  *${cmd.trim()}*`;
        });
        menu += `\n┃  ╰─────────────┈⊷`;
    });

  menu += `\n┏━━〔 🤖 *RFK BOT* 🤖 〕━━┓\n┃ ✨ *Powered by RFK* ✨\n┗━━━━━━━━━━━━━━━━━━━━┛`;
    let url = "https://lokixer.onrender.com/file/hrywmlezviqge.mp4";

    if (url && isUrl(url)) {
        let options = config.BOT_INFO.includes("&gif")
            ? { gifPlayback: true, caption: menu }
            : { caption: menu };
        url = url.replace(/&gif/g, "");
        return await message.sendFromUrl(url, options);
    } else {
        return await message.send(menu);
    }
});
