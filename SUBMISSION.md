# Devpost submission draft (do not submit without owner review)

**Project name:** Opportunity Scout
**Tagline:** Screen a hackathon before the headline prize screens you.

## Inspiration
Entering global hackathons from China, I repeatedly found headline prizes
that hid disqualifying details: a $50,000 hackathon whose eligible-country
list excluded my country, and a $30,000 one that was eligible but required
phone verification and possibly a credit card behind a promo code. Checking
eligibility, prize slots, deadlines and payment friction by hand took hours
each time. Opportunity Scout turns that checklist into an agent network.

## What it does
Paste an opportunity URL and its official rules text. Four specialist agents
run in your browser — eligibility, prizes, deadline, and card/payment risk —
and a verdict agent returns GO, CONDITIONAL or NO-GO with evidence and a
score. It is grounded only in text you supply: it never invents rules.

## How we built it
A spec-shaped open agentic website: `agent-manifest.json`, a Neuro SAN-style
JSON network definition (`opportunity_scout.network.json`), and a browser
runtime that validates and executes the agent graph with registered read-only
site actions. The default inference path is a deterministic zero-key rule
engine, so hosting and visiting cost nothing; an optional BYOK panel lets
visitors summarize with their own OpenAI-compatible router (e.g. Mozilla
Otari), with the key sent only to that router.

## Challenges
Making verdicts honest: a missing country on an eligible list must outweigh
any prize; "may require a card" is a warning, not a block; deadlines need
timezone warnings. The two demo cases are real screenings from December 2026.

## Accomplishments / What's next
Working multi-agent screening with three real cases (NO-GO / CONDITIONAL /
GO), an edge-case test suite (exclusion phrasings, negated card wording,
deadline-vs-start-date, timezone conversion to Beijing time, NO-GO score
capping), and a PASS from the official conformance checker (2026-12-26;
published-file checks re-verified 2026-12-28). Next: register on the NANDA Index, publish an A2A
Agent Card, and let other agentic sites call the network for pre-flight checks.

## Built with
HTML, CSS, JavaScript, JSON, Neuro SAN agent-network format, open agentic
web MVP specification. Optional: Mozilla Otari (BYOK).

## Try it
https://luckyjaymil-oss.github.io/open-agentic-web/ — the Open Agentic Web
case loads automatically; Twilio and Nebius examples are one click away.
Source: https://github.com/luckyjaymil-oss/open-agentic-web
Project images: `assets/verdict-*.png` in the repo (rendered from real
engine output for the three cases).
