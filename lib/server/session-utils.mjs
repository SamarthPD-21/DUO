export function revokeSessions(database) {
  database.exec("DELETE FROM sessions");
}
