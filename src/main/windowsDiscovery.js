const { app, shell } = require('electron');
const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');
const { isDirectoryPath } = require('./configStore');

let cachedWindowsApps = null;

/**
 * Resolve a Windows Start AppID to a local filesystem path when available,
 * otherwise return a launchable shell:AppsFolder URI.
 */
function resolveWindowsAppPath(appId) {
  const winDir = process.env.WINDIR || 'C:\\Windows';
  const knownFolders = {
    '{6D809377-6AF0-444B-8957-A3773F02200E}': process.env.ProgramFiles || 'C:\\Program Files',
    '{905E63B6-C1BF-494E-B29C-65B732D3D21A}': process.env.ProgramFiles || 'C:\\Program Files',
    '{7C5A40EF-A0FB-4BFC-874A-C0F2E0B9FA8E}':
      process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)',
    '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}': path.join(winDir, 'System32'),
    '{D65231B0-B2F1-4857-A4CE-A8E7C6EA7D27}': path.join(winDir, 'SysWOW64'),
    '{F38BF404-1D43-42F2-9305-67DE0B28FC23}': winDir,
  };

  for (const [guid, baseDir] of Object.entries(knownFolders)) {
    if (appId.toUpperCase().startsWith(`${guid}\\`)) {
      const candidate = path.join(baseDir, appId.slice(guid.length + 1));
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    }
  }

  if (/^[a-zA-Z]:\\/.test(appId) && fs.existsSync(appId)) {
    return appId;
  }

  return `shell:AppsFolder\\${appId}`;
}

/**
 * Query installed Windows applications via Start Menu / AppsFolder.
 */
function discoverWindowsApps(forceRefresh = false) {
  if (cachedWindowsApps && !forceRefresh) {
    return Promise.resolve(cachedWindowsApps);
  }

  return new Promise((resolve) => {
    const psCommand =
      '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; ' +
      'Get-StartApps | Sort-Object Name | ConvertTo-Json -Compress';

    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', psCommand],
      { maxBuffer: 4 * 1024 * 1024 },
      (err, stdout) => {
        if (err || !stdout) {
          console.error('Failed to discover Windows apps:', err);
          resolve(cachedWindowsApps || []);
          return;
        }

        try {
          const parsed = JSON.parse(stdout.trim());
          const rawList = Array.isArray(parsed) ? parsed : [parsed];
          const seen = new Set();
          const apps = [];

          for (const item of rawList) {
            const name = item && item.Name ? String(item.Name).trim() : '';
            const appId = item && item.AppID ? String(item.AppID).trim() : '';
            if (!name || !appId) continue;

            if (/^(https?|file):\/\//i.test(appId)) continue;
            if (/\.(txt|html?|chm|hlp|pdf|url)$/i.test(appId)) continue;
            if (
              /^uninstall\b/i.test(name) ||
              /\\unins\d*\.exe$/i.test(appId) ||
              /\\uninstall\.exe$/i.test(appId)
            ) {
              continue;
            }

            const resolvedPath = resolveWindowsAppPath(appId);
            const dedupeKey = `${name.toLowerCase()}|${resolvedPath.toLowerCase()}`;
            if (seen.has(dedupeKey)) continue;
            seen.add(dedupeKey);

            apps.push({ name, path: resolvedPath });
          }

          cachedWindowsApps = apps;
          resolve(apps);
        } catch (parseErr) {
          console.error('Failed to parse Windows apps JSON:', parseErr);
          resolve(cachedWindowsApps || []);
        }
      }
    );
  });
}

/**
 * Discover standard Windows user folders and recent directory shortcuts for the 3rd arc.
 */
function discoverFrequentFolders() {
  const candidates = [];
  const userFolders = [
    { name: 'Desktop', key: 'desktop' },
    { name: 'Documents', key: 'documents' },
    { name: 'Downloads', key: 'downloads' },
    { name: 'Pictures', key: 'pictures' },
    { name: 'Music', key: 'music' },
    { name: 'Videos', key: 'videos' },
    { name: 'User Home', key: 'home' },
  ];

  for (const folder of userFolders) {
    try {
      const folderPath = app.getPath(folder.key);
      if (isDirectoryPath(folderPath)) {
        candidates.push({ name: folder.name, path: folderPath, type: 'folder' });
      }
    } catch {}
  }

  const recentDir = path.join(process.env.APPDATA || '', 'Microsoft', 'Windows', 'Recent');
  if (isDirectoryPath(recentDir)) {
    try {
      const lnkFiles = fs
        .readdirSync(recentDir)
        .filter((f) => f.toLowerCase().endsWith('.lnk'))
        .map((f) => {
          const full = path.join(recentDir, f);
          return { full, mtime: fs.statSync(full).mtimeMs };
        })
        .sort((a, b) => b.mtime - a.mtime)
        .slice(0, 40);

      for (const file of lnkFiles) {
        try {
          const info = shell.readShortcutLink(file.full);
          if (info && info.target && isDirectoryPath(info.target)) {
            candidates.push({
              name: path.basename(info.target) || info.target,
              path: info.target,
              type: 'folder',
            });
          }
        } catch {}
      }
    } catch {}
  }

  const seen = new Set();
  const unique = [];
  for (const item of candidates) {
    const key = item.path.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }
  return unique;
}

module.exports = {
  discoverWindowsApps,
  discoverFrequentFolders,
};
