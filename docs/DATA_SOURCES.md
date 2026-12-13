# Data sources

The first verified opportunity dataset (T6): what it contains, where each fact comes from,
what is still unknown, and how the data is checked.

- Data file: `public/data/opportunities.json` (schema version 2)
- Schema and validator: `public/core/opportunity-schema.js`
- Release check: `npm run validate:data` (add `-- --online` to request every URL)
- Verified on: **2026-12-13**, for every record

## 1. Research rules

The rules come from the T6 brief.

1. **Official sources only.** Every fact comes from the provider's own pages, such as a
   government site, a university or the organisation itself. Blogs, aggregators and memory
   are not used.
2. **Every URL is requested.** On 2026-12-13 all 40 URLs in the file returned HTTP 200
   (`validate:data -- --online`).
3. **Eligibility is the current text.** It is taken from the current eligibility page, not
   from earlier rounds.
4. **Somalia is checked separately.** A record says Somalia is eligible only when the
   official source names Somalia or says applicants from all countries may apply. The record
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

## 2. Schema (version 2)

Every field must be present. Where the source states nothing, the value is `null` or an
explicit unknown value. Unknown fields are refused.

| Field                        | Type                  | Meaning / rule                                                                                                                                                                                                                          |
| ---------------------------- | --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                         | slug                  | Lowercase words joined by hyphens, at most 80 characters, unique                                                                                                                                                                        |
| `title`, `provider`          | text                  | Required                                                                                                                                                                                                                                |
| `category`                   | enum                  | `scholarship`, `course` (free online course), `tech_program`, `resource` (programming resource)                                                                                                                                         |
| `summary`                    | text ≤ 300            | Card text (added for the interface)                                                                                                                                                                                                     |
| `description`                | text ≤ 2000           | What it is, from the source                                                                                                                                                                                                             |
| `eligibility`                | text or `null`        | Requirements as published. `null` = none published                                                                                                                                                                                      |
| `country_restrictions`       | object                | `scope`: `all_countries`, `listed_countries` or `not_stated`<br>`somalia`: `eligible`, `not_eligible` or `unknown`<br>`evidence`: a quote<br>`source_url`: the page quoted. `eligible` / `not_eligible` require evidence and source_url |
| `cost`                       | object                | `type`: `free`, `funded`, `partial`, `paid`, `free_with_paid_certificate` or `not_stated`<br>`certificate`: `free`, `paid`, `none`, `not_applicable` or `unknown`<br>`note`                                                             |
| `deadline`                   | object                | `kind`: `fixed`, `rolling`, `varies`, `not_announced`, `closed`, `none` or `not_stated`<br>`date`: only for `fixed` (required) or `closed`<br>`note`                                                                                    |
| `official_url`, `source_url` | https URL             | `source_url` is the page the facts were checked on                                                                                                                                                                                      |
| `additional_sources`         | https URLs (optional) | Other official pages used                                                                                                                                                                                                               |
| `verification_date`          | YYYY-MM-DD            | Not in the future. Older than 180 days fails the release check                                                                                                                                                                          |
| `verification_status`        | enum                  | `verified`, `needs_review`, `unverified`, `demo`. Only `verified` can be published and shown                                                                                                                                            |
| `tags`                       | slugs                 | 1 to 12, unique                                                                                                                                                                                                                         |
| `level`                      | enum list             | `beginner`, `intermediate`, `advanced`, `all_levels`, `undergraduate`, `masters`, `doctoral` or `not_stated`                                                                                                                            |
| `language`                   | list or `null`        | Language of instruction. `null` = not stated                                                                                                                                                                                            |
| `duration`                   | text or `null`        | As published                                                                                                                                                                                                                            |
| `mode`                       | enum or `null`        | `online`, `online_self_paced`, `online_live`, `in_person` or `hybrid`                                                                                                                                                                   |
| `notes`                      | text or `null`        | Caveats a learner should know                                                                                                                                                                                                           |

The brief's field names are used as written: `official_url`, `source_url`,
`verification_date` and `verification_status`. `country_restrictions` holds the Somalia
status.

The validator also enforces consistency between fields:

- `scope: not_stated` cannot have a known Somalia status;
- `scope: all_countries` must say Somalia is `eligible`;
- `free_with_paid_certificate` needs `certificate: paid`.

## 3. The records

