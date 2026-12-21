# OBM GENESIS V3.0 — Building the Unbuildable
## Powered by MindFusion Extreme Intelligence

V3.0 builds on the audited V2.0 standalone GENESIS app. It preserves the original
five GENESIS engines, KnowledgeFusion JSON import, existing same-origin local
archive key, and free local research mode. No deployment or API call was made
during development. The advanced path was tested with mock provider responses.

### Start using Local Intelligence
1. Extract this ZIP. To test immediately, serve the included `public/` folder
   with a local HTTP server (e.g. `python3 -m http.server 8000 --directory public`)
   and open http://localhost:8000. Alternatively, drag the **extracted public
   folder** into Netlify's manual deploy interface for a static preview.
2. In Genesis command, enter a research challenge, choose Local Intelligence,
   and initiate. No API key, account or provider call is required.
3. Optional: export an OBM INFINITY KnowledgeFusion plan JSON (schema
   `kf-plan-v1`) and import it. Browse its references and add personal observations.
4. Save proposals for evidence review. Use Revise to prefill another research
   cycle with the previous proposal, limitations and user-documented evidence.
   Imported archive records have their validation claims reset to speculative.
5. Keep a backup. Same-origin upgrades retain `genesis-v1` localStorage; a new host
   has separate local storage. User evidence is not automatically validated.

### Activate real Extreme Intelligence (owner configuration required)
The static/manual upload is **Local Intelligence only**. Extreme requires the
serverless function; deploy from a repository connected to Netlify or use the
Netlify CLI with the build configuration. The included netlify.toml runs
`node tools/prepare-static.cjs`, publishes web assets in public/, and deploys
netlify/functions/. No API key is included. Do not put secrets in source files,
browser code, the ZIP, or commit history.

Set these server-side Netlify environment variables in a test branch/site:

| Variable | Requirement |
|---|---|
| OPENAI_API_KEY | Private project API key with enabled API billing/access. ChatGPT subscription is separate from API access. |
| GENESIS_ACCESS_TOKEN | Owner-only random access code, at least 20 characters. |
| GENESIS_EXTREME_SIGNING_KEY | Different server-only random signing secret, at least 32 characters. Never enter it in the browser. |
| GENESIS_EXTREME_MODEL | Your project's available OpenAI Responses API model that supports JSON object output and max_output_tokens. |
| GENESIS_RESEARCH_MODEL | Optional; available Responses API model supporting web_search. Needed only for optional cited search. |
| GENESIS_MODEL | Optional; existing legacy Chat Completions model for Classic AI mode. |

Generate the access and signing secrets separately with a secure random generator;
for example, run `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`
twice in a private terminal. Use distinct values. Do not share the signing secret or key.

Check model access and usage limits in the provider project before enabling paid
calls. Current supported model choices and billing depend on the project.
Documentation consulted:
- https://developers.openai.com/api/docs/guides/tools-web-search
- https://developers.openai.com/api/reference/
- https://docs.netlify.com/build/functions/configuration/

In the GENESIS preview:
1. Open Settings and apply the **owner access code** (not the API key).
2. Genesis command → Extreme Intelligence. Choose whether to share a bounded
   research brief and whether to enable cited web search; both default off.
3. Confirm the per-run disclosure of data sharing and potential charges.
4. Initiate. Follow the progress display. No partial research is saved if
   a stage fails. Cancel stops subsequent requests; costs already incurred
   or in-flight may remain.
5. Review the competing concepts, every adversarial verdict, the selected
   proposal or stop/pivot decision, revision log, source links, falsifiable
   predictions, safe comparison plan, and original five GENESIS stages.

### Eight reasoning engines, three sequential model passes
1. **Exploration:** DeepFusion, Infinite Inquiry, Assumption Breaker and Reverse
   Intelligence generate at least six competing, distinctly titled concepts,
   assumption challenges, unanswered questions and test suggestions.
2. **Critique:** Collective Reasoning, Unknown Discovery and Reality Engine review
   every candidate ID, using a separate critical prompt, with a
   retain/revise/reject judgment, limitations, tradeoffs and safe alternatives.
3. **Reconstruction:** Recursive Intelligence consumes prior exploration and
   critique, chooses only non-rejected IDs, revises the concept or stops/pivots.
   It produces a revision log, measurable test plan, limitations, and five
   GENESIS stages. All output is initially speculative.
4. **Optional evidence pass, before exploration:** the Responses web_search tool
   can obtain public source citations. The UI only treats provider citation
   annotations as web references, with clickable links. No source is an
   independent scientific validation; users must inspect original sources.

The eight engines are structured reasoning roles implemented in three model
calls, not eight independent models/agents, self-training AI or proven
superintelligence. The model is asked for different mechanisms; title uniqueness
is enforced, but conceptual novelty, actual scientific accuracy and relevance
require review. No claim of hundreds of candidates, actual experimentation,
patent novelty or full-course ingestion. KnowledgeFusion plan metadata is the
input, not every course's full text or audio.

### Privacy, cost and security boundaries
- Local mode never calls the provider. Advanced mode sends the challenge,
  selected discipline and design constraint. Optional brief sharing adds
  bounded fields (up to 12 discipline and 12 resource titles/provider names,
  1,200 characters of notes, etc.). Resource URLs are not sent in the brief.
- Optional web search sends only challenge, discipline and constraint, not
  personal notes or the plan brief. Do not submit sensitive information in
  any challenge. Provider processing/retention is governed by its terms; the
  API requests opt out of stored Responses (`store:false`).
- API key and server signing key stay server-side. Owner access code and
  signed continuation remain in browser memory for the run; no auto retries.
  Continuations are signed, NOT encrypted, valid for 15 minutes and replayable
  by an authorized holder. Never publish the owner access code.
- A normal run makes 3 model requests, or 4 with optional cited search (up to
  2 web tool calls configured). Output token limits per request: 3,400 / 3,200 /
  4,200; optional search 2,300. Requests time out individually; not a dollar
  spending guarantee. Repeated authorized runs/replays may incur costs.
- **Owner testing only.** Before public paid access, add real user
  authentication, rate limiting, persistent replay protection, per-user
  quotas, spending enforcement, monitoring and operational review. Protect
  the provider project with its own billing/usage controls.
- Classic single-pass AI is retained in standalone only and uses original
  server endpoint. Integrated University build uses Local and Extreme.

### Test
`node --test tests/*.test.js` — includes original GENESIS tests, local UI
script checks in simulated DOM, new Extreme provider contract with fixtures,
permission/consent, web annotations, failure, cancellation, archive and iteration.
See TEST-RESULTS.txt and EVALUATION.md. No physical device or real browser,
live provider credentials, deployed function, or real search was tested.
