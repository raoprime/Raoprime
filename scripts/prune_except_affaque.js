/**
 * Utility Script: Removes all chat threads across local JSON storage, orphaned vault files,
 * and Firebase Firestore while preserving 'Affaque Ahmed' and all affiliated assets/messages.
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const admin = require('firebase-admin');
const { getFirestore } = require('firebase-admin/firestore');

const ROOT = path.join(__dirname, '..');
const STORAGE = path.join(ROOT, 'storage');
const VAULT = path.join(STORAGE, 'vault');
const MSGS_FILE = path.join(STORAGE, 'messages.json');
const INTEL_FILE = path.join(STORAGE, 'client_intel.json');
const VER_FILE = path.join(STORAGE, 'verifications.json');
const ENDED_FILE = path.join(STORAGE, 'ended_chats.json');

function isAffaqueKey(k) {
  const c = String(k || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  return ['affaqueahmed', 'afaqahmed', 'affaque', 'afaq', 'client172627'].includes(c) || c.includes('affaque') || c.includes('afaq');
}

(async () => {
  const msgs = fs.existsSync(MSGS_FILE) ? JSON.parse(fs.readFileSync(MSGS_FILE, 'utf8')) : {};
  const keptMsgs = [];
  const seenIds = new Set();
  for (const [k, list] of Object.entries(msgs)) {
    if (isAffaqueKey(k) && Array.isArray(list)) {
      for (const m of list) {
        if (m && !seenIds.has(m.id)) {
          seenIds.add(m.id);
          keptMsgs.push({ ...m, chatId: 'Affaque Ahmed' });
        }
      }
    }
  }
  keptMsgs.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
  const newMsgs = keptMsgs.length ? { 'Affaque Ahmed': keptMsgs } : {};
  fs.writeFileSync(MSGS_FILE, JSON.stringify(newMsgs, null, 2), 'utf8');

  const keptStoredFiles = new Set();
  for (const m of keptMsgs) {
    if (m.file && m.file.storedName) keptStoredFiles.add(path.basename(m.file.storedName));
  }
  let unlinkedVault = 0;
  if (fs.existsSync(VAULT)) {
    for (const f of fs.readdirSync(VAULT)) {
      if (f === '.gitkeep' || keptStoredFiles.has(f)) continue;
      try { fs.unlinkSync(path.join(VAULT, f)); unlinkedVault++; } catch (e) {}
    }
  }

  const intel = fs.existsSync(INTEL_FILE) ? JSON.parse(fs.readFileSync(INTEL_FILE, 'utf8')) : {};
  const newIntel = {};
  for (const [k, v] of Object.entries(intel)) {
    if (isAffaqueKey(k)) newIntel['Affaque Ahmed'] = { ...v, chatId: 'Affaque Ahmed' };
  }
  fs.writeFileSync(INTEL_FILE, JSON.stringify(newIntel, null, 2), 'utf8');

  const ver = fs.existsSync(VER_FILE) ? JSON.parse(fs.readFileSync(VER_FILE, 'utf8')) : {};
  const newVer = {};
  for (const [k, v] of Object.entries(ver)) {
    if (isAffaqueKey(k)) newVer['Affaque Ahmed'] = v;
  }
  fs.writeFileSync(VER_FILE, JSON.stringify(newVer, null, 2), 'utf8');

  const ended = fs.existsSync(ENDED_FILE) ? JSON.parse(fs.readFileSync(ENDED_FILE, 'utf8')) : [];
  fs.writeFileSync(ENDED_FILE, JSON.stringify(Array.isArray(ended) ? ended.filter(isAffaqueKey) : [], null, 2), 'utf8');

  let fbChatsDeleted = 0;
  let fbMsgsDeleted = 0;
  let fbKeptMsgs = 0;
  const keyPath = path.join(ROOT, 'firebase-key.json');
  if (fs.existsSync(keyPath)) {
    const keyData = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
    if (!admin.apps.length) {
      admin.initializeApp({ credential: admin.credential.cert(keyData) });
    }
    const db = getFirestore(admin.apps[0]);

    const chatSnap = await db.collection('raoprime_chats').get();
    let batch = db.batch();
    let ops = 0;
    for (const d of chatSnap.docs) {
      if (!isAffaqueKey(d.id)) {
        batch.delete(d.ref);
        fbChatsDeleted++;
        ops++;
        if (ops >= 400) { await batch.commit(); batch = db.batch(); ops = 0; }
      }
    }
    if (ops > 0) await batch.commit();

    const msgSnap = await db.collection('raoprime_messages').get();
    batch = db.batch();
    ops = 0;
    for (const d of msgSnap.docs) {
      const cid = d.data()?.chatId || '';
      if (!isAffaqueKey(cid)) {
        batch.delete(d.ref);
        fbMsgsDeleted++;
        ops++;
        if (ops >= 400) { await batch.commit(); batch = db.batch(); ops = 0; }
      } else {
        fbKeptMsgs++;
      }
    }
    if (ops > 0) await batch.commit();
  }

  console.log(JSON.stringify({
    keptChats: Object.keys(newMsgs),
    keptMessages: keptMsgs.length,
    vaultFilesKept: keptStoredFiles.size,
    vaultFilesRemoved: unlinkedVault,
    fbChatsDeleted,
    fbMsgsDeleted,
    fbKeptMsgs
  }));
})();
