const assert=require("assert"),fs=require("fs"),path=require("path");
const engine=require("../runtime/engine.js");
const load=n=>JSON.parse(fs.readFileSync(path.join(__dirname,"../examples",n+".json"),"utf8"));
const now=new Date("2026-12-26T00:00:00Z");

const twilio=engine.analyze(load("twilio"),now);
console.log("Twilio:",twilio.verdict.verdict,twilio.verdict.score);
twilio.agents.forEach(a=>console.log(" ",a.agent,a.status,a.score,"-",a.summary));
assert.strictEqual(twilio.agents[0].status,"pass","China not excluded from Twilio");
assert.strictEqual(twilio.verdict.verdict,"CONDITIONAL","phone/card friction => conditional");

const nebius=engine.analyze(load("nebius"),now);
console.log("Nebius:",nebius.verdict.verdict,nebius.verdict.score);
nebius.agents.forEach(a=>console.log(" ",a.agent,a.status,a.score,"-",a.summary));
assert.strictEqual(nebius.agents[0].status,"block","China absent from eligible list");
assert.strictEqual(nebius.verdict.verdict,"NO-GO","ineligible despite $50k headline");


// Third real case: this challenge itself. "No credit card required" must not read as card friction.
const oaw=engine.analyze(load("open-agentic-web"),new Date("2026-12-28T00:00:00Z"));
console.log("OpenAgenticWeb:",oaw.verdict.verdict,oaw.verdict.score);
assert.strictEqual(oaw.agents[3].status,"pass","negated card requirement is not friction");
assert.strictEqual(oaw.verdict.verdict,"GO");
assert(oaw.agents[2].summary.includes("2027-01-12 00:00 Beijing"),"EST deadline converted to Beijing: "+oaw.agents[2].summary);
assert(twilio.agents[2].summary.includes("2027-01-26 09:00 Beijing"),"PT deadline converted to Beijing");
// Definite card requirement + no card = block
const carded=engine.analyze({country:"China",hasCard:false,rulesText:"Open worldwide. Prize $1,000, 10 winners. Deadline January 30, 2027. A credit card is required to enter."},now);
assert.strictEqual(carded.verdict.verdict,"NO-GO","definite card + no card blocks");

// Network definition validity
const def=JSON.parse(fs.readFileSync(path.join(__dirname,"../opportunity_scout.network.json"),"utf8"));
const manifest=JSON.parse(fs.readFileSync(path.join(__dirname,"../agent-manifest.json"),"utf8"));
const names=new Set(def.tools.map(t=>t.name));
assert(names.has(manifest.networks[0].front_man));
for(const t of def.tools)for(const d of t.tools||[])assert(names.has(d),"missing "+d);
console.log("Network OK:",[...names].join(", "));
console.log("ALL TESTS PASS");
