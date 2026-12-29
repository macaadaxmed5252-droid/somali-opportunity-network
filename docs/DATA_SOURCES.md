# Data sources

The verified opportunity dataset (T6, extended in T17): what it contains, where each fact
comes from, what is still unknown, and how the data is checked.

- Data file: `public/data/opportunities.json` (schema version 3)
- Schema and validator: `public/core/opportunity-schema.js`
- Release check: `npm run validate:data` (add `-- --online` to request every URL)
- Verified on: each record has its own `verification_date`. **2026-12-27** for Chevening,
  Türkiye, The Odin Project and Exercism (corrected that day); **2026-12-13** for DAAD EPOS and
  freeCodeCamp; **2026-12-28** for the two Türkiye–IsDB joint records; **2026-12-29** for the nine added that day; **2026-12-19** for the rest
- Recheck on 2026-12-27: the other records' main facts were compared with their official pages
  and no difference was found; their dates were not moved. DAAD's pages could not be read (§4)

## 1. Research rules

The rules come from the T6 brief.

1. **Official sources only.** Every fact comes from the provider's own pages, such as a
   government site, a university or the organisation itself. Blogs, aggregators and memory
   are not used.
2. **Every URL is requested.** On 2026-12-13 all 40 URLs in the file returned HTTP 200. On
   2026-12-19, 48 of 50 returned HTTP 200; the two DAAD addresses answered 503 from this
   network (the known QA-07 issue) (`validate:data -- --online`).
3. **Eligibility is the current text.** It is taken from the current eligibility page, not
   from earlier rounds.
4. **Somalia is checked separately.** A record says Somalia is eligible only when the
   official source names Somalia, says applicants from all countries may apply, or accepts a
   group that includes Somalia (such as any African country), which the site labels apart. The record
   then keeps the quote and the page it came from. Otherwise the status is `unknown`.
5. **"Free" means the provider says free.** The learning and the certificate are recorded
   separately (rule 10).
6. **A deadline date only when the provider confirms it.** A recurring pattern is not a
   deadline: it goes in the note.
7. **Each record has its own verification date.**
8. **Unknown is written as unknown.** `null`, `unknown`, `not_stated` or `not_announced` is
   used, never a guess.
9. **Nothing is invented.** Candidates that could not be confirmed were left out (§5).
10. **A free audit is not a free certificate.** `cost.certificate` is a separate field. The
    validator refuses a "free" course whose certificate is paid.

## 2. Schema (version 3)

Every field must be present. Where the source states nothing, the value is `null` or an
explicit unknown value. Unknown fields are refused.

