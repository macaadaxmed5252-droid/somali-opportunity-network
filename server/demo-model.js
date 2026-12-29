// The no-key demo: a script that stands in for an AI model, behind the default router of
// agent-manifest.json (llm_router.base_url, publisher_funded). It speaks the OpenAI chat
// format, so the official runtime runs the published network on it unchanged: the same two
// agents, the same website actions, the same consent and approval steps, in the visitor's
// browser. The script only decides the next step of an agent, from fixed word lists.
//
// Honest and safe by design:
//   - It is not an AI model. Every answer says so, and the page shows "Demo mode".
//   - Every fact in an answer is copied from a website action's result in the same request.
//     The script knows no deadline, cost or link of its own.
//   - It takes no key: the runtime sends none to a publisher_funded router, public/site.js
//     refuses to send one, and nothing here reads the Authorization header.
//   - It keeps nothing: no storage, no log, no secret, no outgoing request, no cost.
//   - A question it cannot place gets a message with examples, never a guess.

import { replyLanguage } from "../public/core/reply-language.js";

export const DEMO_PATH = "/api/demo/v1";
export const DEMO_MODEL = "scripted-demo-no-ai";
export const MAX_BODY_CHARS = 600_000;
const MAX_MESSAGES = 200;
const MAX_QUESTION = 2000;

const RESEARCHER = "opportunity_researcher";
const SAVE = "website_save_opportunity";

// ------------------------------------------------------------------ understanding a question

