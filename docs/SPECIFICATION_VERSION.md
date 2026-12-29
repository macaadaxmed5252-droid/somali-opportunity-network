# Specification version

Which version of the Worldwide Agentic Web MVP specification this project implements, and the
evidence for it. Every fact below was read from the official repository's git history
(`https://github.com/cognizant-ai-labs/agentic-web`, local clone `../agentic-web-reference/`,
checked out at `c664b0f2a7b8bb9a7d2a82468dfe474c4725001a`, 2026-12-12; the runtime was re-pinned to
tag `0.2.3`, `0cd82ff`, on 2026-12-19 and to `4caf5d0` on 2026-12-29 for the new Otari sign-in
address; the spec file is unchanged between the three).

## Decision

**We implement MVP Profile 0.2** (`docs/worldwide_agentic_web_mvp_spec.md` at commit
`fd872b9`). It is normatively identical to Profile 0.3, which the repository now publishes,
and the challenge accepts either.

## Evidence

### 1. History of the specification file

`git log --format='%H %ad %an %s' --date=iso -- docs/worldwide_agentic_web_mvp_spec.md`

| Commit                                     | Date (author time)     | Change                                     | Header                               |
| ------------------------------------------ | ---------------------- | ------------------------------------------ | ------------------------------------ |
| `a793734868a98ad0cf9d26ef3f3ee6596059e3dc` | 2026-11-09 15:09 -0800 | "Add wwaw mvp spec"                        | —                                    |
| `fd872b9221aeb8ff762b75a5badbf84b23c133cc` | 2026-11-10 07:50 -0800 | "Update worldwide_agentic_web_mvp_spec.md" | **MVP Profile 0.2, 6 November 2026** |
| `a0ceda34e4f2e653223e13e63282abc9b60eaf7c` | 2026-11-18 19:32 -0800 | "#41 Fix broken links and typos in spec"   | MVP Profile 0.3, 18 November 2026    |

No later commit touches the file (HEAD blob = `a0ceda3` blob).

### 2. The version on 11 November 2026

The challenge rules name the specification published at the start of the submission period. We
were told this is 11 November 2026 (see "Open items").

- Last repository commit on 11 November: `db5661602843f09050b4e20792053d5f69e9b4b6`,
  2026-11-11 23:27 -0800 ("Merge pull request #11 from cognizant-ai-labs/agent_link").
- Spec blob at `db56616`: `7a09be795cc3eee47f601f1a6bc7dc26d408f7a9`.
- Spec blob at `fd872b9`: `7a09be795cc3eee47f601f1a6bc7dc26d408f7a9` (identical).
- SHA-256 of that file's bytes: `5d12f6f7a6fe50cb34aebd4258af3e8ff6bd81f286e4ade232b8c9b3583f222a`.

The spec did not change between 2026-11-10 and 2026-11-18, so the answer is the same in every
time zone: **Profile 0.2**.

### 3. What changed in Profile 0.3

`git diff fd872b9 a0ceda3 -- docs/worldwide_agentic_web_mvp_spec.md`: 1 file, 5 insertions,
5 deletions:

1. Header: `MVP Profile 0.2 | 6 November 2026` → `MVP Profile 0.3 | 18 November 2026`.
2. The "Neuro SAN HOCON" link: an internal SharePoint URL → `https://github.com/cognizant-ai-lab/neuro-san/blob/main/docs/agent_hocon_reference.md`.
3. Typo: `MAYautomate` → `MAY automate`.
4. Typo: `**Result return: Result return:**` → `**Result return:**`.
5. The "router" link: an internal SharePoint URL → `docs/providers/providers.md`.

**None of these changes is normative.** No requirement, field, check or limit was added,
removed or reworded. So the later version does not change compliance.

### 4. The challenge's own statement

`README.md`, lines 442–443:

> #### Which spec version does the challenge use?
>
> MVP Profile 0.2 or 0.3. They are the same apart from fixed links and typos.

## Tooling is not the specification

The `agentify-website` skill, its browser runtime and its build scripts are **implementation
tooling**. They kept changing after 11 November:

- `skills/agentify-website/runtime/`: 25 files changed, +2918/−365 lines between `db56616` and
  `c664b0f` (for example `sly_data` direction rules on 2026-12-12).
- `skills/agentify-website/`: 78 commits after `db56616`.

We use the **current** runtime, because it carries fixes (Trusted Types, partner limits,
`sly_data` rules). We pin it to one commit:

| Item                             | Value                                                                                                                                           |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Source                           | `skills/agentify-website/runtime`                                                                                                               |
| Pinned commit                    | `4caf5d049adbaf48714f068f333d973e6ef3db79` (upstream main, 2026-12-28; before 2026-12-29: tag `0.2.3`, `0cd82ff`; before 2026-12-19: `c664b0f`) |
| Last commit touching the runtime | `f4d6edb2d7228458b9423c65198fa4414b5c3af4` (2026-12-16)                                                                                         |
| Upstream of the runtime          | nsdeploy commit `53a787c` (per `runtime/README.md`)                                                                                             |
| Integrity record                 | `runtime.lock.json` (39 files, tree SHA-256 `f342f759…942c`)                                                                                    |

**Rule for this project:** we follow Profile 0.2 requirements. A runtime feature that goes beyond
Profile 0.2 may be used only if it does not replace a Profile 0.2 requirement. Each use is
recorded in `docs/ARCHITECTURE.md`.

## Open items

- [x] The submission period started on 11 November 2026, 8:00 pm Pacific, and ends on 11 January
      2027, 8:00 am Pacific (the official rules, read by the owner on 28 December 2026).
- [ ] Re-check this file if the repository publishes a new spec profile before the deadline.
