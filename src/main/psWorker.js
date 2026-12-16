const { spawn } = require('child_process');

/**
 * Create a lazy persistent PowerShell stdio line-request worker.
 * Each request writes one Base64-encoded UTF-8 payload line and resolves with one response line.
 */
function createPowerShellWorker(psBootstrapScript) {
  let active = null;
  let queue = Promise.resolve();

  function ensure() {
    if (active && active.child && !active.child.killed) {
      return active;
    }

    const encoded = Buffer.from(psBootstrapScript, 'utf16le').toString('base64');
    const child = spawn(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded],
      { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] }
    );

    let buffer = '';
    const waiters = [];

    child.stdout.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      let idx;
      while ((idx = buffer.indexOf('\n')) !== -1) {
        const line = buffer.slice(0, idx).replace(/\r$/, '');
        buffer = buffer.slice(idx + 1);
        const resolve = waiters.shift();
        if (resolve) resolve(line);
      }
    });

    child.on('exit', () => {
      while (waiters.length) {
        const resolve = waiters.shift();
        resolve('ERR');
      }
      if (active && active.child === child) {
        active = null;
      }
    });

    active = {
      child,
      send(textPayload) {
        return new Promise((resolve) => {
          waiters.push(resolve);
          const encodedLine = Buffer.from(String(textPayload), 'utf8').toString('base64');
          child.stdin.write(`${encodedLine}\n`);
        });
      },
    };
    return active;
  }

  function request(textPayload) {
    const task = queue.then(() => {
      try {
        return ensure().send(textPayload);
      } catch {
        return 'ERR';
      }
    });
    queue = task.catch(() => 'ERR');
    return task;
  }

  function prewarm() {
    try {
      ensure();
    } catch {}
  }

  function stop() {
    if (active && active.child && !active.child.killed) {
      active.child.kill();
    }
    active = null;
  }

  return { prewarm, request, stop };
}

module.exports = { createPowerShellWorker };
