const { app } = require('electron');
const { createPowerShellWorker } = require('./psWorker');
const { readConfig, isDirectoryPath, normalizeArcEntries } = require('./configStore');

const iconCache = new Map();

const PS_BOOTSTRAP = `
$ErrorActionPreference = 'SilentlyContinue'
[Console]::InputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;

public class DeshShellIcon {
    [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("bcc18b79-ba16-442f-80c4-8a59c30c463b")]
    interface IShellItemImageFactory {
        void GetImage([In, MarshalAs(UnmanagedType.Struct)] SIZE size, [In] int flags, [Out] out IntPtr phbm);
    }
    [StructLayout(LayoutKind.Sequential)] public struct SIZE { public int cx; public int cy; }
    [StructLayout(LayoutKind.Sequential)] struct BITMAP { public int bmType, bmWidth, bmHeight, bmWidthBytes; public ushort bmPlanes, bmBitsPixel; public IntPtr bmBits; }
    [StructLayout(LayoutKind.Sequential)] struct BITMAPINFOHEADER { public uint biSize; public int biWidth, biHeight; public ushort biPlanes, biBitCount; public uint biCompression, biSizeImage; public int biXPelsPerMeter, biYPelsPerMeter, biClrUsed, biClrImportant; }
    [DllImport("shell32.dll", CharSet = CharSet.Unicode, PreserveSig = false)] static extern void SHCreateItemFromParsingName([MarshalAs(UnmanagedType.LPWStr)] string pszPath, IntPtr pbc, [MarshalAs(UnmanagedType.LPStruct)] Guid riid, [Out, MarshalAs(UnmanagedType.Interface)] out IShellItemImageFactory ppv);
    [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr hObject);
    [DllImport("gdi32.dll")] static extern int GetObject(IntPtr hObj, int cbBuffer, out BITMAP lpvObject);
    [DllImport("gdi32.dll")] static extern IntPtr CreateCompatibleDC(IntPtr hdc);
    [DllImport("gdi32.dll")] static extern bool DeleteDC(IntPtr hdc);
    [DllImport("gdi32.dll")] static extern int GetDIBits(IntPtr hdc, IntPtr hbmp, uint uStartScan, uint cScanLines, byte[] lpvBits, ref BITMAPINFOHEADER lpbi, uint uUsage);

    public static string GetBase64Icon(string parsingName, int size) {
        IShellItemImageFactory factory;
        SHCreateItemFromParsingName(parsingName, IntPtr.Zero, new Guid("bcc18b79-ba16-442f-80c4-8a59c30c463b"), out factory);
        IntPtr hBitmap;
        factory.GetImage(new SIZE { cx = size, cy = size }, 0x04, out hBitmap);
        try {
            BITMAP bm;
            GetObject(hBitmap, Marshal.SizeOf(typeof(BITMAP)), out bm);
            int w = bm.bmWidth, h = bm.bmHeight;
            BITMAPINFOHEADER bi = new BITMAPINFOHEADER { biSize = (uint)Marshal.SizeOf(typeof(BITMAPINFOHEADER)), biWidth = w, biHeight = -h, biPlanes = 1, biBitCount = 32, biCompression = 0 };
            byte[] pixels = new byte[w * h * 4];
            IntPtr hdc = CreateCompatibleDC(IntPtr.Zero);
            try { GetDIBits(hdc, hBitmap, 0, (uint)h, pixels, ref bi, 0); } finally { DeleteDC(hdc); }
            bool hasAlpha = false;
            for (int i = 3; i < pixels.Length; i += 4) { if (pixels[i] != 0) { hasAlpha = true; break; } }
            if (!hasAlpha) { for (int i = 3; i < pixels.Length; i += 4) pixels[i] = 255; }
            using (Bitmap bmp = new Bitmap(w, h, PixelFormat.Format32bppArgb)) {
                BitmapData data = bmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
                Marshal.Copy(pixels, 0, data.Scan0, pixels.Length);
                bmp.UnlockBits(data);
                using (MemoryStream ms = new MemoryStream()) { bmp.Save(ms, ImageFormat.Png); return Convert.ToBase64String(ms.ToArray()); }
            }
        } finally { DeleteObject(hBitmap); }
    }
}
'@ -ReferencedAssemblies System.Drawing
while ($null -ne ($line = [Console]::In.ReadLine())) {
    if ([string]::IsNullOrWhiteSpace($line)) { continue }
    try {
        $target = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($line))
        $b64 = [DeshShellIcon]::GetBase64Icon($target, 48)
        [Console]::Out.WriteLine("OK:$b64")
    } catch {
        [Console]::Out.WriteLine("ERR")
    }
    [Console]::Out.Flush()
}
`;

const shellIconWorker = createPowerShellWorker(PS_BOOTSTRAP);

function ensureShellIconWorker() {
  shellIconWorker.prewarm();
}

async function getShellIconDataUrl(parsingName) {
  try {
    const response = await shellIconWorker.request(parsingName);
    if (response && response.startsWith('OK:')) {
      return `data:image/png;base64,${response.slice(3)}`;
    }
  } catch (err) {
    console.warn(`Shell icon extraction failed for ${parsingName}:`, err.message);
  }
  return null;
}

/**
 * Resolve and cache a native file, folder, or shell:AppsFolder icon as a PNG data URL.
 */
async function getFileIconDataUrl(appPath) {
  if (!appPath) return null;
  if (iconCache.has(appPath)) return iconCache.get(appPath);

  let icon = null;
  if (/^shell:/i.test(appPath) || isDirectoryPath(appPath)) {
    icon = await getShellIconDataUrl(appPath);
  } else {
    try {
      const nativeImg = await app.getFileIcon(appPath, { size: 'large' });
      if (nativeImg && !nativeImg.isEmpty()) {
        icon = nativeImg.toDataURL();
      }
    } catch (err) {
      console.warn(`Could not load icon for ${appPath}:`, err.message);
    }
    if (!icon) {
      icon = await getShellIconDataUrl(appPath);
    }
  }

  iconCache.set(appPath, icon);
  return icon;
}

async function getAppsWithIcons() {
  const config = readConfig();
  const normalized = normalizeArcEntries(config.apps);
  return Promise.all(
    normalized.map(async (entry) => ({
      ...entry,
      icon: await getFileIconDataUrl(entry.path),
    }))
  );
}

function stopShellIconWorker() {
  shellIconWorker.stop();
}

module.exports = {
  ensureShellIconWorker,
  getFileIconDataUrl,
  getAppsWithIcons,
  stopShellIconWorker,
};
