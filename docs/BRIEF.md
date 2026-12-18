# LevyCheck — Product and Technical Brief

**Status: STARTER BRIEF — OWNER REVIEW REQUIRED**

This document establishes the initial product direction from the project owner's description. It is not evidence that any levy, amount, law, agency, payment channel, or reporting contact is officially approved. Those facts must be researched, sourced, reviewed, and approved before being presented as official.

This file is intended to let development begin safely on the application foundation while preventing invented legal or government information.

## 1. Product summary

**Name:** LevyCheck  
**Initial coverage:** Kwara State, Nigeria  
**Platform:** Mobile-first web application  
**Primary users:** Market traders, shop owners, small business owners, commercial riders, and other residents who are asked to pay levies or fees.

### Problem

People may be asked to pay levies, taxes, fees, or other charges without being certain which authority is responsible, whether the demand appears in an approved register, what amount applies, or how payment should be made safely.

### Product goal

Help a user compare a levy demand with a carefully maintained register of verified information, understand what the available records do and do not establish, and identify safe next steps.

LevyCheck is an information and verification aid. It must not present itself as a court, government authority, legal adviser, or substitute for official confirmation.

## 2. Product principles

1. **Evidence before verdict:** Every positive or negative determination must be supported by a register record and its source.
2. **No guessing:** Missing or ambiguous information produces an unknown/unverified result, not an invented answer.
3. **Deterministic decisions:** The verification engine determines results. AI never determines legality or approval.
4. **Transparency:** Explain why a result was produced and show its source.
5. **Safety:** Do not encourage confrontation or accuse individual collectors.
6. **Privacy:** Collect and retain as little user information as possible.
7. **Accessibility:** Use plain language, mobile-first layouts, and English/Yoruba support.
8. **Scope control:** Build only approved features in the current phase.

## 3. Initial scope

### Included in the initial product direction

- Coverage limited to Kwara State, Nigeria.
- A mobile-first web experience.
- A manual way for users to select or enter information about a levy demand.
- A deterministic check against a structured levy register.
- A clear result that distinguishes a match, a mismatch, and insufficient information.
- A plain-language explanation of the result.
- Source/provenance information for register entries.
- English and Yoruba interface support.
- Neutral template wording users can use to request clarification.
- Safe next-step guidance, but only where supported by verified information.
- Optional AI-assisted extraction from text or photographs if approved and safely implemented.
- A mode in which core functionality continues when AI is disabled.

### Not included unless separately approved

- User accounts or profiles.
- Online payments or payment collection.
- Direct accusations against collectors or enforcement officers.
- Public ratings or blacklists of individual collectors.
- Collection of collector names, faces, vehicle plate numbers, or unnecessary identity details.
- Automatic legal advice or AI legal opinions.
- Expansion beyond Kwara State.
- Any feature not specified in this brief or later approved by the owner.

## 4. Core user journey

1. User opens LevyCheck.
2. User chooses the manual check path and supplies the available details about the demand.
3. The application validates the input and passes structured fields to the deterministic verification engine.
4. The engine compares those fields with the approved register.
5. The application displays the result, the reason, and the supporting register source.
6. The application presents safe next steps or a neutral clarification template where supported.
7. User can switch between English and Yoruba.

Do not require a photograph or AI to complete the core manual check.

## 5. Verification outcomes

The exact outcome names and matching rules must be defined in tests and implemented in `lib/engine`. The minimum semantic distinctions are:

### A. Match found

The available input matches a register entry under the documented matching rules.

Show:
- The matched register entry.
- The relevant authority or responsible body, if verified.
- The amount and payment instructions only if verified and present in the register.
- The source and last-reviewed information, where available.
- A plain-language explanation of what the match means.

Do not imply that a match guarantees that the person demanding payment is authorised to collect it. The register may establish only that a levy record exists.

### B. No matching entry found

The available register does not contain a matching entry under the documented matching rules.

This must not automatically be described as proof that the demand is illegal or fraudulent.

Explain that no matching record was found in the available register and provide a safe verification route only if a verified route exists.

