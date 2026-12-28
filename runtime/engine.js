// Opportunity Scout rule engine. Zero-key, deterministic, grounded in input text only.
// Works in browser (window.OpportunityEngine) and Node (module.exports) for tests.
(function (root) {
  "use strict";
  const EXCLUDED_HINTS = ["brazil","quebec","russia","crimea","cuba","iran","north korea","syria","belarus"];
  function norm(s){return String(s||"").toLowerCase();}
  function escRe(s){return String(s).replace(/[.*+?^${}()|[\]\\]/g,"\\$&");}
  // Country mention pattern: plain name, plus a few common variants.
  function countryRe(country){
    const c=norm(country||"China").trim();
    const variants=[escRe(c)];
    if(c==="china")variants.push("mainland china");
    if(c==="united states"||c==="usa"||c==="us")variants.push("united states","u\\.s\\.a?\\.?","usa");
    if(c==="united kingdom"||c==="uk")variants.push("united kingdom","u\\.k\\.?","great britain");
    return "(?:"+variants.join("|")+")";
  }
  function money(text){
    const out=[]; const re=/[$€£]\s?([\d,]+(?:\.\d+)?)\s*(k|m|million|thousand)?/gi; let m;
    while((m=re.exec(text))){let v=parseFloat(m[1].replace(/,/g,"")); const u=(m[2]||"").toLowerCase();
      if(u==="k"||u==="thousand")v*=1000; if(u==="m"||u==="million")v*=1000000; out.push(v);}
    return out;
  }
  function eligibilityAgent(input){
    const text=norm(input.rulesText), country=norm(input.country||"China").trim(), cre=countryRe(country);
    const label=input.country||"China";
    const findings=[];
    // Explicit eligible-country list: containing the country is a pass, missing it is a block.
    const listMatch=text.match(/eligible countries?[:\s]+([^\n.]+)/i);
    if(listMatch){
      if(new RegExp("\\b"+cre+"\\b").test(norm(listMatch[1])))
        return {agent:"eligibility_agent",status:"pass",score:95,
          summary:`${label} is named in the official eligible-country list.`,evidence:listMatch[0].slice(0,220)};
      return {agent:"eligibility_agent",status:"block",score:0,
        summary:`${label} is not in the official eligible-country list.`,
        evidence:listMatch[0].slice(0,220)};
    }
    // "only open to / only for residents of X" without the user's country.
    const onlyMatch=text.match(/only (?:open to|available to|for) (?:legal )?residents? of ([^.\n]+)/i)
      || text.match(/open only to (?:legal )?residents? of ([^.\n]+)/i);
    if(onlyMatch && !new RegExp("\\b"+cre+"\\b").test(norm(onlyMatch[1])))
      return {agent:"eligibility_agent",status:"block",score:0,
        summary:`Rules limit entry to residents of ${onlyMatch[1].trim().slice(0,80)} — ${label} is not included.`,
        evidence:onlyMatch[0].slice(0,220)};
    // Exclusion wording naming the user's country, incl. "except <country>".
    if(new RegExp(`(not open to|excluded|ineligible|residents of|except|excluding)[^.\\n]*\\b${cre}\\b`).test(text) ||
       new RegExp(`\\b${cre}\\b[^.\\n]*(not eligible|excluded|ineligible|cannot participate|may not participate)`).test(text)){
      return {agent:"eligibility_agent",status:"block",score:0,
        summary:`Rules appear to exclude residents of ${label}.`,evidence:"Exclusion wording matched in supplied rules text."};
    }
    if(text.includes("not open to")||text.includes("excluded")||/\bexcept\b/.test(text)){
      const named=EXCLUDED_HINTS.filter(c=>text.includes(c));
      findings.push(named.length?`Exclusions named: ${named.join(", ")}.`:"Exclusions exist; read them in full.");
      if(!named.includes(country)) findings.push(`${label} is not named among exclusions in supplied text.`);
      return {agent:"eligibility_agent",status:"pass",score:90,summary:findings.join(" "),evidence:"Supplied rules text."};
    }
    if(text.includes("open to")||text.includes("worldwide")||text.includes("global")){
      return {agent:"eligibility_agent",status:"pass",score:80,summary:"Described as open/worldwide; no exclusion of your country found in supplied text.",evidence:"Supplied rules text."};
    }
    return {agent:"eligibility_agent",status:"unknown",score:40,summary:"Eligibility not stated in supplied text — verify on official rules page before investing time.",evidence:"No eligibility wording found."};
  }
  function prizeAgent(input){
    const text=String(input.rulesText||"");
    const amounts=money(text);
    let winners=null;
    const wm=text.match(/(\d+)\s+(?:cash\s+)?(?:winners?|prizes?|places?|名额)/i)
      || text.match(/top\s+(\d+)\s+(?:winners?|entries|projects|teams)/i);
    if(wm)winners=parseInt(wm[1],10);
    else{ // "first place … second place … third place" tier list
      const tiers=["first","second","third","fourth","fifth"].filter(t=>new RegExp(t+"\\s+place","i").test(text));
      if(tiers.length>=2)winners=tiers.length;
    }
    if(!amounts.length) return {agent:"prize_agent",status:"unknown",score:40,winners,
      summary:"No prize amount found in supplied text.",evidence:"No currency amount matched."};
    const top=Math.max(...amounts), total=amounts.reduce((a,b)=>a+b,0);
    let score=top>=10000?85:top>=1000?65:45;
    if(winners!==null&&winners<=3)score-=20; else if(winners!==null&&winners>=10)score+=10;
    return {agent:"prize_agent",status:"pass",score:Math.max(5,Math.min(100,score)),topPrize:top,mentionedTotal:total,winners,
      summary:`Top amount mentioned $${top.toLocaleString("en-US")}`+(winners?`, ${winners} winner/prize slot(s) mentioned.`:", winner count not found."),
      evidence:"Amounts parsed from supplied text; totals may double-count tiers."};
  }
  const MONTHS={january:0,february:1,march:2,april:3,may:4,june:5,july:6,august:7,september:8,october:9,november:10,december:11,
    jan:0,feb:1,mar:2,apr:3,jun:5,jul:6,aug:7,sep:8,sept:8,oct:9,nov:10,dec:11};
  const TZ_OFF={PT:-8,PST:-8,PDT:-7,ET:-5,EST:-5,EDT:-4,CT:-6,CST:-6,CDT:-5,UTC:0,GMT:0,CET:1,CEST:2,JST:9,AEST:10};
  function deadlineAgent(input,now){
    const text=String(input.rulesText||"");
    // Collect every date candidate, then prefer one near deadline wording
    // (a start/announcement date earlier in the text must not win).
    const re=/(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)\.?\s+(\d{1,2}),?\s+(20\d{2})(?:\s+(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(PT|PST|PDT|ET|EST|EDT|CT|CST|CDT|UTC|GMT|CET|CEST|JST|AEST)?)?|(\d{1,2})\s+(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)\.?\s+(20\d{2})(?:\s+(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(PT|PST|PDT|ET|EST|EDT|CT|CST|CDT|UTC|GMT|CET|CEST|JST|AEST)?)?|(20\d{2})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?\s*(UTC|GMT)?/gi;
    const cands=[]; let m;
    while((m=re.exec(text))){
      let y,mo,d,h=null,mi=0,ampm=null,tz=null;
      if(m[1]){mo=MONTHS[m[1].toLowerCase()];d=+m[2];y=+m[3];h=m[4]?+m[4]:null;mi=m[5]?+m[5]:0;ampm=m[6];tz=m[7];}
      else if(m[9]){d=+m[8];mo=MONTHS[m[9].toLowerCase()];y=+m[10];h=m[11]?+m[11]:null;mi=m[12]?+m[12]:0;ampm=m[13];tz=m[14];}
      else{y=+m[15];mo=+m[16]-1;d=+m[17];h=m[18]?+m[18]:null;mi=m[19]?+m[19]:0;tz=m[20];}
      if(mo===undefined||isNaN(y)||isNaN(d))continue;
      const before=text.slice(Math.max(0,m.index-60),m.index).toLowerCase();
      const nearDeadline=/deadline|submit|submission|closes?|closing|ends?|due|截止/.test(before);
      cands.push({raw:m[0].trim(),y,mo,d,h,mi,ampm,tz:tz?tz.toUpperCase():null,nearDeadline});
    }
    if(!cands.length) return {agent:"deadline_agent",status:"unknown",score:40,summary:"No deadline date found in supplied text.",evidence:"No date matched."};
    const c=cands.find(x=>x.nearDeadline)||cands[0];
    const parsed=new Date(Date.UTC(c.y,c.mo,c.d));
    let beijing=null;
    if(c.tz&&c.h!==null&&c.tz in TZ_OFF){
      let h=c.h%12; if(/pm/i.test(c.ampm||""))h+=12; if(c.h===12&&!/pm/i.test(c.ampm||"")&&c.ampm)h=0;
      if(!c.ampm)h=c.h; // 24h clock as written
      const utc=Date.UTC(c.y,c.mo,c.d,h-TZ_OFF[c.tz],c.mi);
      beijing=new Date(utc+8*3600000).toISOString().slice(0,16).replace("T"," ")+" Beijing";
    }
    const days=Math.ceil((parsed-(now||new Date()))/86400000);
    let score=days<0?0:days<3?30:days<14?65:85;
    return {agent:"deadline_agent",status:days<0?"block":"pass",score,deadlineText:c.raw,daysLeft:days,
      summary:`Deadline mentioned: ${c.raw}`+(beijing?` (= ${beijing})`:"")+(days<0?" — already passed.":` — about ${days} day(s) left (confirm timezone).`),
      evidence:"Date parsed from supplied text; always confirm timezone on official page."};
  }
  function riskAgent(input){
    if(norm(input.rulesText).trim().length<40)
      return {agent:"risk_agent",status:"unknown",score:40,flags:[],summary:"Too little rules text supplied to judge card/payment friction.",evidence:"Supplied text under 40 characters."};
    // Negated requirements ("no credit card required", "without a card") are good news, not friction.
    const text=norm(input.rulesText)
      .replace(/no (credit card|card|payment method|entry fee|payment|phone verification)[^.\n]*/g,"")
      .replace(/(credit card|card|payment method|entry fee|payment|phone verification)[^.\n]{0,20}(not required|not needed|isn't required|is not required)/g,"")
      .replace(/without (a |an )?(credit card|card|payment)[^.\n]*/g,"")
      .replace(/not required to (add|provide)[^.\n]*/g,""); const flags=[];
    const checks=[
      ["credit card",/credit card|card required|add a card|card on file|payment method required|绑卡/],
      ["payment / billing",/billing account|paid plan|purchase required|entry fee|付款|充值/],
      ["phone verification",/phone verification|verify your phone|sms code|手机验证/],
      ["identity / tax form",/w-8ben|w-9|identity verification|government id|实名/],
      ["crypto-only payout",/crypto only|usdc only|wallet required/],
      ["linkedin required",/linkedin (profile|account) required|must have linkedin/]
    ];
    for(const [label,re] of checks) if(re.test(text)) flags.push(label);
    const definiteCard=/credit card (is )?required|must (add|provide) a (credit )?card|payment method (is )?required|card on file (is )?required|valid (credit )?card (is )?required/.test(text);
    if(input.hasCard===false && definiteCard)
      return {agent:"risk_agent",status:"block",score:10,flags,summary:`Blockers for your profile: ${flags.join(", ")}. You said no card available.`,evidence:"Risk keywords in supplied text."};
    if(flags.length) return {agent:"risk_agent",status:"warn",score:Math.max(20,70-flags.length*12),flags,
      summary:`Friction / risk flags: ${flags.join(", ")}. Stop at any card or payment step.`,evidence:"Risk keywords in supplied text."};
    return {agent:"risk_agent",status:"pass",score:90,flags,summary:"No card, payment, phone or identity friction found in supplied text.",evidence:"No risk keywords matched."};
  }
  function verdictAgent(parts){
    const blocked=parts.filter(p=>p.status==="block");
    let score=Math.round(parts.reduce((a,p)=>a+p.score,0)/parts.length);
    let verdict,action;
    if(blocked.length){verdict="NO-GO";score=Math.min(score,39);action="Do not invest time. "+blocked.map(b=>b.summary).join(" ");}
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
