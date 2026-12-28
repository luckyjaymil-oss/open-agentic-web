# Opportunity Scout — an Open Agentic Website

Paste a hackathon or bounty link plus its official rules text. A multi-agent
network running **entirely in your browser** checks eligibility, prizes,
deadline and card/payment risk, then returns **GO / CONDITIONAL / NO-GO**.

Built for the [Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/)
(Cognizant, MIT NANDA, Mozilla Otari, AWS; deadline January 11, 2027 16:00 UTC
= January 12, 2027 00:00 Beijing).

## Why

Headline prizes mislead. In December 2026 the author screened real
opportunities and found a $50,000 hackathon whose eligible-country list
excluded his country, and a $30,000 one that was eligible but hid phone
verification and possible card requirements behind a promo code. Opportunity
Scout turns that manual checklist into agents anyone can run or call.

## How it conforms to the spec

Checked against the official Devpost page and the MVP specification
(`cognizant-ai-labs/agentic-web`, `docs/worldwide_agentic_web_mvp_spec.md`):

| Requirement | This site |
|---|---|
| Public `.json` agent network | `opportunity_scout.network.json` (Neuro SAN data model, JSON serialization: `metadata` + `tools[]` agents with `name`, `function.description`, `instructions`, `tools`) |
| Manifest | `agent-manifest.json` (`networks[].name/front_man/hocon`, LLM metadata, peer policy, site actions) |
| Browser runtime | `runtime/runtime.js` loads manifest + network, validates the graph (front agent, references), runs delegation in-page |
| User/agent interface | `index.html` form + per-agent result cards; network is also callable by other agentic sites via the manifest |
| Optional LLM config | BYOK panel (OpenAI-compatible router, e.g. Mozilla Otari); key goes only to the visitor's router |
| CORS on public files | `serve.js` sends `Access-Control-Allow-Origin: *` |
| MCP / A2A / NANDA | Optional in the spec, not required. Specialist agents are registered local site actions (read-only); NANDA Index registration and A2A Agent Card are future extensions |

**Zero-key by default:** the four specialist agents are a deterministic rule
engine (`runtime/engine.js`) grounded only in text the user supplies — no
invented rules, no server, no cost to the host or visitor. An LLM is an
optional summarizer, not the source of truth.

**Conformance:** the official checker (`conformance/check_site.mjs` in
`cognizant-ai-labs/agentic-web`) returned **PASS** on 2026-12-26 (25 checks;
the real-model-request item P2 needs a visitor router key and was verified by
code path, not with a live key). Re-run on 2026-12-28 after the polish below:
all published-file checks PASS again (page check not run that day — no Chrome
on the build machine). This is a spec-shaped prototype runtime, not the
reference nsDeploy runtime.

## Agents

- `opportunity_scout` (front) — delegates, never invents facts
- `eligibility_agent` — eligible-country lists and region exclusions vs. your country
- `prize_agent` — prize amounts and winner-slot counts (few slots = lower score)
- `deadline_agent` — deadline extraction, days left, timezone warning
- `risk_agent` — credit-card / payment / phone-verification / tax-form friction
- `verdict_agent` — any block ⇒ NO-GO; warnings/unknowns ⇒ CONDITIONAL; else GO

## Run it

```bash
node serve.js            # http://127.0.0.1:8080/
node tests/test_engine.js
```

Deploy the folder to any static HTTPS host (GitHub Pages, Cloudflare Pages…)
for the public submission URL.

## Examples (real cases, December 2026)

- **Twilio Voice AI Hackathon** → `CONDITIONAL 69/100`: China not excluded,
  but phone verification, W-8BEN and possible card requirements are flagged.
- **Nebius hackathon ($50,000 headline)** → `NO-GO`: China absent from the
  eligible-country list, rejected before any work was invested.
- **Open Agentic Web Challenge itself** → `GO 78/100`: China not excluded, no
  card required, deadline converted to Beijing time — but only 3 cash prizes.

## Edge cases handled (tested)

`tests/test_engine.js` covers, beyond the three real cases: "except <country>"
and "only residents of X" exclusions, eligible lists that include your
country, negated card wording ("credit card not required", "without a card"),
definite card requirements blocking a no-card profile while "may require a
card" only warns, deadline dates preferred over start dates, abbreviated
months and CET/EST/PT conversion to Beijing time, past deadlines blocking,
prize-tier counting, vague text returning CONDITIONAL (never a confident GO),
and NO-GO scores capped at 39 so a headline prize cannot mask a block.

Verdict-card images rendered from real engine output live in `assets/`
(`verdict-nebius.png`, `verdict-twilio.png`, `verdict-open-agentic-web.png`)
for the Devpost project page.

## Files

`index.html` UI · `agent-manifest.json` · `opportunity_scout.network.json` ·
`links.json` · `runtime/engine.js` rule engine · `runtime/runtime.js` browser
runtime · `examples/` real cases · `tests/` · `assets/` verdict cards · `serve.js` CORS static server ·
`VIDEO_SCRIPT.md` · `SUBMISSION.md`

MIT-style open source; no user data leaves the browser in rule mode.
