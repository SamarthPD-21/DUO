import { markCheerSeen } from "@/server/chat/cheers";
import { AppError } from "@/server/errors";
import { idParam } from "@/server/http/fields";
import { action } from "@/server/http/handlers";

export const PUT = action({}, ({ user, params }) => {
  if (!markCheerSeen(user, idParam(params.id))) throw new AppError("missing");
});
