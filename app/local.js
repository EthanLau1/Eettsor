import { advance } from './spending.js'
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { DatabaseSync } from 'node:sqlite'

const root = join(import.meta.dirname, '..')

export function localStore(path = process.env.GE_DB || join(root, 'gamma-exit.sqlite'), importPractice = false) {
  const db = new DatabaseSync(path)
  db.exec(`
    PRAGMA busy_timeout = 2500;
    CREATE TABLE IF NOT EXISTS sessions (
      k TEXT PRIMARY KEY, v INTEGER NOT NULL, data TEXT NOT NULL, expires INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires);
    CREATE TABLE IF NOT EXISTS history (
      id INTEGER PRIMARY KEY, archived INTEGER, kind TEXT, data TEXT
    );
    CREATE TRIGGER IF NOT EXISTS keep_exit BEFORE DELETE ON sessions
    WHEN old.k LIKE 'gx2:%'
    BEGIN
      INSERT INTO history(archived,kind,data) VALUES(old.expires,'exit',old.data);
    END;
  `)
  const load = db.prepare('SELECT v, data, expires FROM sessions WHERE k = ? AND expires > ?')
  const create = db.prepare('INSERT INTO sessions VALUES (?, 0, ?, ?) ON CONFLICT(k) DO NOTHING')
  const update = db.prepare('UPDATE sessions SET data = ?, v = v + 1 WHERE k = ? AND v = ? AND expires > ?')
  // Copy only unexpired demos from the previous zero-install edition. Leave its table intact.
  if (importPractice && db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='states'").get()) {
    db.prepare(`INSERT OR IGNORE INTO sessions(k,v,data,expires)
      SELECT k,v,data,expires FROM states WHERE expires>? AND
      (k LIKE 'practice:personal:%' OR k LIKE 'practice:team:%' OR k LIKE 'gx2:%')`).run(Date.now())
  }
  const prune = db.prepare("DELETE FROM sessions WHERE expires <= ? AND k NOT LIKE 'owner:%'")
  const owners=db.prepare("SELECT k,data,v,expires FROM sessions WHERE k LIKE 'owner:%'")
  const archive=db.prepare("INSERT INTO history(archived,kind,data) VALUES(?,?,?)")
  const remove=db.prepare('DELETE FROM sessions WHERE k=? AND v=?')
  const outstanding=db.prepare("SELECT id,data FROM history WHERE kind='tracking'")
  const progress=db.prepare("UPDATE history SET data=?,kind=? WHERE id=? AND data=?")
  const kind=s=>s.orders.some(o=>o.readyAt&&o.status==='pending')?'tracking':'workspace'
  function tick(now=Date.now()) {
    for(const row of outstanding.all()){
      const s=JSON.parse(row.data)
      if(advance(s,now))progress.run(JSON.stringify(s),kind(s),row.id,row.data)
    }
    for(const row of owners.all()){
      const s=JSON.parse(row.data)
      if(row.expires<=now){
        for(const a of s.agents) {delete a.secret; a.until=now}
        advance(s,now)
        db.exec('BEGIN IMMEDIATE')
        try {
          if(remove.run(row.k,row.v).changes) archive.run(now,kind(s),JSON.stringify(s))
          db.exec('COMMIT')
        }catch(e){db.exec('ROLLBACK'); throw e}
      }else if(advance(s,now)) update.run(JSON.stringify(s),row.k,row.v,now)
    }
  }
  function schedule(task,ms) {
    return setInterval(()=>{
      try { task() } catch(error) { console.warn('Deferred / 稍后重试',task.name,error.code) }
    },ms).unref()
  }
  const cleanup = () => prune.run(Date.now())
  tick()
  cleanup()
  const worker = schedule(tick,1000), timer = schedule(cleanup,60000)
  return {
    tick,
    load(key) {
      const row = load.get(key, Date.now())
      return row ? { ...row } : null
    },
    create: (key, data, expires) => create.run(key, data, expires).changes === 1,
    cas: (key, v, data) => update.run(data, key, v, Date.now()).changes === 1,
    close() {
      clearInterval(worker)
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
    for (const stream of [child,child.stdin,lines]) stream.on('error',retire)
    child.on('close', retire)
    lines.on('line', (line) => {
      let result
      try { result = JSON.parse(line) } catch { return retire() }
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
