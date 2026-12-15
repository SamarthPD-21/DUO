import { existing, replace } from "./admin.mjs";
const db = existing();
try {
  replace(db, null, {});
  console.log("Unlock complete");
} finally {
  db.close();
}
