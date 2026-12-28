// Opportunity Scout rule engine. Zero-key, deterministic, grounded in input text only.
// Works in browser (window.OpportunityEngine) and Node (module.exports) for tests.
(function (root) {
  "use strict";
  const EXCLUDED_HINTS = ["brazil","quebec","russia","crimea","cuba","iran","north korea"];
  function norm(s){return String(s||"").toLowerCase();}
  function money(text){
    const out=[]; const re=/\$\s?([\d,]+(?:\.\d+)?)\s*(k|m|million|thousand)?/gi; let m;
    while((m=re.exec(text))){let v=parseFloat(m[1].replace(/,/g,"")); const u=(m[2]||"").toLowerCase();
      if(u==="k"||u==="thousand")v*=1000; if(u==="m"||u==="million")v*=1000000; out.push(v);}
    return out;
  }
  function eligibilityAgent(input){
    const text=norm(input.rulesText), country=norm(input.country||"China");
    const findings=[];
    // Explicit eligible-country list that does not contain user's country.
    const listMatch=text.match(/eligible countries?[:\s]+([^\n.]+)/i);
    if(listMatch && !norm(listMatch[1]).includes(country)){
      return {agent:"eligibility_agent",status:"block",score:0,
        summary:`${input.country||"China"} is not in the official eligible-country list.`,
        evidence:listMatch[0].slice(0,220)};
    }
    if(new RegExp(`(not open to|excluded|ineligible|residents of)[^.\\n]*\\b${country}\\b`).test(text) ||
       new RegExp(`\\b${country}\\b[^.\\n]*(not eligible|excluded|ineligible|cannot participate)`).test(text)){
      return {agent:"eligibility_agent",status:"block",score:0,
        summary:`Rules appear to exclude residents of ${input.country||"China"}.`,evidence:"Exclusion wording matched in supplied rules text."};
    }
    if(text.includes("not open to")||text.includes("excluded")){
      const named=EXCLUDED_HINTS.filter(c=>text.includes(c));
      findings.push(named.length?`Exclusions named: ${named.join(", ")}.`:"Exclusions exist; read them in full.");
      if(!named.includes(country)) findings.push(`${input.country||"China"} is not named among exclusions in supplied text.`);
      return {agent:"eligibility_agent",status:"pass",score:90,summary:findings.join(" "),evidence:"Supplied rules text."};
    }
    if(text.includes("open to")||text.includes("worldwide")||text.includes("global")){
      return {agent:"eligibility_agent",status:"pass",score:80,summary:"Described as open/worldwide; no exclusion of your country found in supplied text.",evidence:"Supplied rules text."};
    }
    return {agent:"eligibility_agent",status:"unknown",score:40,summary:"Eligibility not stated in supplied text — verify on official rules page before investing time.",evidence:"No eligibility wording found."};
  }
  function prizeAgent(input){
    const amounts=money(input.rulesText||"");
    const winnersMatch=String(input.rulesText||"").match(/(\d+)\s+(?:cash\s+)?(?:winners?|prizes?|places?|名额)/i);
    const winners=winnersMatch?parseInt(winnersMatch[1],10):null;
    if(!amounts.length) return {agent:"prize_agent",status:"unknown",score:40,winners,
      summary:"No prize amount found in supplied text.",evidence:"No $ amount matched."};
    const top=Math.max(...amounts), total=amounts.reduce((a,b)=>a+b,0);
    let score=top>=10000?85:top>=1000?65:45;
    if(winners!==null&&winners<=3)score-=20; else if(winners!==null&&winners>=10)score+=10;
    return {agent:"prize_agent",status:"pass",score:Math.max(5,Math.min(100,score)),topPrize:top,mentionedTotal:total,winners,
      summary:`Top amount mentioned $${top.toLocaleString("en-US")}`+(winners?`, ${winners} winner/prize slot(s) mentioned.`:", winner count not found."),
      evidence:"Amounts parsed from supplied text; totals may double-count tiers."};
  }
  function deadlineAgent(input,now){
    const text=String(input.rulesText||"");
    const m=text.match(/(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+20\d{2}(?:\s+at\s+[\d:]+\s*(?:am|pm)?\s*(?:PT|PST|PDT|ET|EST|EDT|UTC|GMT)?)?/i)
      || text.match(/20\d{2}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2})?/);
    if(!m) return {agent:"deadline_agent",status:"unknown",score:40,summary:"No deadline date found in supplied text.",evidence:"No date matched."};
    const tz=(m[0].match(/(PT|PST|PDT|ET|EST|EDT|UTC|GMT)\s*$/i)||[])[1];
    const timeM=m[0].match(/(\d{1,2}):(\d{2})\s*(am|pm)?/i);
    const parsed=new Date(m[0].replace(/\s(at\s+)?[\d:]+\s*(am|pm)?\s*(PT|PST|PDT|ET|EST|EDT|UTC|GMT)?$/i,""));
    let beijing=null;
    if(tz&&timeM&&!isNaN(parsed)){
      const off={PT:-8,PST:-8,PDT:-7,ET:-5,EST:-5,EDT:-4,UTC:0,GMT:0}[tz.toUpperCase()];
      let h=parseInt(timeM[1],10)%12; if(/pm/i.test(timeM[3]||""))h+=12;
      const utc=Date.UTC(parsed.getFullYear(),parsed.getMonth(),parsed.getDate(),h-off,parseInt(timeM[2],10));
      beijing=new Date(utc+8*3600000).toISOString().slice(0,16).replace("T"," ")+" Beijing";
    }
    const days=isNaN(parsed)?null:Math.ceil((parsed-(now||new Date()))/86400000);
    let score=days===null?40:days<0?0:days<3?30:days<14?65:85;
    return {agent:"deadline_agent",status:days!==null&&days<0?"block":"pass",score,deadlineText:m[0],daysLeft:days,
      summary:`Deadline mentioned: ${m[0]}`+(beijing?` (= ${beijing})`:"")+(days===null?" (timezone conversion needed).":days<0?" — already passed.":` — about ${days} day(s) left (confirm timezone).`),
      evidence:"Date parsed from supplied text; always confirm timezone on official page."};
  }
  function riskAgent(input){
    // Negated requirements ("no credit card required", "no entry fee") are good news, not friction.
    const text=norm(input.rulesText)
      .replace(/no (credit card|card|payment method|entry fee|payment|phone verification)[^.\n]*/g,"")
      .replace(/not required to (add|provide)[^.\n]*/g,""); const flags=[];
    const checks=[
      ["credit card",/credit card|card required|add a card|payment method required|绑卡/],
      ["payment / billing",/billing account|paid plan|purchase required|entry fee|付款|充值/],
      ["phone verification",/phone verification|verify your phone|sms code|手机验证/],
      ["identity / tax form",/w-8ben|w-9|identity verification|government id|实名/],
      ["crypto-only payout",/crypto only|usdc only|wallet required/],
      ["linkedin required",/linkedin (profile|account) required|must have linkedin/]
    ];
    for(const [label,re] of checks) if(re.test(text)) flags.push(label);
    const definiteCard=/credit card (is )?required|must (add|provide) a (credit )?card|payment method required/.test(text);
    if(input.hasCard===false && definiteCard)
      return {agent:"risk_agent",status:"block",score:10,flags,summary:`Blockers for your profile: ${flags.join(", ")}. You said no card available.`,evidence:"Risk keywords in supplied text."};
    if(flags.length) return {agent:"risk_agent",status:"warn",score:Math.max(20,70-flags.length*12),flags,
      summary:`Friction / risk flags: ${flags.join(", ")}. Stop at any card or payment step.`,evidence:"Risk keywords in supplied text."};
    return {agent:"risk_agent",status:"pass",score:90,flags,summary:"No card, payment, phone or identity friction found in supplied text.",evidence:"No risk keywords matched."};
  }
  function verdictAgent(parts){
    const blocked=parts.filter(p=>p.status==="block");
    const score=Math.round(parts.reduce((a,p)=>a+p.score,0)/parts.length);
    let verdict,action;
    if(blocked.length){verdict="NO-GO";action="Do not invest time. "+blocked.map(b=>b.summary).join(" ");}
    else if(parts.some(p=>p.status==="warn"||p.status==="unknown")||score<70){verdict="CONDITIONAL";action="Proceed only on the free path; verify unknowns on the official rules page and stop at card/payment.";}
    else {verdict="GO";action="Worth entering. Register, then build.";}
    return {agent:"verdict_agent",verdict,score,action};
  }
  function analyze(input,now){
    const parts=[eligibilityAgent(input),prizeAgent(input),deadlineAgent(input,now),riskAgent(input)];
    return {url:input.url||"",country:input.country||"China",agents:parts,verdict:verdictAgent(parts),
      disclaimer:"Grounded only in text you supplied. Confirm on the official rules page before acting."};
  }
  const api={analyze,eligibilityAgent,prizeAgent,deadlineAgent,riskAgent,verdictAgent};
  if(typeof module!=="undefined"&&module.exports)module.exports=api; else root.OpportunityEngine=api;
})(typeof window!=="undefined"?window:globalThis);
