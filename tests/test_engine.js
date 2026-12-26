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

// Network definition validity
const def=JSON.parse(fs.readFileSync(path.join(__dirname,"../opportunity_scout.network.json"),"utf8"));
const manifest=JSON.parse(fs.readFileSync(path.join(__dirname,"../agent-manifest.json"),"utf8"));
const names=new Set(def.tools.map(t=>t.name));
assert(names.has(manifest.networks[0].front_man));
for(const t of def.tools)for(const d of t.tools||[])assert(names.has(d),"missing "+d);
console.log("Network OK:",[...names].join(", "));
console.log("ALL TESTS PASS");
