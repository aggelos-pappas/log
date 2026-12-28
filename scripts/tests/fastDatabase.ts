import { Database } from 'bun:sqlite'

const OFF = 'PRAGMA synchronous = OFF'
const eased = new WeakSet<Database>()
const exec = Database.prototype.exec

export function skipDiskWaits(): void {
  Database.prototype.exec = function (this: Database, sql: string, ...bindings: never[]) {
    if (!eased.has(this)) {
      eased.add(this)
      exec.call(this, OFF)
    }
    return exec.call(this, sql.startsWith('PRAGMA synchronous') ? OFF : sql, ...bindings)
  } as typeof Database.prototype.exec
}