| Field                        | Type                  | Meaning / rule                                                                                                                                                                                                                                                                                               |
| ---------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `id`                         | slug                  | Lowercase words joined by hyphens, at most 80 characters, unique                                                                                                                                                                                                                                             |
| `title`, `provider`          | text                  | Required                                                                                                                                                                                                                                                                                                     |
| `category`                   | enum                  | `scholarship`, `course` (free online course), `tech_program`, `resource` (programming resource)                                                                                                                                                                                                              |
| `summary`                    | text ≤ 300            | Card text (added for the interface)                                                                                                                                                                                                                                                                          |
| `description`                | text ≤ 2000           | What it is, from the source                                                                                                                                                                                                                                                                                  |
| `eligibility`                | text or `null`        | Requirements as published. `null` = none published                                                                                                                                                                                                                                                           |
| `country_restrictions`       | object                | `scope`: `all_countries`, `listed_countries`, `country_group` (a group that includes Somalia, which is not named) or `not_stated`<br>`somalia`: `eligible`, `not_eligible` or `unknown`<br>`evidence`: a quote<br>`source_url`: the page quoted. `eligible` / `not_eligible` require evidence and source_url |
| `cost`                       | object                | `type`: `free`, `funded`, `interest_free_loan`, `partial`, `paid`, `free_with_paid_certificate` or `not_stated`<br>`certificate`: `free`, `paid`, `none`, `not_applicable` or `unknown`<br>`note`                                                                                                            |
| `deadline`                   | object                | `kind`: `fixed`, `rolling`, `varies`, `not_announced`, `closed`, `none` or `not_stated`<br>`date`: only for `fixed` (required) or `closed`<br>`note`                                                                                                                                                         |
| `official_url`, `source_url` | https URL             | `source_url` is the page the facts were checked on                                                                                                                                                                                                                                                           |
| `additional_sources`         | https URLs (optional) | Other official pages used                                                                                                                                                                                                                                                                                    |
| `verification_date`          | YYYY-MM-DD            | Not in the future. Older than 180 days fails the release check                                                                                                                                                                                                                                               |
| `verification_status`        | enum                  | `verified`, `needs_review`, `unverified`, `demo`. Only `verified` can be published and shown                                                                                                                                                                                                                 |
| `tags`                       | slugs                 | 1 to 12, unique                                                                                                                                                                                                                                                                                              |
| `level`                      | enum list             | `beginner`, `intermediate`, `advanced`, `all_levels`, `undergraduate`, `masters`, `doctoral` or `not_stated`                                                                                                                                                                                                 |
| `language`                   | list or `null`        | Language of instruction. `null` = not stated                                                                                                                                                                                                                                                                 |
| `duration`                   | text or `null`        | As published                                                                                                                                                                                                                                                                                                 |
| `mode`                       | enum or `null`        | `online`, `online_self_paced`, `online_live`, `in_person` or `hybrid`                                                                                                                                                                                                                                        |
| `notes`                      | text or `null`        | Caveats a learner should know                                                                                                                                                                                                                                                                                |
| `requirements`               | list (optional)       | Structured entry requirements, version 3 (below). Left out = none recorded                                                                                                                                                                                                                                   |
| `documents`                  | list (optional)       | Application documents: `{ name, note or null, source_url }`, 1 to 15. Left out = none recorded                                                                                                                                                                                                               |

The brief's field names are used as written: `official_url`, `source_url`,
`verification_date` and `verification_status`. `country_restrictions` holds the Somalia
status.

The validator also enforces consistency between fields:

- `scope: not_stated` cannot have a known Somalia status;
- `scope: all_countries` must say Somalia is `eligible`;
- `free_with_paid_certificate` needs `certificate: paid`.

### Requirements (version 3)

Each requirement keeps the provider's own wording (`text`, at most 400 characters) and the
page it is on (`source_url`). The structured value lets the readiness check (T18) compare it
with a visitor's profile; the text is what the visitor reads.

| `kind`            | Extra field                                    | Meaning                                                    |
| ----------------- | ---------------------------------------------- | ---------------------------------------------------------- |
| `open`            | none                                           | The source says anyone may join, with no entry requirement |
| `education`       | `min_education`: `secondary` … `doctoral`      | Lowest completed level                                     |
| `work_experience` | `min_years`: 1 to 20                           | Whole years, only when the source gives a number           |
| `language`        | `tests`: `[{ test, min_score or null }]` (≤ 8) | Proof of a language; empty list when no test is named      |
| `age`             | `min_age` and/or `max_age`: 10 to 99           | A limit the source states as one number                    |
| `other`           | none                                           | Anything else, as text only                                |

Rules: `open` cannot sit with `education`, `work_experience` or `age`; at most one each of
`open`, `education`, `work_experience` and `age`. A limit that differs by level (Türkiye's
ages) or has no number ("relevant professional experience") stays `other`, so it is never
turned into a number the source did not give. "Under 21" is not rewritten as 20: such limits
are kept as text.

## 3. The records

