// Answers the assistant's no-key demo router in a browser test with this project's own code
// (server/demo-model.js), through the DevTools protocol. The manifest names the live site's
// address, so without this a test of a local build would call the deployed site.
import { DEMO_PATH, handleDemo } from "../../server/demo-model.js";

/** Returns { requests, stop }: each request's method and headers, and a way to turn it off. */
export async function serveDemo(page, { answer = handleDemo } = {}) {
  const requests = [];
  await page.send("Fetch.enable", { patterns: [{ urlPattern: `*${DEMO_PATH}/*` }] });
  const remove = page.on(async (msg) => {
    if (msg.method !== "Fetch.requestPaused" || !msg.params.request.url.includes(`${DEMO_PATH}/`)) return;
    const { requestId, request } = msg.params;
    requests.push({ method: request.method, headers: request.headers });
    const body = request.method === "POST" ? request.postData : undefined;
    const response = await answer(
      new Request(request.url, { method: request.method, headers: request.headers, body }),
    );
    await page.send("Fetch.fulfillRequest", {
      requestId,
      responseCode: response.status,
      responseHeaders: [...response.headers].map(([name, value]) => ({ name, value })),
      body: Buffer.from(await response.arrayBuffer()).toString("base64"),
    });
  });
  return {
    requests,
    stop: async () => {
      remove();
      await page.send("Fetch.disable");
    },
  };
}
