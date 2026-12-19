// Cloudflare Pages Function for every /api/* address: optional visitor accounts.
// All the logic lives in server/accounts.js, where it is tested.
import { handleApi } from "../../server/accounts.js";

export const onRequest = ({ request, env }) => handleApi(request, env);
