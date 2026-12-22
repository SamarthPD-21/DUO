import { text } from "@/server/http/fields";
import { create, read } from "@/server/http/handlers";
import { createTrack, listTracks } from "@/server/today/tracks";

export const GET = read(({ user }) => listTracks(user));
export const POST = create({ name: text(80) }, ({ user }, { name }) => createTrack(user, name));
