import { hashToken, tokenFromRequest } from "@/server/auth/sessions";
import { addPushToken, removePushToken } from "@/server/chat/push";
import { pushToken } from "@/server/http/fields";
import { action } from "@/server/http/handlers";

/** Registers this phone for cheer notifications for as long as its session lasts. */
export const PUT = action({ token: pushToken }, ({ user, request }, { token }) =>
  addPushToken(user, token, hashToken(tokenFromRequest(request)!)),
);

export const DELETE = action({ token: pushToken }, ({ user }, { token }) => removePushToken(user, token));