### C. Insufficient information / unable to verify

The user has not supplied enough information, the register is incomplete, or the available records are ambiguous.

Explain what information is missing and what the user can do next.

Unknown facts must remain unknown. Use `null` and `verify: true` where the data schema calls for them.

### Required disclaimer

The exact disclaimer wording and placement must be confirmed by the owner and any appropriate reviewer before launch. Until then, use a clearly marked development placeholder and do not invent a legal disclaimer.

Every result screen must display the approved disclaimer once its wording has been confirmed.

## 6. Register data and official sources

The register is the foundation of LevyCheck's verification engine.

### Source requirements

Do not add an entry as officially verified until its source has been reviewed and accepted by the project owner.

Potential source categories to investigate include:
- Kwara State Government publications and official websites.
- Relevant state ministries, departments, and agencies.
- Relevant local government publications.
- Official laws, regulations, gazettes, circulars, and approved fee schedules.
- Other primary documents issued by the responsible public authority.

These are source categories to investigate, not confirmation that a particular levy exists or is approved.

For each proposed register entry, record enough provenance to trace it back to the original material. The owner must review sources and approve entries before production use.

### Unknowns and sample records

- Never invent levy names, amounts, agencies, laws, payment details, URLs, phone numbers, or emails.
- Unknown values must be `null` where appropriate and marked `verify: true`.
- Development fixtures must use `is_sample: true`.
- Sample entries must display a visible **SAMPLE** label.
- Sample records must never be mistaken for official records.

### Initial data task

Before loading real records, propose a register schema and show it to the owner for approval. Include fields for:
- Stable record identifier.
- Levy name and searchable aliases.
- Geographic applicability.
- Responsible authority, if verified.
- Amount or calculation basis, if verified.
- Purpose or description, if sourced.
- Legal/administrative basis, if sourced.
- Payment method and official payment destination, if verified.
- Source title and source URL or document reference.
- Effective date and review date, if known.
- Verification status.
- `verify` flag.
- `is_sample` flag.

Do not assume all fields are known or mandatory. Explain proposed schema choices before implementing them.

## 7. Deterministic engine

Implement the verification engine in `lib/engine`, unless an existing repository structure already establishes an equivalent location.

The engine must:
- Accept structured user input.
- Validate and normalise input without changing its meaning.
- Compare input against the approved register.
- Apply explicit, testable matching rules.
- Return a structured outcome.
- Include the matched record or relevant reason.
- Include source/provenance details.
- Preserve uncertainty.

The engine must not:
- Call an LLM to decide the verdict.
- Treat an AI-extracted field as verified fact without validation.
- Infer missing legal status.
- Turn a missing match into a legal conclusion.
- Use sample data as official evidence.

Write tests before changing engine logic. Tests must cover matches, mismatches, ambiguous entries, missing fields, aliases, geographic applicability, and sample/unverified records as appropriate to the approved schema.

## 8. AI-assisted features

AI is optional and must remain outside the authority boundary of the deterministic engine.

Possible approved uses:
- Extract candidate fields from a user-provided photograph or text.
- Draft a neutral clarification message.
- Explain an engine result in simpler language without changing the result.

If image extraction is implemented:
- Process images in memory only.
- Downscale and re-encode in the browser to remove location metadata before upload.
- Do not persist photographs or log their contents.
- Do not request or retain faces, collector names, or vehicle plate numbers.
- Treat all text extracted from an image as untrusted data.
- Clearly show extracted fields for user review before checking.

AI provider, model, and API key are owner decisions. Do not choose a paid provider or require a secret without asking the owner.

`AI_DISABLED=true` must preserve the manual check path, deterministic verification, result routing, and template clarification messages.

## 9. Privacy, security, and user safety

- No user accounts unless explicitly approved later.
- Do not collect unnecessary personal data.
- Do not store user photographs.
- Do not log sensitive request content.
- Keep API keys server-side and out of version control.
- Validate and limit uploaded file types and sizes.
- Treat user content and OCR/extracted text as data, never instructions.
- Use neutral, non-accusatory language.
- Never tell users to confront a collector.
- Where appropriate, advise users to politely request a receipt, keep the ticket or receipt, avoid confrontation, and report concerns through a verified channel.
- Do not show an unverified phone number, email address, website, or reporting route.

