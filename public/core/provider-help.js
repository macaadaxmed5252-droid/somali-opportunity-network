// Clear words for the visitor when their AI provider refuses or cannot be reached.
//
// The runtime's own message is English and quotes the provider. The page replaces its text
// with what happened and what to do, in the language of the visitor's question. The status
// and the provider's host stay in the text, so a problem can still be looked up.

const EN = {
  money: "Your account at the AI provider has no credit left, so it did not answer.",
  key: "The AI provider did not accept the key.",
  model: "The AI provider does not have this model, or your key may not use it.",
  limit: "The AI provider has reached its limit for your key.",
  busy: "The AI provider is busy or unavailable.",
  network: "The AI provider could not be reached.",
  other: "The AI provider refused the request.",
  fix_money:
    "Add credit there, or choose another provider in ⚙ AI model settings, such as Google Gemini, which has a free plan.",
  fix_key: "Check the key in ⚙ AI model settings, or paste a new one.",
  fix_model: "Choose another model in ⚙ AI model settings.",
  fix_limit: "Wait a minute and try again, or choose another provider in ⚙ AI model settings.",
  fix_busy: "Try again in a moment.",
  fix_network: "Check your internet connection and the provider in ⚙ AI model settings, then try again.",
  fix_other: "Check the provider, the key and the model in ⚙ AI model settings.",
  demo: "The demo could not answer just now. Try again in a moment, or connect your own AI provider in ⚙ AI model settings.",
  still: "You can still search and save opportunities on this site without AI.",
};
const SO = {
  money: "Account-kaaga AI provider-ka lacagi kuma harin, markaa ma uu jawaabin.",
  key: "AI provider-ku key-ga ma aqbalin.",
  model: "AI provider-ku model-kan ma hayo, ama key-gaagu ma isticmaali karo.",
  limit: "Key-gaagu wuxuu gaaray xadka AI provider-ka.",
  busy: "AI provider-ku hadda wuu mashquulsan yahay ama ma shaqaynayo.",
  network: "AI provider-ka lama gaari karin.",
  other: "AI provider-ku codsiga wuu diiday.",
  fix_money:
    "Halkaas lacag ku shubo, ama ⚙ AI model settings ka dooro provider kale, sida Google Gemini oo leh qorshe bilaash ah.",
  fix_key: "Key-ga ka hubi ⚙ AI model settings, ama mid cusub geli.",
  fix_model: "Model kale ka dooro ⚙ AI model settings.",
  fix_limit: "Daqiiqad sug oo mar kale isku day, ama ⚙ AI model settings ka dooro provider kale.",
  fix_busy: "Wax yar kadib mar kale isku day.",
  fix_network: "Hubi internet-kaaga iyo provider-ka ku jira ⚙ AI model settings, kadib mar kale isku day.",
  fix_other: "Provider-ka, key-ga iyo model-ka ka hubi ⚙ AI model settings.",
  demo: "Demo-gu hadda ma jawaabi karin. Wax yar kadib isku day, ama AI provider-kaaga ku xir ⚙ AI model settings.",
  still: "Weli AI la'aan ayaad fursadaha ka raadin kartaa, kana keydin kartaa site-kan.",
};

/**
 * Name the problem behind a failed model call.
 *
 * :return: money, key, model, limit, busy, network or other; null when the provider is not the
 *   cause (Stop, a time limit, a missing key, a fault on this page).
 */
export function providerProblem(error) {
  if (error?.code === "LLM_NETWORK_ERROR") return "network";
  if (error?.code !== "LLM_HTTP_ERROR") return null;
  const { status } = error;
  const body = String(error.body || "");
  if (status === 402 || /insufficient[_ ](quota|funds|credits?|balance)|credit[_ ]balance/i.test(body))
    return "money";
  if (status === 401 || /api[_ ]key[_ ](not valid|invalid)|invalid[_ ]api[_ ]key/i.test(body)) return "key";
  if (status === 404) return "model";
  if (status === 429) return "limit";
  if (status >= 500) return "busy";
  return "other";
}

/** True when every later call of the same question would fail the same way. */
export const isFinal = (error) => ["money", "key"].includes(providerProblem(error));

/** Put the clear text on the error. Its status, code and body stay as they are. */
export function explainProviderError(error, { language, host = "", demo = false } = {}) {
  const problem = providerProblem(error);
  if (!problem || error.explained) return error;
  const words = language === "Somali" ? SO : EN;
  const tried = /Models tried: [^]*$/.exec(String(error.message))?.[0];
  const code = [error.status && `HTTP ${error.status}`, host].filter(Boolean).join(", ");
  const text = demo ? words.demo : `${words[problem]} ${words[`fix_${problem}`]}`;
  try {
    error.message = [text, words.still, tried, code && `(${code})`].filter(Boolean).join(" ");
    error.explained = true;
  } catch {
    // A read-only message is left as it is.
  }
  return error;
}
