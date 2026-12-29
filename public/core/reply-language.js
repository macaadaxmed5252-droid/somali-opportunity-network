// The language of the visitor's newest message, Somali or English, so the answer uses it.
//
// The agent is told to answer in the language of the last message, but after some Somali
// messages a model may stay in Somali for an English question. site.js adds one plain sentence
// to the front agent's instructions for that question. A message in another language, or one
// too short to tell, gets no sentence: the agent's own rule then applies.

const SOMALI = new Set(
  "aan ah ahay ama anigu ayaa ayaan baa bilaash deeq deyn deynta ee fadlan goorma goormay haa halkee iga igu iigu iyo jira jiraan jirta ka kale keydi keydiyaa maanta mahadsanid maxaad salaan karaa karo kartaa koorso ku la laga leh loo ma maxaa maxay maya mise oo qalantaa raadi rabaa sheeg sida sidee soomaali soomaaliya soomaaliyeed u uga waa waad waan waxa waxaan waxay xirmaysaa".split(
    " ",
  ),
);
const ENGLISH = new Set(
  "a about am and any apply are can compare course courses do does find for free from give hello help how i in is it list me my of on open or please save scholarship scholarships show tell that the there these three to two what when where which who with yes you".split(
    " ",
  ),
);
// Long vowels and endings common in Somali and rare in English.
const SOMALI_SHAPE = /aa|uu|ii|^(deeq|koorso|jaamac|barnaamij)|(ooyin|ayaan|aysaa|eeyay)$/;

// Words a model has translated badly: "Least Developed" became "dalalka liita" (bad countries).
const SOMALI_WORDS =
  ' Use only Latin letters. Write "Least Developed Countries" as "dalalka ugu horumarka yar".';

/** "Somali", "English" or null when it cannot tell. */
export function replyLanguage(text) {
  const words = String(text ?? "")
    .toLowerCase()
    .split(/[^\p{L}]+/u)
    .filter(Boolean);
  let somali = 0;
  let english = 0;
  for (const word of words) {
    if (SOMALI.has(word) || SOMALI_SHAPE.test(word)) somali++;
    else if (ENGLISH.has(word)) english++;
  }
  if (somali === english) return null;
  return somali > english ? "Somali" : "English";
}

/** The messages of a model call with the sentence added to the system message. */
export function withReplyLanguage(messages, language) {
  const [first, ...rest] = messages ?? [];
  if (!language || first?.role !== "system" || typeof first.content !== "string") return messages;
  const rule = `The visitor's newest message is in ${language}. Write your whole answer to the visitor in ${language}, also when earlier messages are in another language.${language === "Somali" ? SOMALI_WORDS : ""}`;
  return [{ ...first, content: `${first.content}\n\n${rule}` }, ...rest];
}