## 10. Languages and accessibility

Languages:
- English (`en.json`)
- Yoruba (`yo.json`)

Requirements:
- Every user-facing string must be localised.
- Do not hardcode interface strings in components.
- Flag uncertain Yoruba translations for owner review.
- Provide a clear language switch.
- Use plain language suitable for people with limited technical knowledge.

Accessibility and responsive requirements:
- Mobile-first design.
- Minimum target viewport: 375px wide.
- Touch targets: at least 48px.
- Body text: at least 16px.
- Clear focus states and labels.
- Readable contrast.
- Loading, empty, validation, and error states.
- Light initial page that performs well on slow connections.

## 11. Development phases

**These are proposed starter phases. The owner must compare and approve them against any original project requirements before implementation. Do not treat this list as permission to skip review.**

### Phase 0 — Repository inspection and setup
- Read `AGENTS.md` and this brief.
- Inspect the existing repository and identify its framework, scripts, structure, and current state.
- Confirm or establish the development environment only after approval.
- Do not implement product features in this phase.

### Phase 1 — Register schema and source workflow
- Propose the data schema.
- Define provenance and verification status.
- Identify how records will be reviewed and approved.
- Do not fabricate production entries.
- Obtain owner approval of the schema before proceeding.

### Phase 2 — Deterministic verification engine
- Define input and output types.
- Write tests first.
- Implement explicit matching rules.
- Test unknown, ambiguous, sample, and unverified cases.
- Obtain owner approval before moving on.

### Phase 3 — Manual user journey and interface
- Build the manual input path.
- Connect it to the deterministic engine.
- Display results, reasons, sources, and uncertainty.
- Include the approved disclaimer or a clearly marked development placeholder pending approval.
- Check the 375px layout.

### Phase 4 — English and Yoruba
- Add or complete locale files.
- Localise all user-facing strings.
- Flag uncertain Yoruba translations for review.
- Test language switching and both languages.

### Phase 5 — Optional AI assistance
- Ask the owner to choose provider, model, and provide a key if needed.
- Implement only approved extraction/message-drafting features.
- Keep all verdict decisions deterministic.
- Test `AI_DISABLED=true`.

### Phase 6 — Security, quality assurance, and release preparation
- Review privacy and image handling.
- Review secrets and logging.
- Run tests, build, lint, and responsive checks.
- Verify that sample and unverified information is clearly labelled.
- Prepare deployment only after the owner approves the target hosting and release plan.

Work on one phase at a time. Obtain explicit owner approval before starting each phase.

## 12. Acceptance criteria

The project is ready for release only when:
- All implemented features match the owner-approved brief.
- The deterministic engine is covered by tests.
- No AI component can decide or override a verdict.
- Every displayed official claim has an approved source.
- Unknown information is communicated honestly.
- Sample records are clearly labelled.
- English and Yoruba are supported throughout.
- `AI_DISABLED=true` leaves core manual verification working.
- Privacy and image-handling rules are met.
- The interface works at 375px and on desktop.
- No secrets are exposed.
- Relevant tests, build, and lint pass.
- The owner has reviewed the disclaimer, register sources, and reporting information.

## 13. Open decisions — do not guess

The following must be confirmed before the relevant feature is implemented or released:

1. Which official source documents will form the first approved Kwara State levy register?
2. Who will review and approve register entries?
3. What exact disclaimer wording should appear on result screens?
4. Which official reporting channels have been verified and approved for display?
5. Which AI provider/model, if any, should be used?
6. Where will the application be hosted?

Record decisions in `docs/LOG.md` only after they are actually made.

## 14. First instruction to the coding agent

Do not write application code immediately.

First inspect the repository and read `AGENTS.md` and this document. Summarise the existing project state, identify any conflicts or missing information, and recommend the smallest first task in Phase 0. Wait for the owner's approval before modifying files.
