import express from 'express';
import fs from 'fs';
import path from 'path';
import pino from 'pino';
import { fileURLToPath } from 'url';
import {
  makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  delay,
  fetchLatestBaileysVersion,
  Browsers
} from '@whiskeysockets/baileys';
import { Boom } from '@hapi/boom';
import { ShivaBotController } from './bot-engine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 3000;
const TOTAL_SLOTS = 10;
const DATA_ROOT = process.env.DATA_DIR || __dirname;
const SESSIONS_ROOT = path.join(DATA_ROOT, 'sessions');
const PAIR_PREFIX = 'SHIVABAAP';

fs.mkdirSync(SESSIONS_ROOT, { recursive: true });

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/health', (_req, res) => res.status(200).json({ ok: true }));

const slots = new Map();

function createSlotRecord(slotNumber) {
  const slotId = `slot-${slotNumber}`;
  const authDir = path.join(SESSIONS_ROOT, slotId);
  const hasSavedAuth = fs.existsSync(path.join(authDir, 'creds.json'));

  return {
    slotNumber,
    slotId,
    authDir,
    phone: '',
    status: hasSavedAuth ? 'saved_offline' : 'idle',
    pairingCode: null,
    pairedSuccess: false,
    userJid: null,
    lastError: null,
    retryCount: 0,
    logs: [],
    sock: null,
    controller: null,
    manualStop: false,
    banned: false,
    retryTimer: null
  };
}

function pushLog(slot, message) {
  const line = `[${new Date().toLocaleTimeString()}] ${message}`;
  slot.logs.unshift(line);
  if (slot.logs.length > 50) slot.logs.length = 50;
  console.log(`[${slot.slotId}] ${message}`);
}

function serializeSlot(slot) {
  return {
    slotNumber: slot.slotNumber,
    slotId: slot.slotId,
    phone: slot.phone,
    status: slot.status,
    pairingCode: slot.pairingCode,
    pairedSuccess: slot.pairedSuccess,
    userJid: slot.userJid,
    lastError: slot.lastError,
    banned: slot.banned,
    retryCount: slot.retryCount,
    logs: slot.logs.slice(0, 20)
  };
}

function isBanOrLogoutDisconnect(statusCode, errorMessage = '') {
  const msg = String(errorMessage).toLowerCase();
  if (statusCode === DisconnectReason.loggedOut || statusCode === 401 || statusCode === 403) {
    return true;
  }
  return (
    msg.includes('banned') ||
    msg.includes('account banned') ||
    msg.includes('not-authorized') ||
    msg.includes('device_removed')
  );
}

for (let i = 1; i <= TOTAL_SLOTS; i++) {
  slots.set(i, createSlotRecord(i));
}

async function startSlot(slotNumber, phoneInput = null, requestPair = false) {
  const slot = slots.get(slotNumber);
  if (!slot) throw new Error('Invalid slot');

  if (slot.retryTimer) {
    clearTimeout(slot.retryTimer);
    slot.retryTimer = null;
  }

  slot.manualStop = false;
  slot.banned = false;
  slot.lastError = null;

  if (phoneInput) {
    const cleanPhone = String(phoneInput).replace(/\D/g, '');
    if (cleanPhone.length < 10) {
      throw new Error('Valid phone number with country code daalein (e.g. 919876543210)');
    }
    slot.phone = cleanPhone;
  }

  if (slot.sock) {
    try {
      slot.sock.ev.removeAllListeners();
      slot.sock.end(new Error('restart_slot'));
    } catch {}
    slot.sock = null;
  }

  fs.mkdirSync(slot.authDir, { recursive: true });
  const { state, saveCreds } = await useMultiFileAuthState(slot.authDir);
  const { version } = await fetchLatestBaileysVersion();

  slot.status = requestPair ? 'pairing' : 'connecting';
  slot.pairedSuccess = Boolean(state.creds.registered);
  pushLog(slot, requestPair ? `Requesting pairing code for +${slot.phone}...` : 'Starting WhatsApp session...');

  const sock = makeWASocket({
    auth: state,
    version,
    logger: pino({ level: 'silent' }),
    browser: Browsers.macOS('Safari'),
    printQRInTerminal: false,
    markOnlineOnConnect: true,
    syncFullHistory: false
  });

  slot.sock = sock;
  slot.controller = new ShivaBotController(slot.slotId, sock, delay, (m) => pushLog(slot, m));

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    const msg = messages?.[0];
    if (!msg) return;
    await slot.controller.handleMessage(msg);
  });

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect } = update;

    if (connection === 'open') {
      slot.status = 'connected';
      slot.pairedSuccess = true;
      slot.pairingCode = null;
      slot.retryCount = 0;
      slot.lastError = null;
      slot.userJid = sock.user?.id ? sock.user.id.split(':')[0] + '@s.whatsapp.net' : null;
      slot.controller.paused = false;
      pushLog(slot, `Connected & SHIVA bot active (${slot.userJid || slot.phone})`);
    }

    if (connection === 'close') {
      const boomErr = lastDisconnect?.error instanceof Boom ? lastDisconnect.error : null;
      const code = boomErr?.output?.statusCode ?? 500;
      const errMsg = lastDisconnect?.error?.message || '';

      slot.controller?.stopAllLoops();

      if (slot.manualStop) {
        slot.status = 'stopped';
        pushLog(slot, 'Slot stopped manually.');
        return;
      }

      if (isBanOrLogoutDisconnect(code, errMsg)) {
        slot.banned = true;
        slot.pairedSuccess = false;
        slot.pairingCode = null;
        slot.status = 'banned';
        slot.lastError = `Number banned / logged out (${code})`;
        pushLog(slot, `Number ban/logout detected (${code}). Slot stopped; unpair to reuse.`);
        try {
          fs.rmSync(slot.authDir, { recursive: true, force: true });
        } catch {}
        return;
      }

      slot.retryCount += 1;
      const backoffMs = Math.min(4000 * Math.pow(1.5, Math.min(slot.retryCount, 8)), 60000);
      slot.status = 'reconnecting';
      slot.lastError = `Temporary disconnect (${code}) — auto-reconnecting`;
      pushLog(slot, `Disconnect (${code}). Retrying #${slot.retryCount} in ${Math.round(backoffMs / 1000)}s...`);

      slot.retryTimer = setTimeout(() => {
        if (!slot.manualStop && !slot.banned) {
          startSlot(slotNumber, null, false).catch(() => {});
        }
      }, backoffMs);
    }
  });

  if (requestPair && !state.creds.registered) {
    setTimeout(async () => {
      try {
        await delay(2500);
        let code;
        try {
          code = await sock.requestPairingCode(slot.phone, PAIR_PREFIX);
        } catch {
          code = await sock.requestPairingCode(slot.phone);
        }
        slot.pairingCode = code;
        slot.status = 'pairing';
        pushLog(slot, `Pairing code generated: ${code}`);
      } catch (err) {
        slot.lastError = err.message;
        slot.status = 'reconnecting';
        pushLog(slot, `Pairing code retry pending: ${err.message}`);
      }
    }, 1000);
  }

  return serializeSlot(slot);
}