| Id                                   | Category     | Somalia                                                                                     | Cost / certificate                                                  | Deadline                         | Verified on (source)                                                                                                                                                                                 |
| ------------------------------------ | ------------ | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `chevening-scholarships`             | scholarship  | **Eligible, named**: Somalia is in the country list and has the page "Chevening in Somalia" | Fully funded                                                        | **Closed** (2027–28 round)       | [chevening.org/scholarship/somalia](https://www.chevening.org/scholarship/somalia/)                                                                                                                  |
| `turkiye-scholarships`               | scholarship  | **Eligible, all countries**: "Citizens of all countries"                                    | Fully funded                                                        | **Not announced** for 2027       | [turkiyeburslari.gov.tr/scholarshipsprograms](https://www.turkiyeburslari.gov.tr/scholarshipsprograms)                                                                                               |
| `erasmus-mundus-joint-masters`       | scholarship  | **Eligible, all countries**: "Students from all over the world are welcome."                | Funded, for scholarship holders                                     | **Varies** by programme          | [erasmus-plus.ec.europa.eu](https://erasmus-plus.ec.europa.eu/opportunities/opportunities-for-individuals/students/erasmus-mundus-joint-masters)                                                     |
| `daad-epos-development-postgraduate` | scholarship  | **Eligible, named** in DAAD's EPOS country list                                             | Partly funded (monthly payment)                                     | **Varies** by course             | [DAAD scholarship database](https://www2.daad.de/deutschland/stipendium/datenbank/en/21148-scholarship-database/?status=&origin=&subjectGrps=&daad=&intention=&q=development&page=1&detail=50076777) |
| `harvard-cs50x`                      | course       | Not stated                                                                                  | Free / **free** CS50 certificate (edX verified certificate is paid) | **Fixed: 2027-06-30** (term end) | [cs50.harvard.edu/x/faqs](https://cs50.harvard.edu/x/faqs/)                                                                                                                                          |
| `elements-of-ai-introduction`        | course       | Not stated                                                                                  | Free / **free** certificate                                         | None (self-paced)                | [elementsofai.com FAQ](https://www.elementsofai.com/faq/i-have-passed-an-elements-of-ai-course-where-is-my-certificate-2)                                                                            |
| `mit-opencourseware`                 | course       | Not stated                                                                                  | Free / **no** certificate or credit                                 | None                             | [ocw.mit.edu/about](https://ocw.mit.edu/about/)                                                                                                                                                      |
| `freecodecamp`                       | tech_program | Not stated                                                                                  | Free / **free** certifications                                      | None (self-paced)                | [freecodecamp.org/news/about](https://www.freecodecamp.org/news/about/)                                                                                                                              |
| `the-odin-project`                   | tech_program | Not stated                                                                                  | Free / certificate **unknown**                                      | Not stated                       | [theodinproject.com/about](https://www.theodinproject.com/about)                                                                                                                                     |
| `ibm-skillsbuild`                    | tech_program | Not stated                                                                                  | Free / credential cost **unknown**                                  | Not stated                       | [skillsbuild.org/adult-learners](https://skillsbuild.org/adult-learners)                                                                                                                             |
| `mdn-learn-web-development`          | resource     | Not stated                                                                                  | Free / certificate **unknown**                                      | None                             | [developer.mozilla.org Learn](https://developer.mozilla.org/en-US/docs/Learn_web_development)                                                                                                        |
| `exercism`                           | resource     | Not stated                                                                                  | Free / certificate **unknown**                                      | None                             | [exercism.org/about](https://exercism.org/about)                                                                                                                                                     |

**Somalia:**

- 4 of 12 records have official evidence that applicants from Somalia can apply. The site
  shows this under "Confirmed for Somalia".
- For the other 8, the source says nothing either way, and the site says "Eligibility not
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
- **Erasmus Mundus:**
  - The overview pages give no scholarship amounts.
  - Not every programme offers scholarships.
- **DAAD EPOS:**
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
- **Exercism:** the site says both "65+" and "85" languages. The tracks page lists 85.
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

| Candidate                   | Why it is not in the dataset                                                                                                                                                                     |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| ALX Africa                  | The official FAQ returns 404. The programme pages show only "Opens 2027". Eligible countries, Somalia, cost terms ("$5 a month" for "eligible learners") and requirements could not be confirmed |
| Cisco Networking Academy    | The official pages did not render readable content, so no course, cost or certificate fact could be confirmed                                                                                    |
| Microsoft Learn             | The training page does not state that paths are free or what exams cost                                                                                                                          |
| Elements of AI: Building AI | The course is free but its certificate costs 50 euros. It is noted on the Introduction record and could be added as its own `free_with_paid_certificate` record                                  |

## 6. Keeping the data trustworthy

- Before each release, run `npm run validate:data`. It fails when:
  - a record is invalid or not verified;
  - an id repeats;
  - a fixed deadline has passed;
  - a verification is older than 180 days.

  It uses today's date, so it will flag:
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
  - free-versus-paid certificates;
  - Somalia claims without evidence.

  The page tests use the fictional fixture `tests/fixtures/demo-opportunities.json`, so they
  do not change when the real data changes.
