const { execFile } = require('child_process');
const { promisify } = require('util');
const { createPowerShellWorker } = require('./psWorker');

const execFileAsync = promisify(execFile);

const AUDIO_ENDPOINT_CSHARP = `
using System;
using System.Runtime.InteropServices;

public class DeshAudioHelper {
  [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
  class MMDeviceEnumerator {}

  [Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IMMDeviceEnumerator {
    int NotImpl1();
    [PreserveSig] int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice ppDevice);
  }

  [Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IMMDevice {
    [PreserveSig] int Activate(ref Guid iid, int dwClsCtx, IntPtr pActivationParams, [MarshalAs(UnmanagedType.IUnknown)] out object ppInterface);
  }

  [Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IAudioEndpointVolume {
    int RegisterControlChangeNotify(IntPtr pNotify);
    int UnregisterControlChangeNotify(IntPtr pNotify);
    int GetChannelCount(out uint pnChannelCount);
    int SetMasterVolumeLevel(float fLevelDB, ref Guid pguidEventContext);
    int SetMasterVolumeLevelScalar(float fLevel, ref Guid pguidEventContext);
    int GetMasterVolumeLevel(out float pfLevelDB);
    int GetMasterVolumeLevelScalar(out float pfLevel);
    int SetChannelVolumeLevel(uint nChannel, float fLevelDB, ref Guid pguidEventContext);
    int SetChannelVolumeLevelScalar(uint nChannel, float fLevel, ref Guid pguidEventContext);
    int GetChannelVolumeLevel(uint nChannel, out float pfLevelDB);
    int GetChannelVolumeLevelScalar(uint nChannel, out float pfLevel);
    int SetMute([MarshalAs(UnmanagedType.Bool)] bool bMute, ref Guid pguidEventContext);
    int GetMute([MarshalAs(UnmanagedType.Bool)] out bool pbMute);
  }

  private static IAudioEndpointVolume GetEndpoint() {
    var enumerator = (IMMDeviceEnumerator)(new MMDeviceEnumerator());
    IMMDevice dev;
    enumerator.GetDefaultAudioEndpoint(0, 1, out dev);
    var iid = new Guid("5CDF2C82-841E-4546-9722-0CF74078229A");
    object obj;
    dev.Activate(ref iid, 23, IntPtr.Zero, out obj);
    return (IAudioEndpointVolume)obj;
  }

  public static bool GetMute() {
    bool muted;
    GetEndpoint().GetMute(out muted);
    return muted;
  }

  public static bool ToggleMute() {
    var epv = GetEndpoint();
    bool current;
    epv.GetMute(out current);
    bool next = !current;
    Guid ctx = Guid.Empty;
    epv.SetMute(next, ref ctx);
    return next;
  }
}
`;

function escapePowerShellSingleQuotes(value) {
  return String(value).replace(/'/g, "''");
}

async function runPowerShell(command, timeoutMs = 12000) {
  const { stdout } = await execFileAsync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', command],
    { windowsHide: true, timeout: timeoutMs }
  );
  return (stdout || '').trim();
}

const PS_AUDIO_BOOTSTRAP = `
$ErrorActionPreference = 'SilentlyContinue'
Add-Type -TypeDefinition @'
${AUDIO_ENDPOINT_CSHARP}
'@
while ($null -ne ($line = [Console]::In.ReadLine())) {
  if ([string]::IsNullOrWhiteSpace($line)) { continue }
  try {
    $cmd = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($line))
    $res = if ($cmd -eq 'TOGGLE') { [DeshAudioHelper]::ToggleMute() } else { [DeshAudioHelper]::GetMute() }
    [Console]::Out.WriteLine("OK:$res")
  } catch {
    [Console]::Out.WriteLine("ERR")
  }
  [Console]::Out.Flush()
}
`;

const audioWorker = createPowerShellWorker(PS_AUDIO_BOOTSTRAP);

function prewarmAudioWorker() {
  audioWorker.prewarm();
}

function stopAudioWorker() {
  audioWorker.stop();
}

/**
 * Query whether Windows default playback audio is currently muted via persistent worker.
 */
async function getAudioMuteState() {
  const res = await audioWorker.request('GET');
  return { muted: res.toLowerCase() === 'ok:true' };
}

/**
 * Toggle Windows default playback mute state via persistent worker (~25ms).
 */
async function toggleAudioMute() {
  const res = await audioWorker.request('TOGGLE');
  return { muted: res.toLowerCase() === 'ok:true' };
}

/**
 * List Windows physical/virtual network adapters with live status.
 */
