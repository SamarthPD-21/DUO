import fs from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { syncBuiltinESMExports } from "node:module";

if (process.env.DUO_FAULT === "backup") {
  const chmod = fs.chmodSync;
  fs.chmodSync = (path, mode) => {
    const result = chmod(path, mode);
    if (mode !== 0o600) return result;
    const copy = new DatabaseSync(path);
    copy.exec("PRAGMA foreign_keys=OFF;INSERT INTO sessions VALUES('broken','missing',1,2)");
    copy.close();
    return result;
  };
  syncBuiltinESMExports();
} else {
  const exec = DatabaseSync.prototype.exec;
  DatabaseSync.prototype.exec = function (sql) {
    if (sql === "BEGIN IMMEDIATE") {
      const other = new DatabaseSync(this.location());
      other.prepare("UPDATE people SET revision=revision+1 WHERE id=?").run(process.env.DUO_FAULT);
      other.close();
    }
    return exec.call(this, sql);
  };
}
