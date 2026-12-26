// Browser runtime: loads agent-manifest.json + network definition, validates the
// graph, then runs the front agent's delegation to specialist agents (site actions).
// Zero-key by default; optional BYOK LLM summary calls only the visitor's router.
(function(){
"use strict";
async function loadNetwork(){
  const manifest=await (await fetch("agent-manifest.json")).json();
  const net=manifest.networks[0];
  const def=await (await fetch(net.hocon)).json();
  const names=new Set(def.tools.map(t=>t.name));
  if(!names.has(net.front_man)) throw new Error("front_man not in network");
  for(const t of def.tools) for(const d of (t.tools||[]))
    if(!d.startsWith("http")&&!names.has(d)) throw new Error("missing agent: "+d);
  return {manifest,net,def};
}
const ACTIONS={ // registered local site actions (grounded capabilities)
  eligibility_agent:i=>OpportunityEngine.eligibilityAgent(i),
  prize_agent:i=>OpportunityEngine.prizeAgent(i),
  deadline_agent:i=>OpportunityEngine.deadlineAgent(i),
  risk_agent:i=>OpportunityEngine.riskAgent(i),
  verdict_agent:parts=>OpportunityEngine.verdictAgent(parts)
};
async function run(input,onStep){
  const {def}=await loadNetwork();
  const front=def.tools.find(t=>t.name==="opportunity_scout");
  const parts=[];
  for(const name of front.tools){
    if(name==="verdict_agent") continue; // verdict runs last, on specialist parts
    onStep&&onStep(name,"running");
    await new Promise(r=>setTimeout(r,250));
    const out=ACTIONS[name](input); parts.push(out);
    onStep&&onStep(name,"done",out);
  }
  const verdict=ACTIONS.verdict_agent(parts);
  return {agents:parts,verdict};
}
async function llmSummary(result,cfg){
  if(!cfg||!cfg.endpoint||!cfg.model||!cfg.key) return null;
  const res=await fetch(cfg.endpoint.replace(/\/$/,"")+"/chat/completions",{
    method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+cfg.key},
    body:JSON.stringify({model:cfg.model,messages:[
      {role:"system",content:"Summarize this hackathon screening result in 3 sentences. Do not invent facts."},
      {role:"user",content:JSON.stringify(result)}]})});
  if(!res.ok) throw new Error("LLM router error "+res.status);
  const j=await res.json(); return j.choices?.[0]?.message?.content||null;
}
window.OpportunityRuntime={loadNetwork,run,llmSummary};
})();
