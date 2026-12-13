import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { DatabaseSync } from 'node:sqlite'

const root = join(import.meta.dirname, '..')

export function localStore(path = process.env.GE_DB || join(root, 'gamma-exit.sqlite')) {
  const db = new DatabaseSync(path)
  db.exec(`
    PRAGMA busy_timeout = 2500;
    CREATE TABLE IF NOT EXISTS sessions (
      k TEXT PRIMARY KEY, v INTEGER NOT NULL, data TEXT NOT NULL, expires INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires);
  `)
  const load = db.prepare('SELECT v, data, expires FROM sessions WHERE k = ? AND expires > ?')
  const create = db.prepare('INSERT INTO sessions VALUES (?, 0, ?, ?) ON CONFLICT(k) DO NOTHING')
  const update = db.prepare(
    'UPDATE sessions SET data = ?, v = v + 1 WHERE k = ? AND v = ? AND expires > ?',
  )
  const prune = db.prepare('DELETE FROM sessions WHERE expires <= ?')
  prune.run(Date.now())
  const timer = setInterval(() => {
    try {
      prune.run(Date.now())
    } catch (error) {
      console.warn('Session cleanup deferred:', error.code)
    }
  }, 60_000).unref()
  return {
    load(key) {
      const row = load.get(key, Date.now())
      return row ? { ...row } : null
    },
    create(key, data, expires) {
      return create.run(key, data, expires).changes === 1
    },
    cas(key, expectedV, data) {
      return update.run(data, key, expectedV, Date.now()).changes === 1
    },
    close() {
      clearInterval(timer)
      if (db.isOpen) db.close()
    },
  }
}

export function localProof() {
  const venv = join(root, '.venv', 'bin', 'python')
  const python = process.env.PYTHON || (existsSync(venv) ? venv : 'python3')
  let bridge = null
  let closed = false

  // Responses have no request IDs. Retire the entire pipe on timeout or
  // malformed output so a late line can never answer another operation.
  function start() {
    const child = spawn(python, ['-B', '-u', join(root, 'app', 'sdk_bridge.py')], {
      cwd: root,
      stdio: ['pipe', 'pipe', 'inherit'],
    })
    const pending = []
    const lines = createInterface({ input: child.stdout })
    function retire() {
      if (bridge?.child !== child) return
      bridge = null
      lines.close()
      if (child.exitCode === null && !child.killed) child.kill()
      for (const { timer, reject } of pending.splice(0)) {
        clearTimeout(timer)
        reject(new Error('SDK_UNAVAILABLE'))
      }
    }
    child.on('error', retire)
    child.on('close', retire)
    child.stdin.on('error', retire)
    lines.on('error', retire)
    lines.on('line', (line) => {
      let result
      try {
        result = JSON.parse(line)
      } catch {
        return retire()
      }
      if (!pending.length || !result || typeof result !== 'object') return retire()
      const item = pending.shift()
      clearTimeout(item.timer)
      if (result.error) item.reject(new Error('PROOF_FAILED'))
      else item.resolve(result)
    })
    return { child, pending, retire }
  }

  async function send(action, ref) {
    if (closed) throw new Error('SDK_CLOSED')
    const message = JSON.stringify([action, ref]) + '\n'
    const pipe = (bridge ??= start())
    if (pipe.pending.length >= 64) throw new Error('SDK_BUSY')
    return new Promise((resolve, reject) => {
      const timer = setTimeout(pipe.retire, 30_000)
      pipe.pending.push({ resolve, reject, timer })
      pipe.child.stdin.write(message)
    })
  }

  return {
    attest: send,
    probe: () => send('probe', 'job-1'),
    close() {
      closed = true
      bridge?.retire()
    },
  }
}
