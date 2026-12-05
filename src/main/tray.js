const { app, Tray, Menu, nativeImage } = require('electron');
const zlib = require('zlib');
const { APP_NAME } = require('./constants');
const { toggleBubbleVisibility } = require('./bubbleWindow');
const { openSettingsWindow } = require('./settingsWindow');

let tray = null;
let trayIcon = null;

/**
 * Build a crisp 32x32 orbit PNG icon in memory for the system tray and Settings window.
 */
function createTrayIcon() {
  const size = 32;
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const cx = 15.5;
  const cy = 15.5;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0;

    for (let x = 0; x < size; x++) {
      const idx = rowStart + 1 + x * 4;
      const dist = Math.hypot(x - cx, y - cy);

      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;

      if (dist <= 14.5) {
        const edgeAlpha = Math.min(1, Math.max(0, 14.5 - dist));
        r = 24;
        g = 30;
        b = 46;
        a = Math.round(255 * edgeAlpha);
      }

      const ringDiff = Math.abs(dist - 9.2);
      if (ringDiff < 1.3 && dist <= 14.5) {
        const t = Math.max(0, 1 - ringDiff / 1.3);
        r = Math.round(r * (1 - t) + 125 * t);
        g = Math.round(g * (1 - t) + 211 * t);
        b = Math.round(b * (1 - t) + 252 * t);
        a = Math.max(a, Math.round(255 * t));
      }

      if (dist <= 3.2) {
        const t = Math.min(1, Math.max(0, 3.2 - dist));
        r = Math.round(r * (1 - t) + 248 * t);
        g = Math.round(g * (1 - t) + 250 * t);
        b = Math.round(b * (1 - t) + 252 * t);
      }

      const satDist = Math.hypot(x - (cx + 6.5), y - (cy - 6.5));
      if (satDist <= 2.6) {
        const t = Math.min(1, Math.max(0, 2.6 - satDist));
        r = Math.round(r * (1 - t) + 56 * t);
        g = Math.round(g * (1 - t) + 189 * t);
        b = Math.round(b * (1 - t) + 248 * t);
      }

      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = a;
    }
  }

  function crc32(buf) {
    let crc = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      crc ^= buf[i];
      for (let j = 0; j < 8; j++) {
        crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
      }
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function chunk(type, data) {
    const typeBuf = Buffer.from(type, 'ascii');
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeUInt32BE(data.length, 0);
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;

  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);

  return nativeImage.createFromBuffer(png);
}

function createTray() {
  trayIcon = createTrayIcon();
  tray = new Tray(trayIcon);
  tray.setToolTip(APP_NAME);

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Show/Hide bubble',
      click: toggleBubbleVisibility,
    },
    {
      label: 'Settings',
      click: () => openSettingsWindow(trayIcon),
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => app.quit(),
    },
  ]);

  tray.setContextMenu(contextMenu);
  tray.on('click', toggleBubbleVisibility);
  return tray;
}

module.exports = {
  createTray,
};
