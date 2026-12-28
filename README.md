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
`cognizant-ai-labs/agentic-web`) was run against this site on 2026-12-26 and
returned **PASS** (25 checks; the real-model-request item P2 needs a visitor
router key and was verified by code path, not with a live key). This is a
spec-shaped prototype runtime, not the reference nsDeploy runtime.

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
- **Open Agentic Web Challenge itself** → `GO 75/100`: China not excluded, no
  card required, deadline converted to Beijing time — but only 3 cash prizes.

## Files

`index.html` UI · `agent-manifest.json` · `opportunity_scout.network.json` ·
`links.json` · `runtime/engine.js` rule engine · `runtime/runtime.js` browser
runtime · `examples/` real cases · `tests/` · `serve.js` CORS static server ·
`VIDEO_SCRIPT.md` · `SUBMISSION.md`

MIT-style open source; no user data leaves the browser in rule mode.
