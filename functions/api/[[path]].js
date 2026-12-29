// Cloudflare Pages Function for every /api/* address: optional visitor accounts
// (server/accounts.js) and the no-key demo of the assistant (server/demo-model.js).
// All the logic lives in those two files, where it is tested.
import { handleApi } from "../../server/accounts.js";
import { DEMO_PATH, handleDemo } from "../../server/demo-model.js";

export const onRequest = ({ request, env }) =>
  new URL(request.url).pathname.startsWith(`${DEMO_PATH}/`) ? handleDemo(request) : handleApi(request, env);
