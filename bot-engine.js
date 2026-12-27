import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_ROOT = process.env.DATA_DIR || __dirname;
const STORE_DIR = path.join(DATA_ROOT, 'store');
const PATH_USERS = path.join(STORE_DIR, 'users.json');
const PATH_PREFIX = path.join(STORE_DIR, 'prefix.json');
const PATH_SAVED = path.join(STORE_DIR, 'saved.json');
const PATH_TIMING = path.join(STORE_DIR, 'timing.json');
const PATH_MULTIGC = path.join(STORE_DIR, 'multigc.json');

fs.mkdirSync(STORE_DIR, { recursive: true });

const readJson = (file, fallback) => {
  try {
    if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {}
  return structuredClone(fallback);
};

const writeJson = (file, data) => {
  try {
    fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
  } catch {}
};

const GLYPH = {
  a:'ᴀ',b:'ʙ',c:'ᴄ',d:'ᴅ',e:'ᴇ',f:'ғ',g:'ɢ',h:'ʜ',i:'ɪ',j:'ᴊ',k:'ᴋ',l:'ʟ',
  m:'ᴍ',n:'ɴ',o:'ᴏ',p:'ᴘ',q:'ǫ',r:'ʀ',s:'ꜱ',t:'ᴛ',u:'ᴜ',v:'ᴠ',w:'ᴡ',x:'x',y:'ʏ',z:'ᴢ',
  A:'ᴀ',B:'ʙ',C:'ᴄ',D:'ᴅ',E:'ᴇ',F:'ғ',G:'ɢ',H:'ʜ',I:'ɪ',J:'ᴊ',K:'ᴋ',L:'ʟ',
  M:'ᴍ',N:'ɴ',O:'ᴏ',P:'ᴘ',Q:'ǫ',R:'ʀ',S:'ꜱ',T:'ᴛ',U:'ᴜ',V:'ᴠ',W:'ᴡ',X:'x',Y:'ʏ',Z:'ᴢ'
};
export const g = (str) => String(str).split('').map((c) => GLYPH[c] ?? c).join('');

const SETS = {
  faces:   ['🤡','🥸','😶‍🌫️','🫠','🥴','🤑','😈','👿','😵‍💫','🤧','🥲','😬','🫡','🧑‍💻','🧐'],
  hearts:  ['🎋','🎍','🪴','🎑','🌾','🍀','🌴','🪦','🌵','🎄','🍄','🍃','🌿','🍁','🌴'],
  hands:   ['🍕','🍔','🌮','🍜','🍣','🍩','🧁','🍰','🧋','🥞','🫔','🥙','🧆','🥗','🫕'],
  flowers: ['🏗️','🏚️','🏠','🏡','🏢','🏣','🏤','🏥','🏦','🏧','🏨','🏩','🏪','🏫','🏬'],
  sky:     ['⚽','🏀','🏈','⚾','🎾','🏐','🏉','🥏','🎱','🏑','🏒','🥍','🏸','🥊','🪃'],
  animals: ['🎸','🎹','🎺','🎻','🥁','🪕','🎷','🪗','🎙️','🎚️','🎛️','📻','🪘','🪈','🎼'],
  fruits:  ['🚂','🛳️','🏎️','🚁','🛻','🚡','🛶','🚤','🚠','🛺','🚜','🏍️','🛵','🚲','🛴'],
  gems:    ['💎','💍','👑','🏆','🥇','🎖️','🔮','💰','💵','💸','🪙','💳','🧿','📿','⚜️'],
  weather: ['⛈️','🌪️','🌈','☀️','🌙','⭐','🌟','💫','☄️','🔥','❄️','🌊','🌀','🌤️','⚡'],
  flags:   ['🏴','🏳️','🚩','🏁','🎌','🏴‍☠️','⛳','🏳️‍🌈','🇮🇳','🇺🇸','🇬🇧','🇯🇵','🇰🇷','🇧🇷','🇩🇪'],
  tech:    ['💻','🖥️','⌨️','🖨️','🖱️','💿','📱','📡','🔌','🔋','💡','🔦','📸','🎥','📺'],
  space:   ['🚀','🛸','🌍','🌎','🌏','🌑','🌒','🌓','🌔','🌕','🌖','🌗','🌘','☀️','⭐'],
  ocean:   ['🐙','🦑','🐠','🐟','🐡','🦈','🐳','🐋','🐬','🦭','🐚','🪸','🦞','🦀','🦐'],
  bugs:    ['🦋','🐛','🐌','🐞','🐜','🪲','🪳','🦟','🦗','🕷️','🦂','🪱','🐝','🐾','🦎'],
  clocks:  ['🕐','🕑','🕒','🕓','🕔','🕕','🕖','🕗','🕘','🕙','🕚','🕛','⏰','⏳','⌚'],
  zodiac:  ['♈','♉','♊','♋','♌','♍','♎','♏','♐','♑','♒','♓','⛎','🔯','✡️'],
  crowns:  ['👑','🫅','🤴','👸','🦁','🤍','🗡️','🛡️','⚔️','🏰','🏯','👹','🧙','🧝','🧛'],
  tools:   ['🔨','🪓','⛏️','🔧','🪛','🔩','⚙️','🗜️','🧲','🪚','🔗','⛓️','🧰','🪤','🪜'],
  party:   ['🎉','🎊','🎈','🎁','🎀','🎂','🧨','🎆','🎇','✨','🪅','🎃','🎄','🎗️','🎟️'],
  magic:   ['🔮','🪄','✨','🌟','💫','⚡','🧿','🎭','🃏','🀄','🎴','👁️','🧙','🦄','🤍']
};

const SET_KEYS = {
  anc1:'faces',anc2:'hearts',anc3:'hands',anc4:'flowers',anc5:'sky',anc6:'animals',anc7:'fruits',
  anc8:'gems',anc9:'weather',anc10:'flags',anc11:'tech',anc12:'space',anc13:'ocean',anc14:'bugs',
  anc15:'clocks',anc16:'zodiac',anc17:'crowns',anc18:'tools',anc19:'party',anc20:'magic'
};

const cleanJid = (jid = '') => {
  const [user, host] = String(jid).split('@');
  return `${user.split(':')[0]}@${host || 's.whatsapp.net'}`;
};

export class ShivaBotController {
  constructor(slotId, sock, delayFn, onLog) {
    this.slotId = slotId;
    this.sock = sock;
    this.delay = delayFn;
    this.onLog = onLog;
    this.nameLoops = new Map();
    this.swipeLoops = new Map();
    this.paused = false;

    this.users = readJson(PATH_USERS, { owners: [], subs: {} });
    this.prefixCfg = readJson(PATH_PREFIX, { prefix: '!' });
    this.saved = readJson(PATH_SAVED, {});
    this.timing = readJson(PATH_TIMING, { anc: 1500, swipe: 6000 });
    this.multigc = readJson(PATH_MULTIGC, { delay: 3000, list: [] });
  }

  get prefix() {
    return this.prefixCfg.prefix || '!';
  }

  get selfJid() {
    return this.sock?.user?.id ? cleanJid(this.sock.user.id) : null;
  }

  stopAllLoops() {
    this.paused = true;
    for (const [, v] of this.nameLoops.entries()) v.active = false;
    this.nameLoops.clear();
    for (const [, v] of this.swipeLoops.entries()) v.active = false;
    this.swipeLoops.clear();
    this.onLog?.(`All loops stopped on ${this.slotId}`);
  }

  async sendText(jid, text, mentions = [], quoted = null) {
    if (!this.sock || this.paused) return;
    await this.sock.sendMessage(
      jid,
      { text, ...(mentions.length ? { mentions } : {}) },
      quoted ? { quoted } : undefined
    );
  }

  menuText() {
    return (
      `🌸┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈🌸\n` +
      `┊  🌷 *S H I V A  𝗕𝗢𝗧 𝘃𝟭𝟭* 🌷\n` +
      `┊  Slot: *${this.slotId.toUpperCase()}*\n` +
      `┊  Prefix: *[ ${this.prefix} ]*\n` +
      `🌸┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈🌸\n\n` +
      `• ${this.prefix}ping — ${g('check speed')}\n` +
      `• ${this.prefix}alive — ${g('slot status')}\n` +
      `• ${this.prefix}setprefix [p] — ${g('change prefix')}\n` +
      `• ${this.prefix}anc1..anc20 [txt] — ${g('group name loop')}\n` +
      `• ${this.prefix}ancstop — ${g('stop name loop')}\n` +
      `• ${this.prefix}save [txt] / ${this.prefix}saved / ${this.prefix}delsaved\n` +
      `• ${this.prefix}shivaswipe / ${this.prefix}stopshiva\n` +
      `• ${this.prefix}killall — ${g('stop all active loops')}`
    );
  }

  async handleMessage(msg) {
    try {
      if (this.paused || !msg?.message) return;
      const mtype = Object.keys(msg.message)[0];
      if (mtype === 'protocolMessage' || mtype === 'senderKeyDistributionMessage') return;

      const chat = msg.key.remoteJid;
      const isGroup = chat.endsWith('@g.us');
      const sender = msg.key.fromMe
        ? this.selfJid
        : cleanJid(isGroup ? msg.key.participant : chat);

      const body = (
        msg.message.conversation ||
        msg.message.extendedTextMessage?.text ||
        msg.message.imageMessage?.caption ||
        ''
      ).trim();

      if (!body.startsWith(this.prefix)) return;

      const isOwner =
        Boolean(msg.key.fromMe) ||
        this.users.owners.map(cleanJid).includes(sender) ||
        this.users.owners.length === 0;

      if (!isOwner) return;

      const cmdLine = body.slice(this.prefix.length).trim();
      const [rawCmd, ...rest] = cmdLine.split(/\s+/);
      const cmd = (rawCmd || '').toLowerCase();
      const argText = rest.join(' ').trim();

      if (cmd === 'menu' || cmd === 'help') {
        await this.sendText(chat, this.menuText(), [], msg);
        return;
      }

      if (cmd === 'ping') {
        const start = Date.now();
        await this.sendText(chat, `⚡ *SHIVA ${this.slotId.toUpperCase()}* — ${Date.now() - start}ms`, [], msg);
        return;
      }

      if (cmd === 'alive') {
        await this.sendText(
          chat,
          `🟢 *SHIVA BOT v11 ONLINE*\n• Slot: *${this.slotId}*\n• Number: +${this.selfJid?.split('@')[0] || '—'}\n• Name Loops: ${this.nameLoops.size}\n• Swipe Loops: ${this.swipeLoops.size}`,
          [],
          msg
        );
        return;
      }

      if (cmd === 'setprefix' && argText) {
        const nextPrefix = argText.slice(0, 3);
        this.prefixCfg.prefix = nextPrefix;
        writeJson(PATH_PREFIX, this.prefixCfg);
        await this.sendText(chat, `✅ Prefix updated to \`${nextPrefix}\``, [], msg);
        return;
      }

      if (cmd === 'save' && argText) {
        if (!Array.isArray(this.saved[chat])) this.saved[chat] = [];
        this.saved[chat].push(argText);
        writeJson(PATH_SAVED, this.saved);
        await this.sendText(chat, `💾 Saved (${this.saved[chat].length}): ${argText}`, [], msg);
        return;
      }

      if (cmd === 'saved') {
        const list = this.saved[chat] || [];
        if (!list.length) {
          await this.sendText(chat, '📭 No saved texts for this chat.', [], msg);
          return;
        }
        await this.sendText(chat, list.map((t, i) => `${i + 1}. ${t}`).join('\n'), [], msg);
        return;
      }

      if (cmd === 'delsaved') {
        delete this.saved[chat];
        writeJson(PATH_SAVED, this.saved);
        await this.sendText(chat, '🗑️ Saved texts cleared.', [], msg);
        return;
      }

      if (SET_KEYS[cmd]) {
        if (!isGroup) {
          await this.sendText(chat, '👥 Group only command.', [], msg);
          return;
        }
        if (!argText) {
          await this.sendText(chat, `Usage: ${this.prefix}${cmd} [text]`, [], msg);
          return;
        }
        const emojis = SETS[SET_KEYS[cmd]];
        const key = `${chat}__${cmd}`;
        this.nameLoops.set(key, { active: true });
        await this.sendText(chat, `🌺 *${cmd}* started on ${this.slotId}`, [], msg);

        (async () => {
          let i = 0;
          while (this.nameLoops.get(key)?.active && !this.paused) {
            const emo = emojis[i++ % emojis.length];
            try {
              await this.sock.groupUpdateSubject(chat, `${emo} ${argText} ${emo}`);
            } catch {}
            await this.delay(Math.max(Number(this.timing.anc) || 1500, 1200));
          }
        })();
        return;
      }

      if (cmd === 'ancstop') {
        for (const [k, v] of this.nameLoops.entries()) {
          if (k.startsWith(chat)) {
            v.active = false;
            this.nameLoops.delete(k);
          }
        }
        await this.sendText(chat, '🥀 Name change loop stopped.', [], msg);
        return;
      }

      if (cmd === 'shivaswipe') {
        const ctx = msg.message.extendedTextMessage?.contextInfo;
        const target = ctx?.participant || ctx?.mentionedJid?.[0] || (!isGroup ? chat : null);
        const list = this.saved[chat] || [];
        if (!target || !list.length) {
          await this.sendText(chat, '↩️ Reply/tag target and ensure `!save` has texts.', [], msg);
          return;
        }
        const key = `${chat}__swipe__${target}`;
        this.swipeLoops.set(key, { active: true });
        await this.sendText(chat, `⚡ ShivaSwipe started on @${target.split('@')[0]}`, [target], msg);

        (async () => {
          let idx = 0;
          while (this.swipeLoops.get(key)?.active && !this.paused) {
            const text = list[idx++ % list.length];
            try {
              await this.sock.sendMessage(chat, { text, mentions: [target] });
            } catch {}
            await this.delay(Math.max(Number(this.timing.swipe) || 6000, 2500));
          }
        })();
        return;
      }

      if (cmd === 'stopshiva') {
        for (const [k, v] of this.swipeLoops.entries()) {
          if (k.startsWith(chat)) {
            v.active = false;
            this.swipeLoops.delete(k);
          }
        }
        await this.sendText(chat, '🛑 ShivaSwipe stopped.', [], msg);
        return;
      }

      if (cmd === 'killall') {
        this.stopAllLoops();
        this.paused = false;
        await this.sendText(chat, '🛑 All loops killed.', [], msg);
      }
    } catch (err) {
      this.onLog?.(`Handler error: ${err.message}`);
    }
  }
}
