const $ = (id) => document.getElementById(id);
const store = {
  get(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} },
};
function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const button = $("theme"); if (button) button.textContent = theme === "dark" ? "☼" : "◐";
  store.set("theme", theme);
}
function initTheme() {
  setTheme(store.get("theme", "light"));
  const button=$("theme"); if(button) button.addEventListener("click",()=>setTheme(document.documentElement.dataset.theme==="dark"?"light":"dark"));
}
function getReports(){return store.get("reports",[]);}
function renderDashboard(){
 const reports=getReports(); const total=$("total-reports"), latest=$("latest-activity"), list=$("dashboard-history");
 if(total)total.textContent=reports.length;
 if(latest)latest.textContent=reports.length?"Recent":"—";
 if(list){
  if(!reports.length){list.innerHTML='<div class="empty-state">Your generated reports will appear here. <a class="text-link" href="/studio.html">Create your first report →</a></div>';return;}
  list.replaceChildren(...reports.slice(0,4).map((r,i)=>{const row=document.createElement("div");row.className="recent-item";const icon=document.createElement("span");icon.className="recent-item-icon";icon.textContent="✳";const body=document.createElement("div");const b=document.createElement("b");b.textContent=r.topic||"Untitled report";const small=document.createElement("small");small.textContent="AI-generated report · Saved in this browser";body.append(b,small);const a=document.createElement("a");a.href="/history.html";a.textContent="View →";row.append(icon,body,a);return row;}));
 }
}
async function checkHealth(){
 const status=$("api-status"),detail=$("api-detail"),health=$("health-value"),badge=$("health-badge");
 if(!status&&!health)return;
 try{const r=await fetch("/api/health");if(!r.ok)throw new Error("API unavailable");const data=await r.json();if(status){status.textContent="Online";status.style.color="var(--mint)";detail.textContent="Backend responding · v"+(data.version||"");}if(health)health.textContent="Operational";if(badge){badge.textContent="Operational";badge.style.color="var(--mint)";}}
 catch{if(status){status.textContent="Offline";status.style.color="#d18b45";detail.textContent="Could not reach the backend";}if(health)health.textContent="Unavailable";if(badge)badge.textContent="Unavailable";}
}
function renderHistory(){
 const list=$("history-list"),count=$("history-count");if(!list)return;const reports=getReports();
 if(count)count.textContent=reports.length+" report"+(reports.length===1?"":"s");
 if(!reports.length){list.innerHTML='<div class="empty-state">No saved reports yet. <a class="text-link" href="/studio.html">Create your first report →</a></div>';return;}
 list.replaceChildren(...reports.map((item,index)=>{const card=document.createElement("article");card.className="history-card";const icon=document.createElement("span");icon.className="recent-item-icon";icon.textContent="✳";const body=document.createElement("div");const title=document.createElement("b");title.textContent=item.topic||"Untitled report";const meta=document.createElement("small");meta.textContent="Saved locally · "+(item.result?.article?item.result.article.trim().split(/\s+/).length+" article words":"Report");const link=document.createElement("a");link.href="/studio.html?report="+index;link.textContent="Open report →";body.append(title,meta,link);card.append(icon,body);return card;}));
}
let result=null,current="article";
const tabs=[...document.querySelectorAll(".tab")];
function safeInline(el,text){const parts=String(text).split(/(https?:\/\/[^\s)\]]+)/g);parts.forEach((part,i)=>{if(i%2){try{const u=new URL(part);if(!["http:","https:"].includes(u.protocol))throw 0;const a=document.createElement("a");a.href=u.href;a.textContent=part;a.target="_blank";a.rel="noopener noreferrer";el.append(a);}catch{el.append(document.createTextNode(part));}}else el.append(document.createTextNode(part.replace(/\*\*/g,"")));});}
function showSection(key){
 current=key;const output=$("output");if(!output||!result)return;output.replaceChildren();const content=result[key]||"No content was generated for this section.";let list=null;
 for(const line of content.split("\n").filter(x=>x.trim())){const heading=line.match(/^(#{1,3})\s+(.*)/),bullet=line.match(/^\s*(?:[-*]|\d+\.)\s+(.*)/);const el=document.createElement(heading?"h"+(heading[1].length+1):bullet?"li":"p");safeInline(el,heading?heading[2]:bullet?bullet[1]:line);if(bullet){if(!list){list=document.createElement("ul");output.append(list);}list.append(el);}else{list=null;output.append(el);}}
 tabs.forEach(t=>t.setAttribute("aria-pressed",String(t.dataset.key===key)));const words=$("words");if(words)words.textContent=content.trim().split(/\s+/).length+" words";
}
function openReport(report,topic){
 result=report;const empty=$("empty"),panel=$("report");if(empty)empty.hidden=true;if(panel)panel.hidden=false;const title=$("report-title"),note=$("quality-note");if(title)title.textContent=topic||"Generated report";if(note)note.textContent=report.verification_note||"Review source claims before publication.";showSection("article");
}
function progress(done,running){
 const steps=[...document.querySelectorAll("#steps li")];steps.forEach((li,i)=>{const isDone=i<done,isActive=running&&i===done;li.classList.toggle("done",isDone);li.classList.toggle("active",isActive);const state=li.querySelector(".step-status");if(state)state.textContent=isDone?"Complete":isActive?"In progress":"Queued";const no=li.querySelector(".step-no");if(no)no.textContent=isDone?"✓":String(i+1).padStart(2,"0");});
 const fill=$("fill");if(fill)fill.style.width=(done*20)+"%";const label=$("progress-label");if(label)label.textContent=done+" of 5 complete";
}
async function api(url,options){const response=await fetch(url,options);const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(typeof data.detail==="string"?data.detail:"Request failed. Please try again.");return data;}
async function initStudio(){
 const form=$("form");if(!form)return;
 const params=new URLSearchParams(location.search),savedIndex=params.get("report");if(savedIndex!==null){const saved=getReports()[Number(savedIndex)];if(saved?.result)openReport(saved.result,saved.topic);}
 tabs.forEach(t=>t.addEventListener("click",()=>showSection(t.dataset.key)));
 document.querySelectorAll("#chips button").forEach(button=>button.addEventListener("click",()=>{const topic=$("topic");if(topic){topic.value=button.textContent;topic.focus();}}));
 const copy=$("copy");if(copy)copy.addEventListener("click",async()=>{if(!result)return;try{await navigator.clipboard.writeText(result[current]||"");const m=$("message");if(m)m.textContent="Section copied to clipboard.";}catch{const m=$("message");if(m)m.textContent="Clipboard unavailable. Select and copy the text."; }});
 const download=$("download");if(download)download.addEventListener("click",()=>{if(!result)return;const sections=["# Content Crew Report","## Article",result.article,"## Strategy",result.outline,"## Research",result.research,"## SEO",result.seo,"## Verification",result.verification_note||""];const url=URL.createObjectURL(new Blob([sections.join("\n\n")],{type:"text/markdown;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="content-crew-report.md";a.click();URL.revokeObjectURL(url);});
 form.addEventListener("submit",async event=>{
  event.preventDefault();const topic=$("topic").value.trim(),audience=$("audience").value.trim()||"General audience";const go=$("go"),message=$("message"),timer=$("timer");if(go)go.disabled=true;if(message)message.textContent="Your five agents are collaborating. Keep this page open while the report is generated.";if(timer)timer.innerHTML="<i></i> Starting";progress(0,true);
  const start=Date.now();const clock=setInterval(()=>{if(timer)timer.innerHTML="<i></i> Working · "+Math.round((Date.now()-start)/1000)+"s";},1000);
  try{const {id}=await api("/api/generate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({topic,target_audience:audience})});let job;do{await new Promise(resolve=>setTimeout(resolve,2500));job=await api("/api/jobs/"+id);progress(job.step||0,job.status==="running"||job.status==="queued");}while(job.status==="running"||job.status==="queued");if(job.status==="failed")throw new Error(job.error||"Generation failed. Check the configured API keys and server logs.");if(!job.result)throw new Error("The job finished without a report. Please try again.");store.set("reports",[{topic,result:job.result},...getReports()].slice(0,20));openReport(job.result,topic);if(message)message.textContent="Report ready. Review the research sources and claims before publishing.";if(timer)timer.innerHTML="<i></i> Complete";$("workspace")?.scrollIntoView({behavior:"smooth"});}
  catch(error){progress(0,false);if(message)message.textContent=error.message;if(timer)timer.textContent="Stopped";}
  finally{clearInterval(clock);if(go)go.disabled=false;}
 });
}
initTheme();renderDashboard();renderHistory();checkHealth();initStudio();