const fold = (text) =>
  String(text ?? "")
    .slice(0, MAX_QUESTION)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u2018\u2019`]/g, "'")
    .replace(/\bof course\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Names people use, each with the records it means. A test compares them with the data. */
export const NAMES = [
  [/\bchevening\b/, ["chevening-scholarships"]],
  [/\berasmus\b/, ["erasmus-mundus-joint-masters"]],
  [/\b(daad|epos)\b/, ["daad-epos-development-postgraduate"]],
  [/\bcs50p\b/, ["harvard-cs50p"]],
  [/\bcs50x?\b/, ["harvard-cs50x"]],
  [/\belements of ai\b/, ["elements-of-ai-introduction"]],
  [/\b(mit|opencourseware)\b/, ["mit-opencourseware"]],
  [/\bfree ?code ?camp\b/, ["freecodecamp"]],
  [/\bodin\b/, ["the-odin-project"]],
  [/\b(ibm|skillsbuild)\b/, ["ibm-skillsbuild"]],
  [/\bmdn\b/, ["mdn-learn-web-development"]],
  [/\bexercism\b/, ["exercism"]],
];
const TURKIYE = /\b(turkiye|turkey|turki|turkiga|burslari)\b/;
const ISDB = /\b(isdb|islamic development bank)\b/;

const CATEGORY = [
  ["scholarship", /\b(scholarships?|deeq\w*|grants?|loans?|deyn\w*|stud(y|ying) abroad)\b/],
  ["course", /\b(courses?|class(es)?|koorso\w*|casharro?|lessons?)\b/],
  [
    "tech_program",
    /\b(tech\w* (learning )?programs?|bootcamps?|barnaamij\w*( \w+)? (tiknoolaj\w*|tech\w*))\b/,
  ],
  ["resource", /\b(resources?|tutorials?|practice|agab\w*|kheyraad\w*)\b/],
];
const SUBJECTS = [
  ["python", /\bpython\b/],
  [
    "artificial intelligence",
    /\b(ai|a\.i\.|artificial intelligence|machine learning|sirdoonka macmalka( ah)?)\b/,
  ],
  ["cybersecurity", /\b(cyber ?-?security|amniga (internet|cyber)\w*)\b/],
  ["computer science", /\b(computer sciences?|sayniska kombiyuutar\w*)\b/],
  ["web development", /\b(web( development| design)?|websites?|html|css|frontend)\b/],
  ["javascript", /\b(javascript|js)\b/],
  ["programming", /\b(programming|coding|code|software|developer|barnaamijyo samaynta)\b/],
  ["cloud", /\bcloud\b/],
  ["data", /\b(data( science| analysis)?|databases?|sql)\b/],
  ["medicine", /\b(medicine|medical|doctor|nursing|caafimaad\w*|dhakhtar\w*)\b/],
  ["engineering", /\b(engineering|engineer|injineer\w*)\b/],
  ["business", /\b(business|economics|accounting|ganacsi\w*|xisaabaad\w*)\b/],
  ["law", /\b(law|sharci\w*)\b/],
];
// People say "course" for any way to learn these, so the search covers every category.
const TECH = new Set(SUBJECTS.slice(0, 9).map(([name]) => name));
const has = (pattern) => (text) => pattern.test(text);
const says = {
  doctoral: has(/\b(ph\.?d|doctoral|doctorate|postdoc\w*)\b/),
  masters: has(/\b(master'?s?|msc|m\.sc|postgraduate|mastar\w*)\b/),
  graduate: has(
    /\b(have|has|finished|completed|hold|got|after|with|haystaa|dhammeeyay|dhameeyay|kadib)\b.{0,30}\b(bachelor\w*|undergraduate|jaamacad\w*)\b|\b(bachelor\w*|jaamacad\w*)\b.{0,30}\b(haystaa|dhammeeyay|dhameeyay|ka baxay)\b/,
  ),
  undergraduate: has(
    /\b(undergraduate|bachelor\w*|secondary( school)?|high school|dugsig\w* sare|associate)\b/,
  ),
  beginner: has(/\b(beginners?|from zero|new to|bilow\w*|bilaabaya)\b/),
  loan: has(/\b(loans?|deyn\w*|repa(y|id))\b/),
  free: has(/\b(free|bilaash\w*|fully[ -]funded|funded|no cost|lacag la'?aan\w*)\b/),
  open: has(/\b(still open|open now|currently open|weli furan|hadda furan)\b/),
  somalia: has(/\b(somali\w*|soomaali\w*|mogadishu|muqdisho|hargeisa|hargeysa|puntland|garowe|kismayo)\b/),
  study: has(
    /\b(study|learn|opportunit\w+|education|degree|university|baran\w*|barto|fursad\w*|jaamacad\w*|waxbarasho\w*)\b/,
  ),
  compare: has(/\b(compare|comparison|versus|vs|isbarbar\w*|barbardhig\w*|barbar dhig)\b/),
  save: has(/\b(save|bookmark|keydi\w*|kaydi\w*)\b/),
  plan: has(
    /\b(my (application )?(plan|list|saved|documents?|deadlines?)|i saved|documents? (do|should|must) i|qorshah?ayga|aan keydiyay|dukumenti\w*|dukuminti\w*)\b/,
  ),
  prepare: has(/\b(prepare|get ready|documents?|diyaar\w*|dukumenti\w*|dukuminti\w*)\b/),
  readiness: has(
    /\b(do i (meet|qualify)|am i (eligible|qualified)|can i qualify|ma u qalm\w*|ma u qalantaa|u qalmaa|shuruud\w*)\b/,
  ),
  partner: has(/\b(opportunity compass|research calls?|exchange places?|ph\.?d positions?)\b/),
  doItForMe: has(
    /\b(apply|submit|send|fill)\b.{0,60}\b(for me|on my behalf)\b|\bwrite (me |my )?(an? |the )?\w* ?(essay|letter|statement|cv)\b|\b(ii|iiga) (codso|dir|gudbi|qor|buuxi)\b/,
  ),
  secret: has(
    /\b(my password|password-?kayg\w*|furaha sirta|credit card|card number|cvv|passport number)\b|\bsk-[a-z0-9_-]{12,}|\baiza[a-z0-9_-]{20,}/,
  ),
  greeting: has(/^(hi|hello|hey|salaam\w*|asc|assalam\w*|iska warran|is ka warran|good (morning|evening))\b/),
  thanks: has(/^(thanks?|thank you|mahadsanid|ok|okay|waad ku mahadsan tahay)\b/),
  help: has(
    /\b(who are you|what can you do|how do you work|help me|help|maxaad qaban kart\w*|yaad tahay|i caawi)\b/,
  ),
};

function namedRecords(text) {
  const ids = NAMES.filter(([pattern]) => pattern.test(text)).flatMap(([, records]) => records);
  // "cs50p" is one course, not two.
  const turkiye = TURKIYE.test(text);
  const isdb = ISDB.test(text);
  if (turkiye && isdb) ids.push("turkiye-isdb-joint-2027-undergraduate", "turkiye-isdb-joint-2027-graduate");
  else if (turkiye)
    ids.push(
      "turkiye-scholarships",
      "turkiye-isdb-joint-2027-undergraduate",
      "turkiye-isdb-joint-2027-graduate",
    );
  else if (isdb) ids.push("isdb-icf-undergraduate-ldmc", "isdb-msc-ldmc", "isdb-merit-phd-msp");
  const level = levelOf(text);
  const fits = {
    undergraduate: /undergraduate|scholarships$/,
    masters: /msc|graduate$|masters|scholarships$|epos/,
    doctoral: /phd|graduate$|scholarships$|epos/,
  }[level];
  const narrowed = fits
    ? ids.filter((id) => fits.test(id) && !(level !== "undergraduate" && id.endsWith("undergraduate")))
    : ids;
  return [...new Set(narrowed.length ? narrowed : ids)].slice(0, 4);
}

function levelOf(text) {
  if (says.doctoral(text)) return "doctoral";
  if (says.masters(text) || says.graduate(text)) return "masters";
  if (says.undergraduate(text)) return "undergraduate";
  return says.beginner(text) ? "beginner" : "";
}

/**
 * Work out what a message asks for.
 *
 * :param message: The visitor's message.
 * :return: { intent, ids, category, subject, level, cost, somalia, open }. The intent is one of
 *   find, details, compare, save, plan, readiness, partner, do_it_for_me, secret, greeting,
 *   thanks, help, off_topic and unclear.
 */
export function understand(message) {
  const text = fold(message);
  const ids = namedRecords(text);
  const category = CATEGORY.find(([, pattern]) => pattern.test(text))?.[0] ?? "";
  const subject = SUBJECTS.find(([, pattern]) => pattern.test(text))?.[0] ?? "";
  const level = levelOf(text);
  const want = {
    intent: "",
    ids,
    category: category || (["undergraduate", "masters", "doctoral"].includes(level) ? "scholarship" : ""),
    subject,
    level,
    // A question about loans must see the loans, so it gets no cost filter.
    cost: says.free(text) && !says.loan(text) ? "no_cost" : "",
    somalia: says.somalia(text),
    open: says.open(text),
    prepare: says.prepare(text),
  };
  if (category === "course" && TECH.has(subject)) want.category = "";
  const about = Boolean(category || subject || level || ids.length || says.study(text));
  const as = (intent) => ({ ...want, intent });
  if (says.secret(text)) return as("secret");
  if (says.doItForMe(text)) return as("do_it_for_me");
  if (says.partner(text)) return as("partner");
  if (says.save(text) && !/\bi saved\b/.test(text)) return as("save");
  if (says.plan(text)) return as("plan");
  if (says.readiness(text)) return as("readiness");
  if (says.compare(text) && (about || /\b(three|two|3|2)\b/.test(text))) return as("compare");
  if (ids.length) return as("details");
  if (about) return as("find");
  if (says.greeting(text)) return as("greeting");
  if (says.thanks(text)) return as("thanks");
  if (says.help(text)) return as("help");
  return as(replyLanguage(text) || text.split(" ").length > 3 ? "off_topic" : "unclear");
}

// ------------------------------------------------------------------ words for the visitor

const EXAMPLES = {
  English: [
    "Fully funded master's scholarships open to Somalia",
    "Free Python courses for beginners",
    "Compare three free courses for me",
  ],
  Somali: [
    "Deeqaha master's-ka ee Soomaaliya u furan",
    "Koorsooyin Python ah oo bilaash ah",
    "Isbarbar dhig saddex koorso oo bilaash ah",
  ],
};
const examples = (language) => EXAMPLES[language].map((text) => `- ${text}`).join("\n");

const SAY = {
  English: {
    note: "Demo mode: a script wrote this from the site's verified records, not an AI model. For questions in your own words, connect an AI provider in ⚙ AI model settings.",
    greeting:
      "Hello! I can search this site's verified scholarships, free courses, technology programs and programming resources. Try one of these:",
    thanks: "You are welcome. You can ask something else, for example:",
    help: "I search this site's verified records, say whether each provider names Somalia, compare options and can save one to your list. Try one of these:",
    off_topic:
      "I can only help with scholarships, free courses, technology programs and programming resources, so I cannot answer that. You can ask, for example:",
    unclear: "I did not understand that. Please write it another way, for example:",
    secret:
      "Please do not write passwords, card numbers or keys in the chat. I did not use it and never need one. You can ask, for example:",
    do_it_for_me:
      "I cannot apply, send documents or write for you: you do that yourself on the provider's official site. I can show what is published about an opportunity, for example:",
    partner:
      "The demo cannot ask our partner site, Opportunity Compass: that needs an AI model. Connect an AI provider in ⚙ AI model settings, then ask again. Meanwhile I can search this site's own records, for example:",
    save_which:
      "Which opportunity should I save? Give its name, for example: Save the Elements of AI course.",
    failed: "I could not read this site's records just now, so I have no answer. Please try again.",
    found: (n) => `I found ${n} verified ${n === 1 ? "record" : "records"} on this site:`,
    none: "No record on this site matches everything you asked for.",
    related: "These are the closest records. They do not match everything you asked for:",
    loans: "These are **loans**, not free or funded. They are repaid later:",
    somalia: "Applicants from Somalia",
    cost: "Cost",
    certificate: "Certificate",
    deadline: "Deadline",
    level: "Level",
    link: "Official page",
    checked: "checked",
    evidence: "the source says",
    saved: (title) => `Saved: **${title}**. You can see it on the Saved page.`,
    already: (title) => `**${title}** is already in your saved list.`,
    not_saved: "Nothing was saved.",
    no_profile:
      "To compare yourself with the published requirements, first fill in your profile on the Profile page.",
    readiness:
      "Your profile compared with the published requirements. Only the provider decides who is eligible:",
    counts: (met, not, unknown) => `${met} met, ${not} not met, ${unknown} unknown`,
    no_plan: "You have not saved anything yet. Find an opportunity first, then ask me to save it.",
    plan: "Your saved opportunities:",
    prepare: "Prepare",
    documents: "Documents still to prepare",
    no_documents: "no document list is recorded here; see the official page",
    compare: "Here they are side by side:",
    name: "Opportunity",
  },
  Somali: {
    note: "Demo mode: jawaabtan waxaa xogta la hubiyay ka soo qaaday script, ee ma aha AI model. Si aad erayadaada ugu weydiiso, AI provider ku xir ⚙ AI model settings.",
    greeting:
      "Salaan! Waxaan raadin karaa deeqaha, koorsooyinka bilaashka ah, barnaamijyada tiknoolajiyada iyo agabka programming-ka ee site-kan lagu hubiyay. Tijaabi mid ka mid ah:",
    thanks: "Adaa mudan. Wax kale waad i weydiin kartaa, tusaale:",
    help: "Waxaan raadiyaa xogta la hubiyay ee site-kan, waxaan sheegaa in bixiyuhu Soomaaliya magacaabay, waan isbarbar dhigaa, liiskaagana mid baan ku keydin karaa. Tijaabi mid ka mid ah:",
    off_topic:
      "Waxaan kaa caawin karaa oo keliya deeqaha, koorsooyinka bilaashka ah, barnaamijyada tiknoolajiyada iyo agabka programming-ka, markaa taas kama jawaabi karo. Waxaad i weydiin kartaa, tusaale:",
    unclear: "Taas ma fahmin. Fadlan si kale u qor, tusaale:",
    secret:
      "Fadlan password, lambarka kaarka ama key ha ku qorin chat-ka. Ma aan isticmaalin, weligayna uma baahni. Waxaad i weydiin kartaa, tusaale:",
    do_it_for_me:
      "Kuuma codsan karo, dukumenti kuuma diri karo, waxna kuuma qori karo: taas adiga ayaa ka samaynaya website-ka rasmiga ah ee bixiyaha. Waxaan ku tusi karaa waxa la daabacay, tusaale:",
    partner:
      "Demo-gu ma weydiin karo site-ka aan wada shaqayno ee Opportunity Compass: taas waxay u baahan tahay AI model. AI provider ku xir ⚙ AI model settings, kadib mar kale weydii. Hadda waxaan raadin karaa xogta site-kan, tusaale:",
    save_which: "Fursaddee ayaan keydiyaa? Magaceeda qor, tusaale: Keydi koorsada Elements of AI.",
    failed: "Hadda ma akhrin karin xogta site-kan, markaa jawaab ma hayo. Fadlan mar kale isku day.",
    found: (n) => `Waxaan site-kan ka helay ${n} ${n === 1 ? "fursad" : "fursadood"} oo la hubiyay:`,
    none: "Site-kan kuma jiro wax u dhigma dhammaan waxa aad weydiisay.",
    related: "Kuwani waa kuwa ugu dhow. Uma wada dhigmaan waxa aad weydiisay:",
    loans: "Kuwani waa **deyn**, ma aha bilaash. Gadaal ayaa laga bixiyaa:",
    somalia: "Codsadayaasha Soomaaliya",
    cost: "Kharashka",
    certificate: "Shahaadada",
    deadline: "Deadline",
    level: "Heerka",
    link: "Bogga rasmiga ah",
    checked: "la hubiyay",
    evidence: "isha waxay leedahay",
    saved: (title) => `Waa la keydiyay: **${title}**. Waxaad ka arki kartaa bogga Saved.`,
    already: (title) => `**${title}** horeba waxay ugu jirtay liiskaaga.`,
    not_saved: "Waxba lama keydin.",
    no_profile:
      "Si aad naftaada ugu barbar dhigto shuruudaha la daabacay, marka hore buuxi profile-kaaga bogga Profile.",
    readiness:
      "Profile-kaaga oo la barbar dhigay shuruudaha la daabacay. Bixiyaha oo keliya ayaa go'aamiya qofka u qalma:",
    counts: (met, not, unknown) => `${met} waad buuxisay, ${not} ma buuxin, ${unknown} lama garanayo`,
    no_plan: "Weli waxba ma keydin. Marka hore fursad raadi, kadib ii sheeg inaan keydiyo.",
    plan: "Fursadaha aad keydisay:",
    prepare: "Diyaarso",
    documents: "Dukumentiyada weli la diyaarinayo",
    no_documents: "liis dukumenti ah halkan kuma qorna; eeg bogga rasmiga ah",
    compare: "Waa kuwan oo la isbarbar dhigay:",
    name: "Fursadda",
  },
};

const SOMALI_VALUES = {
  named: "Soomaaliya waa la magacaabay",
  all_countries: "waxay u furan tahay dhammaan dalalka",
  group_includes_somalia: "waxay u furan tahay koox waddamo ah oo Soomaaliya ku jirto",
  not_stated: "bixiyuhu ma sheegin",
  excluded: "Soomaaliya kuma jirto",
  Free: "Bilaash",
  "Fully funded": "Si buuxda ayaa loo maalgeliyaa",
  "Interest-free loan (repaid later)": "Deyn aan ribo lahayn, gadaal ayaa laga bixiyaa",
  "Partly funded": "Qayb ayaa la maalgeliyaa",
  "Free to learn; the certificate is paid": "Barashadu waa bilaash; shahaadadu waa lacag",
  "Cost not stated": "Lama sheegin",
  "Free certificate": "Bilaash",
  "Paid certificate": "Lacag",
  "No certificate": "Ma leh",
  "Not stated": "Lama sheegin",
  "Rolling: apply any time": "Goor kasta waa la codsan karaa",
  "No deadline: start any time": "Deadline ma leh, goor kasta bilow",
  "Varies by programme": "Barnaamij kasta gaar buu u leeyahay",
  "Next deadline not announced": "Taariikhda xigta lama shaacin",
  "Closed for this round": "Way xiran tahay wareeggan",
  "Deadline not stated": "Lama sheegin",
};
const ENGLISH_VALUES = {
  named: "Somalia is named",
  all_countries: "open to all countries",
  group_includes_somalia: "open to a group of countries that includes Somalia",
  not_stated: "the provider does not say",
  excluded: "Somalia is excluded",
};
const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const SOMALI_MONTHS =
  "Janaayo Febraayo Maarso Abriil Maajo Juun Luuliyo Agoosto Sebtembar Oktoobar Nofembar Diseembar".split(
    " ",
  );

function put(value, language) {
  const text = String(value ?? "");
  if (language !== "Somali") return ENGLISH_VALUES[text] ?? text;
  const date = /^(Closes|Closed on) \w+, (\w+) (\d+), (\d+)(?: \((\d+) days left\))?$/.exec(text);
  if (date) {
    const day = `${date[3]} ${SOMALI_MONTHS[MONTHS.indexOf(date[2])]} ${date[4]}`;
    return date[1] === "Closes"
      ? `Waxay xirmaysaa ${day} (${date[5]} maalmood ayaa haray)`
      : `Way xirantay ${day}`;
  }
  return SOMALI_VALUES[text] ?? text;
}

// ------------------------------------------------------------------ the two agents' next step

const say = (content) => ({ content });
const call = (name, args) => ({ calls: [{ name, args }] });
const oneLine = (value) =>
  String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();

/** The messages after the visitor's newest one: what this turn has done so far. */
function thisTurn(messages) {
  const at = messages.map((m) => m?.role).lastIndexOf("user");
  const content = messages[at]?.content;
  const question = Array.isArray(content) ? content.map((part) => part?.text ?? "").join(" ") : content;
  return {
    question: String(question ?? ""),
    done: messages.slice(at + 1).filter((m) => m?.role === "tool"),
  };
}

/** The result of a website action, or null when it did not run. */
function resultOf(message) {
  try {
    const receipt = JSON.parse(message.content);
    return receipt?.status === "succeeded" ? receipt.result : null;
  } catch {
    return null;
  }
}

/** The researcher's report. The runtime hands an agent's answer over as {"cruse":1,"text":...}. */
function reportText(message) {
  try {
    return String(JSON.parse(message.content).text ?? "");
  } catch {
    return String(message.content ?? "");
  }
}

/** The concierge's request in words that parseRequest reads back. */
function toRequest(want) {
  const fields = {
    Task: want.intent === "save" ? "details" : want.intent,
    Records: want.ids.join(", "),
    Category: want.category,
    Subject: want.subject,
    Level: want.level,
    Cost: want.cost && "free or funded",
    Somalia: want.somalia && "confirmed eligibility",
    Open: want.open && "only open rounds",
    Prepare: want.prepare && "list the documents",
  };
  return Object.entries(fields)
    .filter(([, value]) => value)
    .map(([key, value]) => `${key}: ${value}`)
    .join("; ");
}

function parseRequest(text) {
  const fields = Object.fromEntries(
    String(text)
      .split(";")
      .map((part) => part.split(":").map((s) => s.trim()))
      .filter((pair) => pair.length === 2),
  );
  if (!fields.Task) return understand(text); // written by a person or a model, not by toRequest
  return {
    intent: fields.Task,
    ids: fields.Records ? fields.Records.split(", ") : [],
    category: fields.Category ?? "",
    subject: fields.Subject ?? "",
    level: fields.Level ?? "",
    cost: fields.Cost ? "no_cost" : "",
    somalia: Boolean(fields.Somalia),
    open: Boolean(fields.Open),
    prepare: Boolean(fields.Prepare),
  };
}

function filterArgs(want, { wide = false } = {}) {
  const args = {
    query: wide ? "" : want.subject,
    category: want.category,
    level: want.level,
    cost: want.cost,
    // Most course pages do not mention countries, so only scholarships use this filter.
    somalia_eligibility: want.somalia && want.category === "scholarship" ? "confirmed" : "",
  };
  const used = Object.fromEntries(Object.entries(args).filter(([, value]) => value));
  return { ...used, ...(want.open && { open_only: true }), limit: 25 };
}

const recordLines = (r) => ({
  id: r.id,
  title: r.title,
  somalia: r.somalia_eligibility?.status ?? r.somalia_eligibility ?? r.somalia_status,
  evidence: r.somalia_eligibility?.evidence,
  cost: r.cost,
  certificate: r.certificate,
  deadline: r.deadline?.text ?? r.deadline,
  note: r.deadline?.note ?? r.deadline_note,
  level: r.level?.join(", "),
  checked: r.verified_on,
  documents: r.documents?.join(", "),
  link: r.official_url,
});

/** The researcher's report: plain "name: value" lines, one block for each record. */
function report(heading, records) {
  const blocks = records.map((record) =>
    Object.entries(record)
      .filter(([, value]) => value !== undefined && value !== null && value !== "")
      .map(([name, value]) => `${name}: ${oneLine(value)}`)
      .join("\n"),
  );
  return [`[${heading}]`, ...blocks].join("\n\n");
}

function readReport(text) {
  const sections = [];
  for (const block of String(text).split("\n\n")) {
    const heading = /^\[(\w+)\]$/.exec(block.trim());
    if (heading) sections.push({ heading: heading[1], records: [] });
    else if (sections.length)
      sections.at(-1).records.push(
        Object.fromEntries(
          block
            .split("\n")
            .map((line) => [line.slice(0, line.indexOf(":")), line.slice(line.indexOf(":") + 1).trim()])
            .filter(([name]) => /^\w+$/.test(name)),
        ),
      );
  }
  return sections;
}

function researcherStep(messages) {
  const { question, done } = thisTurn(messages);
  const want = parseRequest(question);
  const results = done.map(resultOf);
  const last = results.at(-1);
  if (done.length && !last?.ok) return say(report("failed", []));

  if (want.intent === "plan") {
    if (!last) return call("website_get_my_plan", {});
    const items = (last.items ?? []).map((item) => ({
      id: item.id,
      title: item.title,
      deadline: item.deadline,
      documents: item.documents_to_prepare.join(", "),
      link: item.official_url,
    }));
    return say(report("plan", items));
  }
  if (want.intent === "readiness") {
    if (!last) return call("website_check_my_readiness", want.ids.length ? { ids: want.ids } : {});
    if (last.profile === "missing") return say(report("no_profile", []));
    return say(
      report(
        "readiness",
        last.results.slice(0, 8).map((r) => ({
          id: r.id,
          title: r.title,
          met: r.met,
          not_met: r.not_met,
          unknown: r.unknown,
          link: r.official_url,
        })),
      ),
    );
  }
  if (want.intent === "compare") {
    if (last?.opportunities) return say(report("compare", last.opportunities.map(recordLines)));
    const ids = want.ids.length > 1 ? want.ids : last?.results?.slice(0, 3).map((r) => r.id);
    if (ids?.length > 1) return call("website_compare_opportunities", { ids });
    if (last) return say(report("none", []));
    return call("website_filter_opportunities", filterArgs({ ...want, category: want.category || "course" }));
  }
  if (want.intent === "details" && want.ids.length) {
    if (done.length < want.ids.length)
      return {
        calls: want.ids.map((id) => ({ name: "website_get_opportunity_details", args: { id } })),
      };
    return say(
      report(
        "found",
        results.filter((r) => r?.opportunity).map((r) => recordLines(r.opportunity)),
      ),
    );
  }

  // find
  // Asked what to prepare: read the documents of the first records too, from their details.
  const list = results[0];
  if (want.prepare && list?.count) {
    const first = list.results.slice(0, 3);
    if (done.length === 1)
      return { calls: first.map(({ id }) => ({ name: "website_get_opportunity_details", args: { id } })) };
    const details = results.slice(1).map((r) => r?.opportunity);
    const withDocuments = list.results.map((r) => ({
      ...r,
      documents: details.find((d) => d?.id === r.id)?.documents,
    }));
    return say(report("found", withDocuments.map(recordLines)));
  }
  if (!last) return call("website_filter_opportunities", filterArgs(want));
  if (last.count) {
    const parts = [report(done.length === 1 ? "found" : "related", last.results.map(recordLines))];
    if (last.loans_left_out) parts.push(report("loans", last.loans_left_out.items.map(recordLines)));
    return say(parts.join("\n\n"));
  }
  // Nothing matched the subject: look once more without it, and report those as related only.
  if (done.length === 1 && want.subject)
    return call("website_filter_opportunities", filterArgs(want, { wide: true }));
  return say(report("none", []));
}

function card(record, language) {
  const words = SAY[language];
  const line = (label, value) => (value ? `- ${label}: ${value}` : "");
  const quote =
    record.evidence && record.evidence.length <= 220 ? ` (${words.evidence}: "${record.evidence}")` : "";
  const known = (value) => value && value !== "Not applicable" && put(value, language);
  // The provider's own note is English and may be long: its first sentence gives the dates.
  const note = record.note ? ` ${/^.{10,200}?\.(?= |$)/.exec(record.note)?.[0] ?? ""}`.trimEnd() : "";
  return [
    `**${record.title}**`,
    line(words.somalia, record.somalia && `${put(record.somalia, language)}${quote}`),
    line(words.cost, known(record.cost)),
    line(words.certificate, known(record.certificate)),
    line(words.deadline, record.deadline && `${put(record.deadline, language)}.${note}`),
    line(words.level, known(record.level)),
    line(words.prepare, record.documents),
    line(words.link, record.link && `[${record.title}](${record.link}) (${words.checked} ${record.checked})`),
  ]
    .filter(Boolean)
    .join("\n");
}

function table(records, language) {
  const words = SAY[language];
  const row = (cells) => `| ${cells.map((c) => oneLine(c).replaceAll("|", "/")).join(" | ")} |`;
  return [
    row([words.name, words.somalia, words.cost, words.certificate, words.deadline, words.level]),
    row(Array(6).fill("---")),
    ...records.map((r) =>
      row([
        `[${r.title}](${r.link})`,
        ...[r.somalia, r.cost, r.certificate, r.deadline, r.level].map((value) => put(value, language)),
      ]),
    ),
  ].join("\n");
}

/** The answer for the visitor, made only from the researcher's report. */
function explain(text, language) {
  const words = SAY[language];
  const parts = [];
  for (const { heading, records } of readReport(text)) {
    const cards = () => records.map((r) => card(r, language));
    if (heading === "found") parts.push(words.found(records.length), ...cards());
    else if (heading === "related") parts.push(words.none, words.related, ...cards());
    else if (heading === "loans") parts.push(words.loans, ...cards());
    else if (heading === "none") parts.push(words.none, examples(language));
    else if (heading === "compare") parts.push(words.compare, table(records, language));
    else if (heading === "no_profile") parts.push(words.no_profile);
    else if (heading === "readiness")
      parts.push(
        words.readiness,
        records
          .map((r) => `- [${r.title}](${r.link}): ${words.counts(r.met, r.not_met, r.unknown)}`)
          .join("\n"),
      );
    else if (heading === "plan")
      parts.push(
        ...(records.length
          ? [
              words.plan,
              records
                .map(
                  (r) =>
                    `- **${r.title}**. ${words.deadline}: ${put(r.deadline, language)}. ${words.documents}: ${r.documents || words.no_documents}`,
                )
                .join("\n"),
            ]
          : [words.no_plan]),
      );
  }
  return parts.length ? parts.join("\n\n") : words.failed;
}

function conciergeStep(messages) {
  const { question, done } = thisTurn(messages);
  const language = replyLanguage(question) ?? "English";
  const words = SAY[language];
  const answer = (text) => say(`${text}\n\n${words.note}`);
  const want = understand(question);

  const last = done.at(-1);
  if (last?.name === SAVE) {
    const result = resultOf(last);
    if (!result?.ok) return answer(words.not_saved);
    return answer(result.changed ? words.saved(result.title) : words.already(result.title));
  }
  if (last) {
    if (want.intent === "save" && want.ids.length === 1) {
      const found = readReport(reportText(last)).some((s) => s.records.some((r) => r.id === want.ids[0]));
      return found ? call(SAVE, { id: want.ids[0] }) : answer(words.failed);
    }
    return answer(explain(reportText(last), language));
  }
  if (want.intent === "save" && want.ids.length !== 1) return answer(words.save_which);
  if (["find", "details", "compare", "save", "plan", "readiness"].includes(want.intent))
    return call(RESEARCHER, { request: toRequest(want) });
  return answer(`${words[want.intent]}\n\n${examples(language)}`);
}

/**
 * The next step of an agent: text for its caller, or tools to call.
 *
 * :param messages: The agent's messages in the OpenAI format.
 * :param tools: The tools the runtime offers this agent; they show which agent asks.
 * :return: { content } or { calls: [{ name, args }] }.
 */
export function nextStep(messages, tools) {
  const offered = new Set((tools ?? []).map((tool) => tool?.function?.name));
  let step;
  if (offered.has(RESEARCHER)) step = conciergeStep(messages);
  else if (offered.has("website_filter_opportunities")) step = researcherStep(messages);
  else step = say(`${SAY.English.partner}\n\n${examples("English")}`);
  // Never call a tool the runtime did not offer.
  if (step.calls?.some(({ name }) => !offered.has(name))) return say(SAY.English.failed);
  return step;
}

// ------------------------------------------------------------------ the HTTP endpoint

const HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  // Any page may call it: it holds no secret, reads no cookie and costs nothing.
  "Access-Control-Allow-Origin": "*",
};
const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...HEADERS, "Content-Type": "application/json; charset=utf-8" },
  });
const refuse = (status, message) => json(status, { error: { message, type: "invalid_request_error" } });

/** Answer a request under DEMO_PATH. It never throws for bad input. */
export async function handleDemo(request) {
  const path = new URL(request.url).pathname;
  if (request.method === "OPTIONS")
    return new Response(null, {
      status: 204,
      headers: {
        ...HEADERS,
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Max-Age": "86400",
      },
    });
  if (path === `${DEMO_PATH}/models` && request.method === "GET")
    return json(200, { object: "list", data: [{ id: DEMO_MODEL, object: "model", owned_by: "this-site" }] });
  if (path !== `${DEMO_PATH}/chat/completions`) return refuse(404, "No such address.");
  if (request.method !== "POST") return refuse(405, "Use POST.");
  if (Number(request.headers.get("Content-Length")) > MAX_BODY_CHARS)
    return refuse(413, "The request is too large.");

  let body;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_CHARS) return refuse(413, "The request is too large.");
    body = JSON.parse(text);
  } catch {
    return refuse(400, "Send JSON.");
  }
  const { messages, tools } = body ?? {};
  if (!Array.isArray(messages) || !messages.length || messages.length > MAX_MESSAGES)
    return refuse(400, `Send 1 to ${MAX_MESSAGES} messages.`);
  if (tools !== undefined && !Array.isArray(tools)) return refuse(400, "tools must be a list.");

  let step;
  try {
    step = nextStep(messages, tools);
  } catch {
    step = say(SAY.English.failed); // a message no rule expected: say so, never crash
  }
  const toolCalls = step.calls?.map(({ name, args }, index) => ({
    index,
    id: `demo_${messages.length}_${index}`,
    type: "function",
    function: { name, arguments: JSON.stringify(args) },
  }));
  const reply = {
    role: "assistant",
    content: step.content ?? null,
    ...(toolCalls && { tool_calls: toolCalls }),
  };
  const finish = toolCalls ? "tool_calls" : "stop";
  const base = { id: "demo", created: 0, model: DEMO_MODEL };
  if (body.stream !== true)
    return json(200, {
      ...base,
      object: "chat.completion",
      choices: [{ index: 0, message: reply, finish_reason: finish }],
    });
  const chunk = (delta, reason) =>
    `data: ${JSON.stringify({ ...base, object: "chat.completion.chunk", choices: [{ index: 0, delta, finish_reason: reason }] })}\n\n`;
  return new Response(`${chunk(reply, null)}${chunk({}, finish)}data: [DONE]\n\n`, {
    headers: { ...HEADERS, "Content-Type": "text/event-stream; charset=utf-8" },
  });
}
