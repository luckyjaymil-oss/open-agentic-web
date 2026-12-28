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

// --- Edge cases (2026-12-28 polish) ---
const A=(rulesText,extra={})=>engine.analyze({country:"China",hasCard:false,rulesText,...extra},now);
// "except <country>" blocks; except others passes
assert.strictEqual(A("Open to all countries except China. Prize $5,000. Deadline March 1, 2027.").verdict.verdict,"NO-GO","except China blocks");
assert.strictEqual(A("Open to all countries except Cuba and Iran. Prize $5,000, 10 winners. Deadline March 1, 2027.").agents[0].status,"pass");
// Eligible list containing the country passes
assert.strictEqual(A("Eligible countries: China, Japan, India. Prize $5,000. Deadline March 1, 2027.").agents[0].status,"pass");
// "only residents of X" blocks others
assert.strictEqual(A("Only open to residents of the United States. Prize $5,000. Deadline March 1, 2027.").verdict.verdict,"NO-GO","only-US blocks China");
// Negated card phrasings are not friction
for(const t of ["Credit card not required.","Enter without a credit card.","No card needed to submit."])
  assert.strictEqual(A(`Open worldwide. Prize $5,000, 10 winners. Deadline March 1, 2027. ${t}`).agents[3].status,"pass",t);
// Definite card variants block when no card
assert.strictEqual(A("Open worldwide. Prize $5,000. Deadline March 1, 2027. A valid card is required.").verdict.verdict,"NO-GO");
assert.strictEqual(A("Open worldwide. Prize $5,000. Deadline March 1, 2027. Payment method is required.").verdict.verdict,"NO-GO");
// "may require a card" warns, does not block
assert.strictEqual(A("Open worldwide. Prize $5,000, 10 winners. Deadline March 1, 2027. Upgrading may require a credit card.").verdict.verdict,"CONDITIONAL");
// Deadline: start date must not beat the deadline date; abbreviated month + no-colon time
const dl=A("Hackathon starts December 1, 2026. Submission deadline Jan 11, 2027 at 11am EST. Open worldwide. Prize $5,000.");
assert(dl.agents[2].summary.includes("2027-01-12 00:00 Beijing"),"deadline-near date + 11am EST: "+dl.agents[2].summary);
// Day-first date and CET conversion
const dl2=A("Open worldwide. Prize $5,000. Deadline 11 January 2027 at 17:00 CET.");
assert(dl2.agents[2].summary.includes("2027-01-12 00:00 Beijing"),"CET conversion: "+dl2.agents[2].summary);
// Past deadline blocks
assert.strictEqual(A("Open worldwide. Prize $5,000. Deadline January 1, 2026.").verdict.verdict,"NO-GO","past deadline blocks");
// Prize tiers counted when no explicit winner count
assert.strictEqual(A("Open worldwide. First place $5,000, second place $3,000, third place $2,000. Deadline March 1, 2027.").agents[1].winners,3);
// Empty / vague text: unknowns, never a confident GO
const vague=A("A fun hackathon, details soon.");
assert.strictEqual(vague.verdict.verdict,"CONDITIONAL","unknowns => conditional");
assert(vague.agents.every(a=>a.status==="unknown"));
// NO-GO score is capped so a big prize cannot mask a block
assert(nebius.verdict.score<=39,"NO-GO score capped: "+nebius.verdict.score);
console.log("Edge cases OK");

// Network definition validity
const def=JSON.parse(fs.readFileSync(path.join(__dirname,"../opportunity_scout.network.json"),"utf8"));
const manifest=JSON.parse(fs.readFileSync(path.join(__dirname,"../agent-manifest.json"),"utf8"));
const names=new Set(def.tools.map(t=>t.name));
assert(names.has(manifest.networks[0].front_man));
for(const t of def.tools)for(const d of t.tools||[])assert(names.has(d),"missing "+d);
console.log("Network OK:",[...names].join(", "));
console.log("ALL TESTS PASS");
