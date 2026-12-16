const { app, clipboard } = require('electron');
const fs = require('fs');
const path = require('path');

const MAX_CLIPBOARD_ITEMS = 15;
const CLIPBOARD_POLL_MS = 750;

let clipboardTimer = null;
let lastSeenText = '';
let clipboardHistory = [];
let onClipboardChange = null;

function getClipboardPath() {
  return path.join(app.getPath('userData'), 'clipboard-history.json');
}

function ensureDir(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function loadClipboardFromDisk() {
  try {
    const filePath = getClipboardPath();
    if (!fs.existsSync(filePath)) return [];
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.text === 'string' && item.text.trim())
      .slice(0, MAX_CLIPBOARD_ITEMS);
  } catch {
    return [];
  }
}

function persistClipboard() {
  try {
    const filePath = getClipboardPath();
    ensureDir(filePath);
    fs.writeFileSync(filePath, JSON.stringify(clipboardHistory, null, 2) + '\n', 'utf8');
  } catch (err) {
    console.warn('Failed to persist clipboard history:', err.message);
  }
}

function notifyClipboardChange() {
  if (onClipboardChange) {
    onClipboardChange(getClipboardHistory());
  }
}

function recordClipboardText(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) return false;
  const text = rawText;
  const existingIdx = clipboardHistory.findIndex((item) => item.text === text);
  if (existingIdx === 0) return false;

  if (existingIdx > 0) {
    clipboardHistory.splice(existingIdx, 1);
  }

  clipboardHistory.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    text,
    timestamp: Date.now(),
  });

  if (clipboardHistory.length > MAX_CLIPBOARD_ITEMS) {
    clipboardHistory = clipboardHistory.slice(0, MAX_CLIPBOARD_ITEMS);
  }

  persistClipboard();
  notifyClipboardChange();
  return true;
}

function startClipboardWatcher(listener) {
  onClipboardChange = listener || null;
  clipboardHistory = loadClipboardFromDisk();

  try {
    const initial = clipboard.readText();
    if (initial && initial.trim()) {
      lastSeenText = initial;
      recordClipboardText(initial);
    }
  } catch {}

  if (clipboardTimer) clearInterval(clipboardTimer);
  clipboardTimer = setInterval(() => {
    try {
      const current = clipboard.readText();
      if (current !== lastSeenText) {
        lastSeenText = current;
        recordClipboardText(current);
      }
    } catch {}
  }, CLIPBOARD_POLL_MS);
}

function stopClipboardWatcher() {
  if (clipboardTimer) {
    clearInterval(clipboardTimer);
    clipboardTimer = null;
  }
}

function getClipboardHistory() {
  return clipboardHistory.slice();
}

function copyClipboardItem(text) {
  if (typeof text !== 'string') return false;
  lastSeenText = text;
  clipboard.writeText(text);
  recordClipboardText(text);
  return true;
}

function deleteClipboardItem(id) {
  const prevLen = clipboardHistory.length;
  clipboardHistory = clipboardHistory.filter((item) => item.id !== id);
  if (clipboardHistory.length !== prevLen) {
    persistClipboard();
    notifyClipboardChange();
  }
  return getClipboardHistory();
}

function clearClipboardHistory() {
  clipboardHistory = [];
  persistClipboard();
  notifyClipboardChange();
  return [];
}

module.exports = {
  startClipboardWatcher,
  stopClipboardWatcher,
  getClipboardHistory,
  copyClipboardItem,
  deleteClipboardItem,
  clearClipboardHistory,
};
