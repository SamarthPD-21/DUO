import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { DatabaseSync } from "node:sqlite";
const fault = process.env.DUO_FAULT;
const link = fs.linkSync;
fs.linkSync = (temp, target) => {
  if (fault === "interrupt") throw new Error("Publication interrupted");
  if (fault === "collision") {
    fs.copyFileSync(temp, target);
    const rival = new DatabaseSync(target);
    rival.exec("UPDATE meta SET value='different' WHERE key='import:v6'");
    rival.close();
  }
  return link(temp, target);
};
syncBuiltinESMExports();
if (fault === "projection") {
  const exec = DatabaseSync.prototype.exec;
  DatabaseSync.prototype.exec = function (sql) {
    const result = exec.call(this, sql);
    if (sql === "COMMIT") exec.call(this, "UPDATE notes SET title='corrupted'");
    return result;
  };
}
if (fault === "after-copy") {
  const copy = fs.copyFileSync;
  fs.copyFileSync = (from, to) => {
    copy(from, to);
    fs.writeFileSync(from, "changed after copy");
    const source = new DatabaseSync(process.env.DUO_DATA_DIR + "/duo.db");
    source.exec("UPDATE notes SET title='changed after copy'");
    source.close();
  };
  syncBuiltinESMExports();
}
