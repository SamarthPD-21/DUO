import { createCheer, listCheers } from "@/server/chat/cheers";
import { sendPush } from "@/server/chat/push";
import { cursor, text } from "@/server/http/fields";
import { create, read } from "@/server/http/handlers";
import { PEOPLE } from "@/server/people";

export const GET = read(({ user, query }) => listCheers(user, cursor(query)), ["before"]);

export const POST = create({ message: text(280) }, ({ user }, { message }) => {
  const cheer = createCheer(user, message);
  void sendPush(cheer.toUser, `${PEOPLE[user].nickname} 💛`, message, { kind: "cheer" });
  return cheer;
});
