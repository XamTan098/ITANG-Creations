// Sign in and out
import { handle, json, problem, readBody, senderOf } from "../../server/http.js";
import { close, isPassword, open } from "../../server/session.js";
import { guard } from "../../server/tries.js";

export const POST = handle(async request => {
  const { password } = await readBody(request);
  // Eight wrong tries, then a wait. This makes guessing hopeless.
  await guard([["login " + senderOf(request), 8, 15]], async () => {
    if (!isPassword(password)) throw problem(401, "password", "Wrong password");
  });
  return json({}, 200, { "set-cookie": open() });
});

export const DELETE = handle(async () => json({}, 200, { "set-cookie": close() }));
