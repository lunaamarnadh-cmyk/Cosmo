const fs = require("fs");
const path = require("path");
const { Cosmo } = require("../lib");

const CFG_PATH = path.join(__dirname, "../temp/rfk_anti_cfg.json");

const DEFAULT_CFG = {
  antidelete: { enabled: false, dest: "chat", media: true, viewOnce: true },
  autovoice: { enabled: false, ptt: true, wave: true, quote: true, triggers: {} }
};

function loadCfg() {
  try {
    if (!fs.existsSync(CFG_PATH)) return JSON.parse(JSON.stringify(DEFAULT_CFG));
    const parsed = JSON.parse(fs.readFileSync(CFG_PATH, "utf8"));
    return {
      antidelete: { ...DEFAULT_CFG.antidelete, ...(parsed?.antidelete || {}) },
      autovoice: { ...DEFAULT_CFG.autovoice, ...(parsed?.autovoice || {}) }
    };
  } catch {
    return JSON.parse(JSON.stringify(DEFAULT_CFG));
  }
}

function saveCfg(cfg) {
  fs.mkdirSync(path.dirname(CFG_PATH), { recursive: true });
  fs.writeFileSync(CFG_PATH, JSON.stringify(cfg, null, 2));
}

Cosmo({ pattern: "rfkanti", fromMe: true, desc: "Manage RFK anti-delete config" }, async (m, match) => {
  const parts = String(match || "").trim().split(/\s+/).filter(Boolean);
  const sub = (parts[0] || "status").toLowerCase();
  const val = (parts[1] || "").toLowerCase();
  const cfg = loadCfg();

  if (sub === "on" || sub === "off") {
    cfg.antidelete.enabled = sub === "on";
    saveCfg(cfg);
    return m.reply(`RFK Anti-Delete: *${cfg.antidelete.enabled ? "ON" : "OFF"}*`);
  }
  if (sub === "dest" && ["chat", "dm", "sudo", "both"].includes(val)) {
    cfg.antidelete.dest = val;
    saveCfg(cfg);
    return m.reply(`RFK Anti-Delete dest: *${val}*`);
  }
  return m.reply(
    `RFK Anti-Delete\n• Status: ${cfg.antidelete.enabled ? "ON" : "OFF"}\n• Dest: ${cfg.antidelete.dest}\n\nUse: rfkanti on|off | rfkanti dest chat|dm|sudo|both`
  );
});

Cosmo({ pattern: "rfkav", fromMe: true, desc: "Manage RFK auto-voice config" }, async (m, match) => {
  const parts = String(match || "").trim().split(/\s+/).filter(Boolean);
  const sub = (parts[0] || "status").toLowerCase();
  const cfg = loadCfg();

  if (sub === "on" || sub === "off") {
    cfg.autovoice.enabled = sub === "on";
    saveCfg(cfg);
    return m.reply(`RFK Auto-Voice: *${cfg.autovoice.enabled ? "ON" : "OFF"}*`);
  }
  if (sub === "add" && parts[1] && parts[2]) {
    cfg.autovoice.triggers[parts[1].toLowerCase()] = parts[2];
    saveCfg(cfg);
    return m.reply(`Added trigger *${parts[1].toLowerCase()}*`);
  }
  if (sub === "del" && parts[1]) {
    delete cfg.autovoice.triggers[parts[1].toLowerCase()];
    saveCfg(cfg);
    return m.reply(`Removed trigger *${parts[1].toLowerCase()}*`);
  }
  return m.reply(
    `RFK Auto-Voice: ${cfg.autovoice.enabled ? "ON" : "OFF"} | Triggers: ${Object.keys(cfg.autovoice.triggers).length}`
  );
});