async function getNetworkAdapters() {
  const cmd =
    'Get-NetAdapter | Select-Object Name, InterfaceDescription, Status, AdminStatus | ConvertTo-Json -Compress';
  const raw = await runPowerShell(cmd);
  if (!raw) return [];
  const parsed = JSON.parse(raw);
  const list = Array.isArray(parsed) ? parsed : [parsed];
  return list
    .filter((item) => item && item.Name)
    .map((item) => {
      const status = String(item.Status || 'Unknown');
      const enabled = status.toLowerCase() !== 'disabled';
      return {
        name: String(item.Name),
        description: String(item.InterfaceDescription || ''),
        status,
        enabled,
      };
    });
}

/**
 * Enable or disable a Windows network adapter by exact name (elevating via UAC if required).
 */
async function setNetworkAdapterEnabled(adapterName, enable) {
  const adapters = await getNetworkAdapters();
  const target = adapters.find((item) => item.name === adapterName);
  if (!target) {
    throw new Error(`Network adapter "${adapterName}" not found.`);
  }

  const cmdlet = enable ? 'Enable-NetAdapter' : 'Disable-NetAdapter';
  const escaped = escapePowerShellSingleQuotes(target.name);
  const directCmd = `${cmdlet} -Name '${escaped}' -Confirm:$false -ErrorAction Stop`;

  try {
    await runPowerShell(directCmd);
  } catch (err) {
    const elevatedArg = `-NoProfile -ExecutionPolicy Bypass -Command "${cmdlet} -Name '${escaped}' -Confirm:$false"`;
    const elevateCmd = `Start-Process powershell.exe -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList '${escapePowerShellSingleQuotes(elevatedArg)}'`;
    try {
      await runPowerShell(elevateCmd, 30000);
    } catch {
      throw err;
    }
  }

  return getNetworkAdapters();
}

const DND_NOTIFY_PS = `
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public class DeshSettingNotify {
  [DllImport("user32.dll", CharSet = CharSet.Auto, SetLastError = true)]
  public static extern IntPtr SendMessageTimeout(IntPtr hWnd, uint Msg, UIntPtr wParam, string lParam, uint fuFlags, uint uTimeout, out UIntPtr lpdwResult);
}
'@
$r = [UIntPtr]::Zero
[DeshSettingNotify]::SendMessageTimeout([IntPtr]0xffff, 0x001A, [UIntPtr]::Zero, 'Software\\Microsoft\\Windows\\CurrentVersion\\Notifications\\Settings', 2, 1000, [ref]$r) | Out-Null
`;

const DND_PUSH_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\PushNotifications';
const DND_NOTIF_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Notifications\\Settings';

async function readRegDword(keyPath, valueName) {
  try {
    const { stdout } = await execFileAsync(
      'reg.exe',
      ['query', keyPath, '/v', valueName],
      { windowsHide: true, timeout: 4000 }
    );
    const match = /REG_DWORD\s+0x([0-9a-fA-F]+)/i.exec(stdout || '');
    return match ? parseInt(match[1], 16) : null;
  } catch {
    return null;
  }
}

async function writeRegDword(keyPath, valueName, numValue) {
  await execFileAsync(
    'reg.exe',
    ['add', keyPath, '/v', valueName, '/t', 'REG_DWORD', '/d', String(numValue), '/f'],
    { windowsHide: true, timeout: 4000 }
  );
}

/**
 * Query whether Windows notifications / Do Not Disturb suppression is enabled.
 */
async function getDoNotDisturbState() {
  const [toastEnabled, nocToasts] = await Promise.all([
    readRegDword(DND_PUSH_KEY, 'ToastEnabled'),
    readRegDword(DND_NOTIF_KEY, 'NOC_GLOBAL_SETTING_TOASTS_ENABLED'),
  ]);
  return { dnd: toastEnabled === 0 || nocToasts === 0 };
}

/**
 * Toggle Windows Do Not Disturb (global toast suppression) on or off and broadcast setting change.
 */
async function toggleDoNotDisturb() {
  const current = await getDoNotDisturbState();
  const nextDnd = !current.dnd;
  const regVal = nextDnd ? 0 : 1;

  await Promise.all([
    writeRegDword(DND_PUSH_KEY, 'ToastEnabled', regVal),
    writeRegDword(DND_NOTIF_KEY, 'NOC_GLOBAL_SETTING_TOASTS_ENABLED', regVal),
  ]);

  // Notify shell asynchronously without blocking UI button responsiveness
  runPowerShell(DND_NOTIFY_PS, 8000).catch(() => {});
  return { dnd: nextDnd };
}

module.exports = {
  prewarmAudioWorker,
  stopAudioWorker,
  getAudioMuteState,
  toggleAudioMute,
  getDoNotDisturbState,
  toggleDoNotDisturb,
  getNetworkAdapters,
  setNetworkAdapterEnabled,
};