async function stopSlot(slotNumber) {
  const slot = slots.get(slotNumber);
  if (!slot) throw new Error('Invalid slot');

  slot.manualStop = true;
  if (slot.retryTimer) {
    clearTimeout(slot.retryTimer);
    slot.retryTimer = null;
  }

  slot.controller?.stopAllLoops();

  if (slot.sock) {
    try {
      slot.sock.ev.removeAllListeners();
      slot.sock.end(new Error('manual_stop'));
    } catch {}
    slot.sock = null;
  }

  slot.status = 'stopped';
  slot.pairingCode = null;
  pushLog(slot, 'Bot stopped manually.');
  return serializeSlot(slot);
}

async function unpairSlot(slotNumber) {
  const slot = slots.get(slotNumber);
  if (!slot) throw new Error('Invalid slot');

  slot.manualStop = true;
  slot.banned = false;
  if (slot.retryTimer) {
    clearTimeout(slot.retryTimer);
    slot.retryTimer = null;
  }

  slot.controller?.stopAllLoops();

  if (slot.sock) {
    try {
      await slot.sock.logout().catch(() => {});
    } catch {}
    try {
      slot.sock.ev.removeAllListeners();
      slot.sock.end(new Error('unpair'));
    } catch {}
    slot.sock = null;
  }

  fs.rmSync(slot.authDir, { recursive: true, force: true });
  slot.phone = '';
  slot.userJid = null;
  slot.pairingCode = null;
  slot.pairedSuccess = false;
  slot.lastError = null;
  slot.retryCount = 0;
  slot.status = 'idle';
  pushLog(slot, 'Unpaired & session deleted.');
  return serializeSlot(slot);
}

process.on('uncaughtException', (err) => {
  console.error('[SHIVA-WEB] uncaughtException:', err.message);
});
process.on('unhandledRejection', (reason) => {
  console.error('[SHIVA-WEB] unhandledRejection:', reason);
});

app.get('/api/slots', (_req, res) => {
  res.json([...slots.values()].map(serializeSlot));
});

app.get('/api/slots/:num', (req, res) => {
  const num = Number(req.params.num);
  const slot = slots.get(num);
  if (!slot) return res.status(404).json({ error: 'Slot not found' });
  res.json(serializeSlot(slot));
});

app.post('/api/slots/:num/pair', async (req, res) => {
  try {
    const num = Number(req.params.num);
    const data = await startSlot(num, req.body?.phone, true);
    res.json(data);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/slots/:num/stop', async (req, res) => {
  try {
    const num = Number(req.params.num);
    const data = await stopSlot(num);
    res.json(data);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/slots/:num/unpair', async (req, res) => {
  try {
    const num = Number(req.params.num);
    const data = await unpairSlot(num);
    res.json(data);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`🌸 SHIVA BOT v11 Web Panel running on port ${PORT} (DATA_DIR=${DATA_ROOT})`);
  for (let i = 1; i <= TOTAL_SLOTS; i++) {
    const slot = slots.get(i);
    if (fs.existsSync(path.join(slot.authDir, 'creds.json'))) {
      startSlot(i, null, false).catch(() => {});
    }
  }
});