| Id                                      | Category     | Somalia                                                                                     | Cost / certificate                                                   | Deadline                                 | Verified on (source)                                                                                                                                                                                                   |
| --------------------------------------- | ------------ | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- | ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `chevening-scholarships`                | scholarship  | **Eligible, named**: Somalia is in the country list and has the page "Chevening in Somalia" | Fully funded                                                         | **Closed** (2027–28 round)               | [chevening.org/scholarship/somalia](https://www.chevening.org/scholarship/somalia/)                                                                                                                                    |
| `turkiye-scholarships`                  | scholarship  | **Eligible, all countries**: "Citizens of all countries"                                    | Fully funded                                                         | **Not announced** for 2027               | [turkiyeburslari.gov.tr/scholarshipsprograms](https://www.turkiyeburslari.gov.tr/scholarshipsprograms)                                                                                                                 |
| `erasmus-mundus-joint-masters`          | scholarship  | **Eligible, all countries**: "Students from all over the world are welcome."                | Funded, for scholarship holders                                      | **Varies** by programme                  | [erasmus-plus.ec.europa.eu](https://erasmus-plus.ec.europa.eu/opportunities/opportunities-for-individuals/students/erasmus-mundus-joint-masters)                                                                       |
| `daad-epos-development-postgraduate`    | scholarship  | **Eligible, named** in DAAD's EPOS country list                                             | Partly funded (monthly payment)                                      | **Varies** by course                     | [DAAD scholarship database](https://www2.daad.de/deutschland/stipendium/datenbank/en/21148-scholarship-database/?status=&origin=&subjectGrps=&daad=&intention=&q=development&page=1&detail=50076777)                   |
| `harvard-cs50x`                         | course       | Not stated                                                                                  | Free / **free** CS50 certificate (edX verified certificate is paid)  | **Fixed: 2027-06-30** (term end)         | [cs50.harvard.edu/x/faqs](https://cs50.harvard.edu/x/faqs/)                                                                                                                                                            |
| `elements-of-ai-introduction`           | course       | Not stated                                                                                  | Free / **free** certificate                                          | None (self-paced)                        | [elementsofai.com FAQ](https://www.elementsofai.com/faq/i-have-passed-an-elements-of-ai-course-where-is-my-certificate-2)                                                                                              |
| `mit-opencourseware`                    | course       | Not stated                                                                                  | Free / **no** certificate or credit                                  | None                                     | [ocw.mit.edu/about](https://ocw.mit.edu/about/)                                                                                                                                                                        |
| `freecodecamp`                          | tech_program | Not stated                                                                                  | Free / **free** certifications                                       | None (self-paced)                        | [freecodecamp.org/news/about](https://www.freecodecamp.org/news/about/)                                                                                                                                                |
| `the-odin-project`                      | tech_program | Not stated                                                                                  | Free / **no** certificate                                            | Not stated                               | [theodinproject.com/about](https://www.theodinproject.com/about)                                                                                                                                                       |
| `ibm-skillsbuild`                       | tech_program | Not stated                                                                                  | Free / credential cost **unknown**                                   | Not stated                               | [skillsbuild.org/adult-learners](https://skillsbuild.org/adult-learners)                                                                                                                                               |
| `mdn-learn-web-development`             | resource     | Not stated                                                                                  | Free / certificate **unknown**                                       | None                                     | [developer.mozilla.org Learn](https://developer.mozilla.org/en-US/docs/Learn_web_development)                                                                                                                          |
| `exercism`                              | resource     | Not stated                                                                                  | Free / certificate **unknown**                                       | None                                     | [exercism.org/about](https://exercism.org/about)                                                                                                                                                                       |
| `isdb-icf-undergraduate-ldmc`           | scholarship  | **Eligible, named**: "LIST OF ELIGIBLE LDMCs … 17. Somalia"                                 | **Interest-free loan**, repaid after work                            | Not stated (2027–28 call open)           | [IsDB ICF booklet (PDF)](https://www.isdb.org/sites/default/files/media/documents/2026-12/Booklet-%20The%20ICF%20Undergraduate%20Scholarship%20Program%20for%20Bachelor%20and%20Technical%20Diploma%20for%20LDMCs.pdf) |
| `isdb-msc-ldmc`                         | scholarship  | **Eligible, named**: "LIST OF ELIGIBLE LDMCs … 17. Somalia"                                 | Fully funded                                                         | Not stated (2027–28 call open)           | [IsDB M.Sc. booklet (PDF)](https://www.isdb.org/sites/default/files/media/documents/2026-11/Booklet%20-%20MSC_Master.pdf)                                                                                              |
| `isdb-merit-phd-msp`                    | scholarship  | **Eligible, named**: "MEMBER COUNTRIES … 45. Somalia"                                       | Fully funded                                                         | Not stated (2027–28 call open)           | [IsDB MSP booklet (PDF)](https://www.isdb.org/sites/default/files/media/documents/2026-11/Booklet-%20MSP-PhD.pdf)                                                                                                      |
| `harvard-cs50p`                         | course       | Not stated                                                                                  | Free / **free** CS50 certificate (edX verified certificate optional) | Not stated                               | [cs50.harvard.edu/python](https://cs50.harvard.edu/python/)                                                                                                                                                            |
| `turkiye-isdb-joint-2027-undergraduate` | scholarship  | **Eligible, named** in the official 2027 country list (associate and bachelor's)            | **Interest-free loan** (2025 announcement)                           | **Fixed: 2027-02-20** (opens 2027-01-10) | [2027 announcement](https://www.turkiyeburslari.gov.tr/announcements/ytb-islamic-development-bank-isdb-joint-scholarship-program-2027-applicaiton-period-128)                                                          |
| `turkiye-isdb-joint-2027-graduate`      | scholarship  | **Eligible, named** in the official 2027 country list (master's and PhD)                    | Fully funded                                                         | **Fixed: 2027-02-20** (opens 2027-01-10) | [2027 announcement](https://www.turkiyeburslari.gov.tr/announcements/ytb-islamic-development-bank-isdb-joint-scholarship-program-2027-applicaiton-period-128)                                                          |

Added on 2026-12-29 (these and the 18 rows above are the 27 records):

| Id                          | Category    | Somalia                                                               | Cost / certificate          | Deadline                                 | Source                                                                                                            |
| --------------------------- | ----------- | --------------------------------------------------------------------- | --------------------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `udst-amiri`                | scholarship | **Eligible, all countries**: "from all over the world"                | Fully funded                | **Fixed: 2027-03-31** (opens 2027-01-10) | [udst.edu.qa](https://www.udst.edu.qa/node/2472)                                                                  |
| `brunei-bdgs`               | scholarship | **Eligible, group**: OIC members; the OIC's member list names Somalia | Fully funded                | **Fixed: 2027-02-15**                    | [mfa.gov.bn](https://www.mfa.gov.bn/scholarships/applications)                                                    |
| `al-qasimia`                | scholarship | Not stated ("international students")                                 | Fully funded                | Not announced                            | [alqasimia.ac.ae](https://www.alqasimia.ac.ae/en/AdmissionRegistration/Bachelor/Pages/AdmissionRequirements.aspx) |
| `romania-mfa`               | scholarship | **Eligible, group**: all non-EU countries                             | Partly funded               | Not announced                            | [studyinromania.gov.ro](https://scholarships.studyinromania.gov.ro/scholarship-about)                             |
| `joint-japan-world-bank`    | scholarship | **Eligible, named** in the 2027 list                                  | Fully funded                | **Varies**: 2027-02-26 or 2027-05-21     | [worldbank.org](https://www.worldbank.org/en/programs/scholarships/jj-wbgsp)                                      |
| `aims-ai-masters`           | scholarship | **Eligible, group**: any African country                              | Fully funded                | **Fixed: 2027-03-08** (opens 2027-01-04) | [ai.aims.ac.za](https://ai.aims.ac.za/apply)                                                                      |
| `qatar-university-graduate` | scholarship | Not stated ("international students")                                 | Fully funded                | **Fixed: 2027-02-28**                    | [qu.edu.qa](https://www.qu.edu.qa/en-us/newsroom/newsdetails/33938)                                               |
| `full-stack-open`           | course      | Not stated                                                            | Free / **free** certificate | Not stated                               | [fullstackopen.com](https://fullstackopen.com/en/part0/general_info/)                                             |
| `hugging-face-ai-agents`    | course      | Not stated                                                            | Free / **free** certificate | None                                     | [huggingface.co](https://huggingface.co/learn/agents-course/unit0/introduction)                                   |

**Somalia:**

- 14 of 27 records have official evidence that applicants from Somalia can apply. The site
  shows this under "Confirmed for Somalia".
- For the other 13, the source says nothing either way, and the site says "Eligibility not
  stated".
- The dataset does not claim that every opportunity accepts Somali applicants.

### What is known to be unknown, and caveats

- **Chevening:**
  - The next round's dates are not published. Only last round's August-to-October pattern
    is noted.
  - Somalia has no UK visa centre or TB testing facility, so applicants must travel to
    another country for these at their own cost.
- **Türkiye Scholarships:**
  - The site calls 10 January to 20 February the yearly application period, but 2027 is not
    announced, so the deadline is `not_announced`.
  - The language of study is not stated.
  - Stipends are in Turkish lira at the time of checking.
  - The language test scores belong to the Merit Scholarship Program only. Until 2026-12-27 the
    record wrongly gave them for every master's and PhD applicant.
- **Erasmus Mundus:**
  - The overview pages give no scholarship amounts.
  - Not every programme offers scholarships.
- **DAAD EPOS:**
  - Since a cyberattack on 17 December 2026 DAAD's pages redirect to `daad-interim.de`, which
    says no applications can be submitted for now. The record says so and keeps the facts as
    checked on 2026-12-13. Recheck it when the pages return.
  - The linked country list is labelled "validity 2024 - 2025". Somalia is on it and in the
    programme page's country selector.
  - Learners are told to confirm with the course.
  - Benefits beyond the monthly payment are not recorded.
- **CS50x:**
  - The date is the end of the current term, as stated in the FAQ.
  - The edX page's "next course starts" date looked stale and was not used.
  - The language of instruction is not stated.
- **Elements of AI:** language versions exist but are not listed, and the provider's legal
  entity is not named on the pages checked.
- **freeCodeCamp:** the 300-hours-per-certification estimate comes from an FAQ last updated in
  2019, and the curriculum page could not be read as text.
- **Exercism:** the site says both "65+" and "89" languages. The tracks page lists 89.
- **IsDB (all three):**
  - The 2027–2028 call is announced as open, but no closing date is given on the pages read,
    so the deadline is `not_stated`. Applications go through the IsDB portal
    (isdbscholarships.smartsimple.com).
  - `cost.type` is `interest_free_loan` for the ICF award since 2026-12-28; before that it showed
    as "Fully funded". The "Free or funded" filter leaves loans out.
  - The ICF award is an interest-free loan (Qard-Hasan) repaid after graduation and work to a
    local IsDB Education Trust. The record says so in its summary and cost note.
  - The MSP is awarded through institutions: candidates are nominated by the institution
    they work for at home.
  - Application document lists are not published in the booklets; only the documents they
    name (language certificate, translations, admission letter, nomination, research
    proposal) are recorded.
- **Türkiye–IsDB joint programme 2027:**
  - It is two records because the money differs by level. The 2024 and 2025 announcements say
    associate and bachelor's awards are interest-free loans. The 2027 announcement does not
    repeat it, so the record names its source and asks learners to confirm.
  - Age limits, grades and language scores are not in the announcement, so none are recorded.
- **CS50P:** the deadline, the term dates and "self-paced" are not stated on the CS50P pages,
  so they are not recorded.
- **Brunei:** the ministry's page is built by script, so its text was read from the site's own script
  file. The allowance amount is not on the pages read.
- **Joint Japan/World Bank:** each programme uses one of two windows, so no single date is given.
- **Checked on 2026-12-29 and left out:** KAIST (closes 14 January) and NYU Abu Dhabi (5 January) are too
  close; KFUPM's own pages disagree on fees; Khalifa University may cover only part of the tuition;
  University of the People charges about USD 7,260 in fees. Closed or without Somalia: Swedish
  Institute, VLIR-UOS, Ashinaga, Mastercard Foundation at Rwanda and USIU.
- **Level** is `not_stated` wherever the provider does not say who the material is for.

## 4. Mapping to the page

The store (`opportunity-store.js`):

- validates every record with `validateRecord`;
- shows only `verified` records, plus `demo` records in a demonstration file;
- converts each record with `toRecord` into the shape the page and assistant read (see
  `STATE_MANAGEMENT.md`).

Somalia mapping:

- `listed_countries` + eligible → "Somalia named";
- `all_countries` + eligible → "Open to all countries";
- `unknown` → "Eligibility not stated";
- `not_eligible` → "Somalia excluded".

The detail page shows:

- the certificate cost;
- the deadline note;
- the "Good to know" notes;
- every source.

## 5. Candidates left out

| Candidate                                                   | Why it is not in the dataset                                                                                                                                                                     |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| ALX Africa                                                  | The official FAQ returns 404. The programme pages show only "Opens 2027". Eligible countries, Somalia, cost terms ("$5 a month" for "eligible learners") and requirements could not be confirmed |
| Cisco Networking Academy                                    | The official pages did not render readable content, so no course, cost or certificate fact could be confirmed                                                                                    |
| Microsoft Learn                                             | The training page does not state that paths are free or what exams cost                                                                                                                          |
| Elements of AI: Building AI                                 | The course is free but its certificate costs 50 euros. It is noted on the Introduction record and could be added as its own `free_with_paid_certificate` record                                  |
| Mastercard Foundation Scholars (T17)                        | Somalia appears only in a list of places the programme works in, not in an eligibility rule. Eligibility is set by each partner university, and the partner list did not load                    |
| Stipendium Hungaricum (T17)                                 | Somalia is not found as a sending partner: the partner list did not render, and the 2027/28 call does not name Somalia                                                                           |
| Swedish Institute SISGP (T17)                               | The official page answered HTTP 403                                                                                                                                                              |
| Chinese Government Scholarship, GKS Korea, Nuffic OKP (T17) | The official sites answered 412, timed out, or 403, so nothing could be confirmed                                                                                                                |
| MEXT Japan (T17)                                            | The Study in Japan pages do not name Somalia or the embassy that handles Somali applicants                                                                                                       |
| Aga Khan Foundation ISP (T17)                               | Somalia is not in the example country list, and the 2026–2027 cycle is closed                                                                                                                    |
| Kaggle Learn, Khan Academy, Coursera Financial Aid (T17)    | The pages render in the browser only; no readable text could be checked                                                                                                                          |
| Google Machine Learning Crash Course (T17)                  | The pages do not state the cost or a certificate                                                                                                                                                 |

## 6. Keeping the data trustworthy

- Before each release, run `npm run validate:data`. It fails when:
  - a record is invalid or not verified;
  - an id repeats;
  - a fixed deadline has passed;
  - a verification is older than 180 days.

  It uses today's date, so it will flag:
  - both Türkiye–IsDB joint records after 2027-02-20 (the build then stops until they are
    updated);
  - CS50x after 2027-06-30;
  - every record after 2027-06-11.

- `npm run validate:data -- --online` requests every URL. It is an explicit, opt-in command,
  separate from the build.
- To update a record:
  1. Re-read its official pages.
  2. Change only what they state.
  3. Set `verification_date`.
  4. Run the check.
- A record that cannot be re-confirmed is set to `needs_review`. The store then hides it.
- The automated tests (`tests/opportunitySchema.test.mjs`) cover:
  - invalid URLs;
  - missing and unknown fields;
  - duplicate ids;
  - incorrect categories;
  - expired deadlines;
  - unverified, stale and future-dated records;
  - requirement and document shapes (version 3), each kind with only its own fields;
  - free-versus-paid certificates;
  - Somalia claims without evidence.

  The page tests use the fictional fixture `tests/fixtures/demo-opportunities.json`, so they
  do not change when the real data changes.
