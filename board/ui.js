"use strict";
const $ = id => document.getElementById(id);
const esc = value => String(value ?? "").replace(/[&<>"']/g, s => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[s]));
const fmt = n => Number(n).toLocaleString(undefined,{maximumFractionDigits:2});
const options = names => names.map(n => '<option>'+esc(n)+'</option>').join("");
const delta = r => r.manual - r.assisted;
const measured = r => r.basis === "Timed" && r.outcome === "Completed";
const signed = n => (n > 0 ? "+" : "") + fmt(n);
const day = () => { const t = new Date(); return new Date(t - t.getTimezoneOffset()*60000).toISOString().slice(0,10); };
let state, activeTimer, dirty = false, nav = 0;
const views = ["board","extended","tools","report"];
const timingUpdates = typeof BroadcastChannel === "function" ? new BroadcastChannel("codex-timings") : null;
const color = g => state.colors[state.groups.indexOf(g)] || "#777";
const dot = group => '<i aria-hidden="true" class="dot" style="background:'+color(group)+'"></i>';
const STATIC = window.CODEX_STATIC === true;
async function api(url, payload) {
  if (STATIC) {
    if (payload === undefined && url === "/api/state") return (await fetch("data.json", {cache: "no-store"})).json();
    throw Error("This is a read-only copy of the board. Timings are entered in the dashboard on the PC.");
  }
  const req = payload === undefined ? {} : {method:"POST", headers:{"Content-Type":"application/json","X-Dashboard-Token":state.token}, body:JSON.stringify(payload)};
  const resp = await fetch(url,req);
  const data = await resp.json();
  if (!resp.ok) throw Error(data.error || "The local dashboard could not complete this request.");
  return data;
}
function status(el, message, error=false) {
  el.textContent = message;
  el.className = "inline-status" + (error ? " error" : "");
}
function stopTimer() {
  if (activeTimer) { clearInterval(activeTimer.interval); activeTimer = null; }
}
function closePanel() {
  if(dirty && !confirm("Discard this unsaved comparison?")) return false;
  dirty = false; stopTimer(); nav++;
  if($("drawer").open) $("drawer").close();
  return true;
}
function panel(context, html, focus=true) {
  stopTimer(); dirty = false; nav++;
  $("context").textContent = context;
  $("detail").innerHTML = html;
  if(!$("drawer").open) $("drawer").showModal();
  $("drawer").scrollTop = 0;
  if (focus) $("dismiss").focus({preventScroll:true});
}
function page(name) {
  if(!closePanel()) return;
  views.forEach(k => $(k).hidden = k !== name);
  document.querySelectorAll("[data-page]").forEach(b => {if (b.dataset.page===name) b.setAttribute("aria-current","page"); else b.removeAttribute("aria-current");});
  if(name==="tools") toolsView();
  if(name==="report") reportView();
  if(name==="extended") extendedView();
  if(name==="board") drawActionMap();
  history.replaceState(null,"",name==="board" ? location.pathname : "#"+name);
  window.scrollTo(0,0);
}
const mapGroups = new Set();
let mapChartWidth = 0;

function resetMapFilters() {
  mapGroups.clear();
  $("mapQuery").value="";
  $("mapEvidence").value="all";
  $("mapEnvironment").value="";
  $("mapSource").value="";
  drawActionMap();
}
function mapMatches(action, tests, query, evidence, environment) {
  const records=tests.filter(t=>t.action===action.id && (!environment || t.environment===environment));
  const latest=records[0], sample=records.find(measured);
  if(environment && !latest && evidence!=="unreported")return null;
  if(evidence==="reported" && !latest || evidence==="unreported" && latest)return null;
  if(["measured","gain","loss","zero"].includes(evidence)) {
    if(!sample)return null;
    const net=delta(sample);
    if(evidence==="gain" && net<=0 || evidence==="loss" && net>=0 || evidence==="zero" && net!==0)return null;
  }
  if(query.length) {
    const haystack=[action.label,action.group,action.id,action.command,action.info,
      action.workspace==="Codex"?"Codex development "+action.kind+" "+(action.ribbon?codexSection(action):""):"",latest?.version,sample?.version,latest?.project,sample?.project]
      .join(" ").toLowerCase();
    if(!query.every(word=>haystack.includes(word)))return null;
  }
  return {action,latest,sample};
}
function cardStyle(group) { return "--family:"+color(group)+";--ink:#fff"; }
function chartPoints(items,width,height) {
  const margin={left:52,right:23,top:30,bottom:50}, left=margin.left, right=width-margin.right;
  const top=margin.top,bottom=height-margin.bottom;
  const values=items.map(i=>delta(i.sample));
  const low=Math.min(0,...values),high=Math.max(0,...values);
  const rawStep=(high-low || 1)/4, power=10**Math.floor(Math.log10(rawStep));
  const step=([1,2,5,10].find(n=>n>=rawStep/power)||10)*power;
  const min=Math.floor(low/step)*step, max=high===low?min+step*4:Math.ceil(high/step)*step;
  const y=n=>bottom-(n-min)/(max-min)*(bottom-top);
  const times=items.map(i=>Date.parse(i.sample.date+"T00:00:00Z"));
  const start=Math.min(...times),end=Math.max(...times);
  const x=t=>start===end?(left+right)/2:left+(t-start)/(end-start)*(right-left);
  const ticks=[];
  for(let n=0;n<=Math.round((max-min)/step);n++)ticks.push({value:min+n*step,y:y(min+n*step)});
  return {left,right,top,bottom,ticks,zero:y(0),start,end,x,points:items.map((item,i)=>({item,x:x(times[i]),y:y(values[i])}))};
}
function renderMapChart(items,fit=false) {
  const box=$("mapChart");
  const samples=items.filter(item=>item.sample);
  if(!samples.length) {
    box.innerHTML='<div class="axis-empty"><span class="zero-label">0</span><div><strong>No measured timings in view</strong><p>Reported savings appear above zero. Extra time appears below.</p></div></div><div class="axis-caption">Measurement date</div>';
    return;
  }
  const cardWidth=90,cardHeight=100;
  const cols=Math.max(2,Math.ceil(Math.sqrt(samples.length)));
  const viewport=Math.floor(box.clientWidth || 500)-16;
  const width=fit?Math.max(160,viewport):Math.max(280,viewport,cols*(cardWidth+8)+76);
  const height=fit?210:Math.max(215,Math.ceil(samples.length/cols)*(cardHeight+10)+82);
  const plot=chartPoints(samples,width,height);
  const marks=[],buttons=[],slots=[];
  const slotCols=Math.floor((width-72)/(cardWidth+8)),slotRows=Math.floor((height-80)/(cardHeight+10));
  for(let r=0;r<slotRows;r++)for(let c=0;c<slotCols;c++){
    slots.push({x:55+c*(width-72)/slotCols,y:14+r*(height-67)/slotRows});
  }
  const grid=plot.ticks.map(t=>'<line x1="'+plot.left+'" x2="'+plot.right+'" y1="'+t.y+'" y2="'+t.y+'" class="'+(Math.abs(t.value)<1e-10?"axis-zero":"axis-grid")+'"/>'+
    '<text x="'+(plot.left-9)+'" y="'+(t.y+4)+'" text-anchor="end">'+esc(fmt(t.value))+'</text>').join("");
  const clusters=new Map();
  for(const p of plot.points){
    const {action,sample}=p.item;
    if(fit){
      const key=p.x+","+p.y;
      if(!clusters.has(key))clusters.set(key,[]);
      clusters.get(key).push(p);
      continue;
    }
    const distance=s=>Math.hypot(s.x+cardWidth/2-p.x,s.y+cardHeight/2-p.y);
    slots.sort((a,b)=>distance(a)-distance(b));
    const slot=slots.shift();
    const cx=Math.max(slot.x,Math.min(p.x,slot.x+cardWidth)),cy=Math.max(slot.y,Math.min(p.y,slot.y+cardHeight));
    marks.push('<line x1="'+p.x+'" y1="'+p.y+'" x2="'+cx+'" y2="'+cy+'" stroke="'+color(action.group)+'"/><circle cx="'+p.x+'" cy="'+p.y+'" r="5" fill="'+color(action.group)+'" stroke="#101312"/>');
    const info=[action.label,sample.date,sample.environment,signed(delta(sample))+" min","Measured build "+(sample.version||"unrecorded"),"Latest tested build "+(p.item.latest.version||"unrecorded")].join(" · ");
    buttons.push('<button class="chart-card" data-id="'+esc(action.id)+'" title="'+esc(info)+'" aria-label="'+esc(info)+'" style="'+cardStyle(action.group)+';left:'+slot.x+'px;top:'+slot.y+'px;width:'+cardWidth+'px;height:'+cardHeight+'px"><strong>'+esc(action.label)+'</strong><small>'+esc(sample.environment)+'</small><span>'+esc(signed(delta(sample)))+' min</span></button>');
  }
  const pointSets=[...clusters.values()];
  pointSets.forEach((points,index)=>{
    const {x,y,item}=points[0],s=item.sample;
    const label=points.map(p=>p.item.action.label).join(", ")+" · "+s.date+" · "+signed(delta(s))+" min";
    buttons.push('<button class="trajectory-point" data-point="'+index+'" aria-label="'+esc(label)+'" title="'+esc(label)+'" style="left:'+x+'px;top:'+y+'px;--family:'+color(item.action.group)+'">'+(points.length>1?points.length:"")+'</button>');
  });
  const dates=plot.start===plot.end?[plot.start]:[plot.start,plot.end];
  const labels=dates.map((t,i)=>'<text x="'+plot.x(t)+'" y="'+(height-15)+'" text-anchor="'+(dates.length===1?"middle":i?"end":"start")+'">'+new Date(t).toISOString().slice(0,10)+'</text>').join("");
  box.innerHTML='<div class="chart-pan"><div class="chart-stage" style="width:'+width+'px;height:'+height+'px"><svg width="'+width+'" height="'+height+'" role="img" aria-label="Latest measured savings by date and net minutes">'+grid+
    '<path class="axis-stroke" d="M '+plot.left+' '+(plot.top-12)+' V '+plot.bottom+' H '+(plot.right+6)+'"/>'+marks.join("")+labels+
    '</svg>'+buttons.join("")+'</div></div><div class="axis-caption">Measurement date</div>';
  bindActions(box);
  box.querySelectorAll("[data-point]").forEach(b=>b.onclick=()=>{
    const pts=pointSets[Number(b.dataset.point)];
    if(pts.length===1)return actionPanel(pts[0].item.action.id);
    panel("Measured comparisons","<h2>"+esc(pts[0].item.sample.date)+" · "+esc(signed(delta(pts[0].item.sample)))+" min</h2><div class=\"action-grid\">"+pts.map(p=>actionCard(p.item.action)).join("")+"</div>");
    bindActions($("detail"));
  });
}
function newestIn(items,field) {
  const ids=new Set(items.map(item=>item[field]?.id).filter(Boolean));
  return state.tests.find(r=>ids.has(r.id));
}
async function openDeck(key) {
  try {
    const result=await api("/api/source",{key:"deck."+key});
    toast(result.message);
  } catch(err){toast(err.message);}
}

let axisPreference=null;
function fitAxis() {
  const map=$("roadmap"), grip=$("axisGrip"), rail=$("roadScroller");
  const style=getComputedStyle(map);
  const width=map.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);
  const count=Number(map.dataset.categories) || 1;
  const categories=map.classList.contains("categories");
  const stacked=width<650 || (categories && width<1080 && count*78>width*.84);
  const upper=Math.max(45,Math.min(88,100*(1-200/Math.max(1,width))));
  const ideal=categories?Math.max(56,100*count*100/width):60;
  const split=Math.round(Math.min(upper,Math.max(45,axisPreference ?? ideal)));
  map.classList.toggle("stacked",stacked);
  map.style.setProperty("--axis-position",split+"%");
  map.classList.toggle("compact-cards",categories && rail.clientWidth/count<76);
  map.classList.toggle("label-cards",categories && rail.clientWidth/count<57);
  grip.hidden=stacked;
  grip.setAttribute("aria-valuenow",String(split));
  grip.setAttribute("aria-valuemax",String(Math.round(upper)));
}
function bindAxis() {
  const grip=$("axisGrip"),map=$("roadmap");
  function move(event){
    const left=$("roadScroller").getBoundingClientRect().left;
    const right=$("mapChart").getBoundingClientRect().right;
    axisPreference=Math.max(45,Math.min(Number(grip.getAttribute("aria-valuemax")),100*(event.clientX-left)/(right-left)));
    fitAxis();
  }
  grip.onpointerdown=e=>{if(e.button===0)grip.setPointerCapture(e.pointerId);};
  grip.onpointermove=e=>{if(grip.hasPointerCapture(e.pointerId))move(e);};
  grip.onpointerup=e=>{if(grip.hasPointerCapture(e.pointerId))grip.releasePointerCapture(e.pointerId);drawActionMap();};
  grip.ondblclick=()=>{axisPreference=null;drawActionMap();};
  grip.onkeydown=e=>{
    if(!["ArrowLeft","ArrowRight","Home","End","Enter"].includes(e.key))return;
    e.preventDefault();
    const current=Number(grip.getAttribute("aria-valuenow")),max=Number(grip.getAttribute("aria-valuemax"));
    axisPreference=e.key==="Enter"?null:e.key==="Home"?45:e.key==="End"?max:Math.max(45,Math.min(max,current+(e.key==="ArrowLeft"?-2:2)));
    drawActionMap();
  };
  new ResizeObserver(([entry])=>{
    const width=Math.floor(entry.contentRect.width);
    if(width>0 && width!==mapChartWidth){mapChartWidth=width;drawActionMap();}
  }).observe(map);
}
const slideContext = {
  "Parameters": {baseline:"Dubai codes and classification",next:"COBie check",version:"V2.1.0 > V3.4.9",dates:"260724 > 261002",saving:"+20 min / 13 models, +2 min / 1 model",time:"+4 h each with AI"},
  "MIDP / TIDP": {baseline:"Delivery plan alignment",next:"Address issues at source",version:"V1.0.0 > V2.1.0",dates:"260720 > 261005",saving:"+5 min / 23 disciplines",time:"Days"},
  "Control": {baseline:"Control file alignment",next:"Central control",version:"V2.1.0",dates:"260724",saving:"-1 min / 5 models",time:"No benchmark"},
  "Deliverables": {baseline:"Model cleanup and exports",next:"Code signing",version:"V2.1.0 > V3.3.53",dates:"260724 > 260922",saving:"+5 / +35 min, 5 models",time:"About 8 h"},
  "Areas": {baseline:"GFA / BUA by hand",next:"GA plan factory",version:"V3.3.53",dates:"260922",saving:"",time:"No benchmark"},
  "Panelisation": {baseline:"Rhino panels to Revit by hand",next:"Room detail sheets",version:"V1.5.6 > V1.5.20",dates:"260925 > 261002",saving:"5 min for 200 panels",time:"8 hours"},
  "Landscape": {baseline:"Floor shaping by hand",next:"Protogeometry",version:"V2.1.0 > LS 1.0.0",dates:"260724 > 260901",saving:"1 min for 5,000 vertices",time:"2 hours"},
  "Standards & library": {baseline:"Room standards by hand",next:"Control file distribution",version:"V1.3.1 > V1.3.18",dates:"260928 > 261006",saving:"",time:"No benchmark"},
  "Revit MCP": {baseline:"Model questions answered by hand",time:"To measure"},
  "Project setup": {baseline:"Model setup and alignment by hand",time:"To measure"},
  "Planning": {baseline:"Planning boxes drawn by hand",time:"To measure"},
  "Geometry & CAD": {baseline:"SketchUp, Rhino and CAD rebuilt by hand",time:"To measure"},
  "Drawing production": {baseline:"Sheets and views set up by hand",time:"To measure"},
  "Model assurance": {baseline:"Model checks by hand",time:"To measure"},
  "RockSculpt": {baseline:"Rocks and cladding modelled by hand",time:"To measure"},
  "Viewers & inspection": {baseline:"Models opened in Revit to inspect",time:"To measure"},
  "Development utilities": {baseline:"Installs and updates by hand",time:"To measure"}
};
const suggestedTimes = {
  "Areas": {hand:"1 day", tool:"20 min"},
  "Control": {hand:"4 h", tool:"10 min"},
  "Standards & library": {hand:"2 h per room", tool:"5 min"},
  "Revit MCP": {hand:"30 min per question", tool:"1 min"},
  "Project setup": {hand:"4 h", tool:"15 min"},
  "Planning": {hand:"3 h", tool:"10 min"},
  "Geometry & CAD": {hand:"2 days", tool:"30 min"},
  "Drawing production": {hand:"1 day", tool:"20 min"},
  "Model assurance": {hand:"4 h", tool:"5 min"},
  "RockSculpt": {hand:"1 day", tool:"30 min"},
  "Viewers & inspection": {hand:"30 min", tool:"2 min"},
  "Development utilities": {hand:"1 h per PC", tool:"5 min"}
};
const versionParts = v => (String(v).match(/\d+/g) || []).map(Number);
function newerVersion(a, b) {
  const x=versionParts(a), y=versionParts(b);
  for(let i=0;i<Math.max(x.length,y.length);i++){ if((x[i]||0)!==(y[i]||0)) return (x[i]||0)>(y[i]||0); }
  return false;
}
function releaseRange(group, items) {
  const s=slideContext[group], h=state.releases?.[group], bim=state.bim || {};
  const span=(a,b)=>a && b && a!==b ? a+" > "+b : (a || b || "");
  const bimTools=items.some(i=>(i.action.workspace || "BIM")==="BIM");
  if(s?.version && (bimTools || !h)) {
    const [v1,v2=v1]=s.version.split(" > "), [d1,d2=d1]=s.dates.split(" > ");
    const up=bim.version && items.some(i=>"V"+i.action.version===bim.version) && /^V\d/.test(v2) && newerVersion(bim.version,v2);
    const codex=h ? " · Codex "+span(h.first_release,h.last_release)+" "+span(h.first,h.last) : "";
    return {version:span(v1,up?bim.version:v2), dates:span(d1,up?bim.date:d2), title:"Slide of 6 Oct 2026"+(up?", now "+bim.version+" in the distribution":"")+codex};
  }
  if(h) return {version:h.last_release ? span(h.first_release,h.last_release) : (state.release || "").split("-")[0], dates:span(h.first,h.last),
    title:"Codex releases that changed "+group+": "+h.commits+" commits, "+span(h.first,h.last)+". Revit runs "+(state.release || "")};
  return null;
}
function runsText(items) {
  const runs=items.map(i=>i.action.usage).filter(Boolean);
  const total=runs.reduce((n,u)=>n+u.runs,0);
  if(!total) return "";
  return runs.length===1 && runs[0].median_seconds!=null ? total+(total===1?" run · ":" runs · ")+fmt(runs[0].median_seconds)+" s each" : total+" logged runs";
}
function roadmapCard(items,category) {
  const a=items[0].action;
  const title=category?a.group:a.label;
  const latest=newestIn(items,"latest"), saving=newestIn(items,"sample");
  const body=category ? items.slice(0,3).map(i=>esc(i.action.label)).join("<br>") :
    esc(a.kind || (a.ribbon?"Ribbon command":"Workflow action"))+"<br>"+esc(a.group);
  const more=category && items.length>3?'<small>+'+(items.length-3)+' more</small>':"";
  const historical=category && slideContext[a.group];
  const foot=saving?[signed(delta(saving))+" min",saving.workload].filter(Boolean).join(" · "):(historical?.saving || (category && suggestedTimes[a.group] ? suggestedTimes[a.group].tool : "") || runsText(items) || "Benchmark to measure");
  const version=latest?.version;
  const versions=[...new Set(items.map(i=>i.action.version).filter(Boolean))];
  const source=versions.length===1?"Source "+versions[0]:versions.length>1?"Multiple source builds":a.workspace==="Codex"?"Development source":"Version unrecorded";
  const range=category && !latest ? releaseRange(a.group,items) : null;
  const stamp=latest?"Tested · "+(version || "Version unrecorded"):(range?.version || source);
  const detail=saving?("Measured "+(saving.label || a.label)+" · "+saving.date+" · "+(saving.version || "Version unrecorded")):"Timings are optional";
  const attr=category?'data-category="'+esc(title)+'"':'data-id="'+esc(a.id)+'"';
  const baseline=saving || latest;
  const manual=baseline ? fmt(baseline.manual)+" min · "+baseline.basis.toLowerCase() : "";
  const suggested=category && !baseline && suggestedTimes[a.group] && (!historical?.time || /^(No benchmark|To measure)/.test(historical.time)) ? suggestedTimes[a.group] : null;
  const timeSpent=baseline ? fmt(baseline.manual)+" min by hand"+(measured(baseline)?" · saves "+signed(delta(baseline))+" min":"") : suggested ? suggested.hand : (historical?.time || "");
  const gh=category?githubFor(a.group):{issues:[],branches:[]};
  const ghItems=[...gh.issues.map(i=>"#"+i.number+" "+i.title),...gh.branches.map(b=>b.name)];
  const ghPill=ghItems.length?'<button class="gh-pill" data-gh-family="'+esc(a.group)+'" title="'+esc("On GitHub: "+ghItems.join(" · "))+'"><span>'+esc(ghItems[0])+'</span>'+(ghItems.length>1?'<small>+'+(ghItems.length-1)+' more</small>':'')+'</button>':'';
  const deck=a.deck, filename=state.presentations?.[deck];
  const deckLabel="Open PowerPoint for "+title+" · "+filename;
  const marker=filename?'<button class="deck-marker" data-deck="'+esc(deck)+'" title="'+esc(deckLabel)+'" aria-label="'+esc(deckLabel)+'"><i></i></button>':'<i></i>';
  return '<div class="road-column" style="'+cardStyle(a.group)+'"><div class="road-release"><span title="'+esc(range?.title || stamp)+'">'+esc(stamp)+'</span><small>'+esc(latest?.date || range?.dates || "")+'</small>'+marker+'</div>'+
    '<button class="reference-card" '+attr+' title="'+esc(title+" · "+detail)+'"><strong>'+esc(title)+'</strong><span class="reference-body">'+body+more+'</span><span class="reference-foot">'+esc(foot)+'</span></button>'+
    '<div class="past-axis"></div><div class="manual-cell"><i class="up-arrow" aria-hidden="true" title="From the time by hand to the time now"></i><div class="manual-card '+(baseline||historical?"":"neutral")+'"><strong>'+esc(baseline?.workload || historical?.baseline || "No comparison recorded")+'</strong>'+(timeSpent?'<em'+(/^(No benchmark|To measure)/.test(timeSpent)?' class="dim"':'')+'>'+esc(timeSpent)+'</em>':'')+'</div></div>'+
    (historical?.next||ghPill?'<div class="radar-cell"><small>On the radar · '+(historical?.next&&ghPill?"slide + GitHub":historical?.next?"slide":"GitHub")+'</small>'+(historical?.next?'<span>'+esc(historical.next)+'</span>':'')+ghPill+'</div>':'')+'</div>';
}
function drawActionMap() {
  if(!state || $("board").hidden)return;
  const query=$("mapQuery").value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const evidence=$("mapEvidence").value,env=$("mapEnvironment").value,source=$("mapSource").value;
  const advancedCount=mapGroups.size+Number(evidence!=="all")+Number(Boolean(env));
  $("filterSummary").textContent="Filter by category or timing"+(advancedCount?" ("+advancedCount+" active)":"");
  const actions=state.actions.filter(a=>!source||(a.workspace || "BIM")===source);
  const matches=actions.map(a=>mapMatches(a,state.tests,query,evidence,env)).filter(Boolean);
  const families=state.groups.filter(g=>actions.some(a=>a.group===g));
  const visible=matches.filter(m=>!mapGroups.size || mapGroups.has(m.action.group));
  $("mapFamilies").innerHTML=families.map(g=>{
    const n=matches.filter(m=>m.action.group===g).length;
    return '<button class="family-chip" aria-pressed="'+mapGroups.has(g)+'" data-family="'+esc(g)+'">'+dot(g)+esc(g)+' <small>'+n+'</small></button>';
  }).join("");
  $("mapFamilies").querySelectorAll("[data-family]").forEach(b=>b.onclick=()=>{
    const g=b.dataset.family;
    if(mapGroups.has(g))mapGroups.delete(g);else mapGroups.add(g);
    drawActionMap();
    [...$("mapFamilies").children].find(el=>el.dataset.family===g)?.focus({preventScroll:true});
  });
  const category=$("mapCardType").value==="category";
  const groups=families.map(g=>visible.filter(i=>i.action.group===g)).filter(list=>list.length);
  const map=$("roadmap"),count=Math.max(1,groups.length);
  map.classList.toggle("categories",category);
  map.dataset.categories=String(count);
  map.style.setProperty("--category-count",String(count));
  const rail=$("roadScroller");
  rail.setAttribute("aria-label",category?"All category cards on the horizontal axis":"Scroll tool cards horizontally");
  rail.tabIndex=category?-1:0;
  fitAxis();
  const samples=visible.filter(i=>i.sample);
  $("mapCount").textContent=visible.length+" of "+state.actions.length+" tools and actions · "+samples.length+" measured";
  $("roadCards").innerHTML=(category?groups.map(list=>roadmapCard(list,true)):groups.flat().map(i=>roadmapCard([i],false))).join("") || '<p class="empty">No tools match these filters.</p>';
  bindActions($("roadCards"));
  $("roadCards").querySelectorAll("[data-deck]").forEach(b=>b.onclick=()=>openDeck(b.dataset.deck));
  $("roadCards").querySelectorAll("[data-gh-family]").forEach(b=>b.onclick=()=>githubPanel(b.dataset.ghFamily));
  $("roadCards").querySelectorAll("[data-category]").forEach(b=>b.onclick=()=>groupPanel(b.dataset.category,visible.filter(i=>i.action.group===b.dataset.category).map(i=>i.action)));
  const updatePager=()=>{ $("roadPrev").disabled=rail.scrollLeft<=1; $("roadNext").disabled=rail.scrollLeft+rail.clientWidth>=rail.scrollWidth-2; };
  rail.onscroll=updatePager;updatePager();
  const reference=!samples.length && !source && !query.length && !mapGroups.size && evidence==="all" && !env;
  $("trajectoryStatus").textContent=reference?"Releases by family, as released and committed":"Latest timed comparisons · minutes";
  if(reference) renderReleaseGraph(visible);
  else renderMapChart(visible,category);
}
function releasePoints(group, items) {
  const s=slideContext[group], h=state.releases?.[group], bim=state.bim || {}, pts=[];
  const date=d=>"20"+d.slice(0,2)+"-"+d.slice(2,4)+"-"+d.slice(4,6);
  const bimTools=items.some(i=>(i.action.workspace || "BIM")==="BIM");
  if(s?.version && (bimTools || !h?.points?.length)) {
    const v=s.version.split(" > "), d=s.dates.split(" > ");
    v.forEach((label,i)=>pts.push({date:date(d[i] || d[0]),label}));
    if(bim.version && items.some(i=>"V"+i.action.version===bim.version) && newerVersion(bim.version,v.at(-1))) pts.push({date:date(bim.date),label:bim.version});
  }
  if(h?.points?.length) pts.push(...h.points.map(p=>({date:p.date,label:p.label,codex:true})));
  return pts.sort((a,b)=>a.date.localeCompare(b.date));
}
function renderReleaseGraph(visible) {
  const box=$("mapChart"), groups=state.groups.filter(g=>visible.some(i=>i.action.group===g));
  const lines=groups.map(g=>({group:g,points:releasePoints(g,visible.filter(i=>i.action.group===g))})).filter(l=>l.points.length);
  if(!lines.length){box.innerHTML='<div class="axis-empty"><div><strong>No releases in view</strong></div></div>';return;}
  const width=Math.max(170,Math.floor(box.clientWidth || 500)-4), height=Math.max(260,Math.min(440,box.clientHeight || 320));
  const all=lines.flatMap(l=>l.points.map(p=>Date.parse(p.date))), t0=Math.min(...all), now=Math.max(Date.now(),...all);
  const left=14,top=22,bottom=height-26, today=width-70, right=width-10;
  const x=t=>now===t0?today:left+(t-t0)/(now-t0)*(today-left-14);
  const dots=[];
  lines.forEach((l,k)=>{
    const days=[];
    for(const p of l.points){const d=days.at(-1);if(d&&d.date===p.date){d.to=p.label;d.count++;}else days.push({date:p.date,from:p.label,to:p.label,count:1});}
    l.points=days.map(d=>({date:d.date,label:d.count>1?d.from+" to "+d.to:d.to,short:d.to}));
    const n=l.points.length, lift=((k*37)%11)/11;
    l.points.forEach((p,i)=>{
      const rise=n===1?.35:.12+.78*i/(n-1);
      dots.push({group:l.group,p,last:i===n-1,x:x(Date.parse(p.date)),y:bottom-(rise*.86+lift*.14)*(bottom-top)});
    });
  });
  dots.sort((a,b)=>a.x-b.x||a.y-b.y);
  const spots=[[0,0],[7,0],[-7,0],[4,-7],[-4,-7],[4,7],[-4,7],[11,-4],[-11,-4],[11,4],[-11,4],[0,-12],[0,12]];
  const placed=[];
  for(const d of dots){
    const bx=d.x,by=d.y;
    for(const [dx,dy] of spots){d.x=bx+dx;d.y=Math.max(top,Math.min(bottom-4,by+dy));if(!placed.some(o=>Math.hypot(o.x-d.x,o.y-d.y)<(o.last||d.last?11:7)))break;}
    placed.push(d);
  }
  const slices=8, trend=[];
  for(let s=0;s<slices;s++){const lo=left+s*(today-left)/slices,hi=lo+(today-left)/slices,in_=dots.filter(d=>d.x>=lo&&d.x<hi);if(in_.length)trend.push({x:(lo+hi)/2,y:in_.reduce((a,d)=>a+d.y,0)/in_.length});}
  for(let i=1;i<trend.length;i++)trend[i].y=Math.min(trend[i].y,trend[i-1].y+4);
  const curve=trend.length>1?'M '+trend.map(q=>q.x.toFixed(1)+' '+(q.y+18).toFixed(1)).join(' L ')+' L '+(right-4)+' '+(top+4):'';
  const taken=[];
  const free=(lx,ly)=>!taken.some(t=>Math.abs(t.x-lx)<34&&Math.abs(t.y-ly)<10);
  dots.sort((a,b)=>b.last-a.last);
  const marks=dots.map(d=>{
    const c=color(d.group), r=d.last?7:4;
    let text="";
    const lx=d.x+(d.last?-10:6), ly=d.y+(d.last?3:-6);
    if(free(lx,ly)){taken.push({x:lx,y:ly});text='<text x="'+lx.toFixed(1)+'" y="'+ly.toFixed(1)+'" class="'+(d.last?"release-label":"release-small")+'"'+(d.last?' text-anchor="end"':'')+'>'+esc(d.last?d.p.short:d.p.label)+'</text>';}
    return '<g><title>'+esc(d.group+" · "+d.p.label+" · "+d.p.date)+'</title><circle cx="'+d.x.toFixed(1)+'" cy="'+d.y.toFixed(1)+'" r="'+r+'" fill="'+c+'" stroke="#3a4043" stroke-width="'+(d.last?2.5:.7)+'"/>'+text+'</g>';
  });
  const label=t=>new Date(t).toISOString().slice(2,10).replace(/-/g,"");
  box.innerHTML='<svg class="release-graph" width="'+width+'" height="'+height+'" role="img" aria-label="Releases over time for each tool family">'+
    '<defs><marker id="trendHead" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="#d0d3d4"/></marker></defs>'+
    (curve?'<path d="'+curve+'" class="trend-line" marker-end="url(#trendHead)"/>':'')+
    '<line x1="'+today+'" x2="'+today+'" y1="'+(top-10)+'" y2="'+bottom+'" class="today-line"/>'+
    marks.reverse().join("")+
    '<text x="'+left+'" y="'+(height-8)+'">'+label(t0)+'</text><text x="'+today+'" y="'+(height-8)+'" text-anchor="middle" class="today-label">TODAY '+label(now)+'</text></svg>';
}
function initActionMap() {
  $("mapReset").onclick=resetMapFilters;
  $("mapQuery").oninput=$("mapEvidence").onchange=$("mapEnvironment").onchange=$("mapCardType").onchange=drawActionMap;
  $("mapSource").onchange=()=>{mapGroups.clear();drawActionMap();};
  for(const [id,step] of [["roadPrev",-1],["roadNext",1]]) $(id).onclick=()=>{
    const rail=$("roadScroller");rail.scrollBy({left:step*Math.max(120,rail.clientWidth*.8),behavior:"smooth"});
  };
  $("brandDeck").onclick=()=>openDeck("system");
  bindAxis();
  drawActionMap();
}
function timingPicker() {
  const groups = state.groups.map(g => {
    const list = state.actions.filter(a => a.group === g);
    return list.length ? '<optgroup label="'+esc(g)+'">'+list.map(a=>'<option value="'+esc(a.id)+'">'+esc(a.label)+'</option>').join("")+'</optgroup>' : "";
  }).join("");
  panel("Time report", '<h2>Enter timings</h2><p class="note">Choose the action you tested.</p><label>Tool action<select id="timingAction">'+groups+'</select></label><div class="row compact"><button class="primary" id="openTimingForm">Enter timings</button></div>');
  $("openTimingForm").onclick=()=>formPanel(state.actions.find(a=>a.id===$("timingAction").value));
}
function actionCard(a) {
  const entries = Object.entries(a.activity);
  const summary = entries.length ? entries.filter(([k])=>k!=="Succeeded").map(([k,v])=>fmt(v)+" "+k.toLowerCase()).join(" · ") : (a.kind || (a.ribbon ? "Revit ribbon command" : "Workflow comparison"));
  const latest=state.tests.find(r=>r.action===a.id);
  const timing=latest ? '<small>Latest timing · '+fmt(latest.manual)+' min manual / '+fmt(latest.assisted)+' min assisted</small>' : "";
  return '<button class="action-tile" data-id="'+esc(a.id)+'"><strong>'+esc(a.label)+'</strong><small>'+esc(summary)+'</small>'+timing+'</button>';
}
function bindActions(root) {root.querySelectorAll("[data-id]").forEach(b => b.onclick = () => actionPanel(b.dataset.id));}
function codexSection(action) {
  const parent=action.ribbon.split("%").at(-2);
  if(parent==="CodexBringIn") return "Bring in";
  if(parent==="CodexPlanningBoxes") return "Planning boxes";
  return "Codex";
}
function overviewRow(action, reports) {
  const latest=reports[0], saving=reports.find(measured);
  const context=r=>esc(r.date)+" · "+esc(r.environment);
  const sub=text=>'<small>'+text+'</small>';
  const build=latest ? esc(latest.version || "Version unrecorded")+sub(context(latest)) : "-";
  let result=latest ? "No measured saving" : "-";
  if(saving) {
    result='<strong>'+signed(delta(saving))+' min</strong>'+sub(context(saving));
    if(saving.id!==latest.id) result+=sub("Measured build · "+esc(saving.version || "Version unrecorded"));
    result+=sub(esc(saving.workload));
  }
  return '<tr><th scope="row"><button class="link" data-id="'+esc(action.id)+'">'+esc(action.label)+'</button>'+
    sub(esc(action.info))+'</th><td>'+build+'</td><td>'+result+'</td></tr>';
}
const tierNotes={
  Standards:"Define the company, regional and project rules that tools read, including approved types, drawing conventions, CAD layers and delivery stages.",
  Project:"Apply the selected standard to a model. Check alignment, review fixes, track the MIDP and publish sets, and report on project status.",
  Development:"Produce the design. Plan spaces, bring CAD and 3D geometry into Revit, develop areas and panels, and prepare drawings for review."
};
function toolTier(a){
  if(a.tier)return a.tier;
  if(a.id==="CodexStandard" || a.id.startsWith("dev.standard."))return "Standards";
  if(a.id==="CodexProject" || a.id.startsWith("dev.project.") || a.id.startsWith("dev.projectview.") || ["setup.html","new-model.html","check.html"].includes(a.page))return "Project";
  if(a.kind==="Command-line tool"){
    if(a.group==="Standards & library")return "Standards";
    if(["Project setup","Deliverables","Control"].includes(a.group))return "Project";
  }
  return "Development";
}
function extendedView() {
  const actions=state.actions.filter(a=>a.workspace==="Codex");
  const byAction=new Map();
  for(const r of state.tests) {
    if(!byAction.has(r.action)) byAction.set(r.action,[]);
    byAction.get(r.action).push(r);
  }
  const reported=actions.filter(a=>byAction.has(a.id));
  const visible=$("reportedOnly").checked ? reported : actions;
  $("overviewCount").textContent=actions.length+" tools and actions · "+reported.length+" reported";
  const body=Object.keys(tierNotes).map(name=>{
    const list=visible.filter(a=>toolTier(a)===name);
    if(!list.length)return "";
    const groups=[...new Set(list.map(a=>a.group))];
    return '<tbody id="tier-'+name+'"><tr><th colspan="3" class="tier-title">'+name+' · '+list.length+'<small>'+tierNotes[name]+'</small></th></tr>'+
      groups.map(g=>'<tr><th class="ribbon-section" colspan="3">'+esc(g)+'</th></tr>'+list.filter(a=>a.group===g).map(a=>overviewRow(a,byAction.get(a.id)||[])).join("")).join("")+'</tbody>';
  }).join("");
  $("overviewActions").innerHTML=body ? '<div class="tablewrap"><table class="overview-table"><thead><tr><th>Tool</th><th>Latest tested build</th><th>Latest measured saving</th></tr></thead>'+body+
    '</table></div><p class="note">Savings use the latest completed, timed comparison for each action. A dash means no timing has been reported.</p>' :
    '<p class="empty">'+(actions.length ? "No Codex actions have reported timings yet." : "No development tools were found. Check Sources for details.")+'</p>';
  bindActions($("overviewActions"));
  const links=$("tierLinks");
  if(links){
    links.innerHTML=Object.keys(tierNotes).filter(n=>visible.some(a=>toolTier(a)===n)).map(n=>'<button data-tier="'+n+'">'+n+' · '+visible.filter(a=>toolTier(a)===n).length+'</button>').join("");
    links.querySelectorAll("[data-tier]").forEach(b=>b.onclick=()=>$("tier-"+b.dataset.tier).scrollIntoView({block:"start"}));
  }
}
function groupPanel(group, actions=state.actions.filter(a=>a.group===group)) {
  const buttons = actions.filter(a=>!a.id.startsWith("usage."));
  const ops = actions.filter(a=>a.id.startsWith("usage."));
  const ghCount=githubCount(group);
  panel("Tool family",'<h2>'+dot(group)+' '+esc(group)+'</h2><p class="note">Choose a tool to see its source and recorded comparisons.</p>'+(ghCount?'<div class="row compact"><button id="ghGroup">On GitHub · '+ghCount+'</button></div>':'')+'<div class="action-grid">'+buttons.map(actionCard).join("")+'</div>'+(ops.length ? '<details><summary>Logged operations ('+ops.length+')</summary><div class="action-grid">'+ops.map(actionCard).join("")+'</div></details>':"")+(actions.length?"":'<div class="empty">No actions were found in the current source. Check Sources for details.</div>'));
  bindActions($("detail"));
  if(ghCount)$("ghGroup").onclick=()=>githubPanel(group);
}
function toolsView() {
  const family = $("family").value, q = $("search").value.trim().toLowerCase();
  const actions = state.actions.filter(a=>(family==="All families"||a.group===family) && [a.label,a.id,a.command,a.group].join(" ").toLowerCase().includes(q));
  $("actionCount").textContent = actions.length+" of "+state.actions.length+" tools and actions";
  $("actionList").innerHTML = state.groups.map(g=>{
    const list = actions.filter(a=>a.group===g);
    return list.length ? '<h2 class="section-label">'+dot(g)+esc(g)+'</h2><div class="action-grid">'+list.map(actionCard).join("")+'</div>' : "";
  }).join("") || '<div class="empty">No matching actions.</div>';
  bindActions($("actionList"));
}
function actionPanel(id) {
  const a = state.actions.find(x=>x.id===id);
  if(!a) return;
  const log = Object.entries(a.activity).map(([k,v])=>'<span>'+esc(k)+' · '+fmt(v)+'</span>').join("");
  const past = state.tests.filter(r=>r.action===id);
  panel(a.group+' / Tool action','<button class="link" id="backGroup">All '+esc(a.group)+' actions</button><h2>'+esc(a.label)+'</h2><p class="intro">'+esc(a.info)+'</p><h3>Source</h3><div class="spec"><strong>'+esc([a.workspace==='Codex'?'Codex development':'BIM add-in',a.kind || (a.ribbon?'Ribbon command':'Workflow action')].join(' · '))+'</strong><span>'+esc(a.source)+'</span>'+(a.version?'<span>Source version '+esc(a.version)+'</span>':'')+'</div><h3>Observed activity</h3>'+(log?'<div class="badges">'+log+'</div>':'<p class="note">No matched events in the loaded sources.</p>')+'<p class="note">Journals count ribbon invocations. The usage snapshot counts logged operations and artifacts. These counts can overlap.</p><div class="row"><button class="primary" id="newTest">Enter timings</button>'+(a.ribbon?'<button id="connect">Connect to Revit</button>':'')+(githubCount(a.group)?'<button id="ghFamily">'+esc(a.group)+' on GitHub · '+githubCount(a.group)+'</button>':'')+'</div><div id="launchBox" aria-live="polite"></div>'+(past.length?'<h3>Recorded comparisons</h3>'+ledger(past):''));
  $("backGroup").onclick=()=>groupPanel(a.group); $("newTest").onclick=()=>formPanel(a);
  if(a.ribbon) $("connect").onclick=()=>connect(a);
  if(githubCount(a.group)) $("ghFamily").onclick=()=>githubPanel(a.group);
  bindEdits($("detail"));
}
async function connect(a) {
  const box = $("launchBox"), seq=nav, b=$("connect"); b.disabled=true;
  status(box,"Checking the active Revit model…");
  try {
    const s=await api("/api/status");
    if(nav!==seq) return;
    if(!s.document) throw Error(s.message || "Open a model in Revit and reconnect.");
    box.className="spec compact";
    box.innerHTML='<strong>Active model · '+esc(s.document)+'</strong><span>Opens the registered '+esc(a.label)+' command in this model.</span><button id="postCommand">Open in Revit</button><span id="postResult" role="status"></span>';
    $("postCommand").onclick=async e=>{
      const target=e.currentTarget, msg=$("postResult"); target.disabled=true;
      try {const result=await api("/api/launch",{action:a.id,document:s.document}); status(msg,result.message);}
      catch(err){status(msg,err.message,true);}
      b.disabled=false;
    };
  } catch(err) {if(nav===seq){status(box,err.message,true);b.disabled=false;}}
}
function ledger(list) {
  return '<div class="tablewrap"><table><thead><tr><th>Date / project</th><th>Action</th><th>Tested build</th><th>Evidence</th><th class="number">Manual min</th><th class="number">Assisted min</th><th class="number">Net min</th><th></th></tr></thead><tbody>'+list.map(r=>'<tr><td>'+esc(r.date)+'<br><small>'+esc(r.project)+'</small></td><td>'+esc(r.label)+'<br><small>'+esc(r.workload)+'</small></td><td class="build-cell">'+esc(r.version || "Unknown")+'</td><td>'+esc(r.environment)+' · '+esc(r.basis)+'<br><small>'+esc(r.outcome)+'</small></td><td class="number">'+fmt(r.manual)+'</td><td class="number">'+fmt(r.assisted)+'</td><td class="number">'+(measured(r)?signed(delta(r)):"-")+'</td><td><button class="link" data-edit="'+esc(r.id)+'">Edit timings</button></td></tr>').join("")+'</tbody></table></div>';
}
function bindEdits(root) {
  root.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>{
    const r=state.tests.find(x=>x.id===b.dataset.edit);
    formPanel(state.actions.find(a=>a.id===r.action) || {id:r.action,label:r.label,group:r.category,version:r.version},r);
  });
}
function reportView() {
  const env=$("envFilter").value, family=$("reportFamily").value, q=$("projectFilter").value.trim().toLowerCase();
  const build=$("buildFilter").value;
  const builds=[...new Set(state.tests.map(r=>r.version || "Unknown"))].sort();
  $("buildFilter").innerHTML='<option value="">All builds</option>'+options(builds);
  $("buildFilter").value=builds.includes(build)?build:"";
  const list=state.tests.filter(r=>(!$("buildFilter").value||(r.version||"Unknown")===$("buildFilter").value)&&(env==="All"||r.environment===env)&&(family==="All families"||(state.actions.find(a=>a.id===r.action)?.group || r.category)===family)&&r.project.toLowerCase().includes(q));
  const valid=list.filter(measured), net=valid.reduce((s,r)=>s+delta(r),0), manual=valid.reduce((s,r)=>s+r.manual,0);
  const metric=(label,value)=>'<div><span class="subtle">'+label+'</span><strong class="metric">'+value+'</strong></div>';
  $("metrics").innerHTML=metric("Measured net time",valid.length?signed(net)+" min":"-")+metric("Change from manual time",manual?signed(100*net/manual)+"%":"-")+metric("Timed, completed comparisons",fmt(valid.length));
  const totals=new Map();
  for(const r of valid){const t=totals.get(r.action)||{name:r.label,group:state.actions.find(a=>a.id===r.action)?.group || r.category,net:0,count:0};t.net+=delta(r);t.count++;totals.set(r.action,t);}
  const ordered=[...totals.values()].sort((a,b)=>b.net-a.net);
  const max=Math.max(1,...ordered.map(t=>Math.abs(t.net)));
  const breakdown=ordered.map(t=>'<div class="bar-row"><span>'+esc(t.name)+' <small>('+t.count+')</small></span><div class="bar"><span style="width:'+Math.abs(t.net)/max*100+'%;background:'+color(t.group)+'"></span></div><strong class="number">'+signed(t.net)+' min</strong></div>').join("");
  $("reportBody").innerHTML='<p class="note">Net minutes = manual time minus assisted time for the same workload, including setup, review and rework. Negative values mean the assisted workflow took longer. Only timed, completed comparisons contribute.</p>'+(valid.length?'<h2 class="history">Net time by action</h2>'+breakdown:'<div class="empty"><strong>No measured savings for this selection yet.</strong><br>Record a completed comparison with a timed manual baseline to establish the first result.</div>')+'<div class="between history"><h2>Comparison log</h2><button id="recordFromReport">Choose a tool</button></div>'+(list.length?ledger(list):'<p class="note">No comparisons match these filters.</p>');
  $("recordFromReport").onclick=()=>{ $("family").value=family; $("search").value=""; page("tools");};bindEdits($("reportBody"));
}
function formPanel(a,prev) {
  const r=prev||{id:crypto.randomUUID(),revision:0,action:a.id,date:day(),environment:"Test",outcome:"Completed",basis:"Timed",project:"",workload:"",version:"",manual:"",assisted:"",notes:""};
  const f=(name,label,type="text",attrs="")=>'<label>'+label+'<input name="'+name+'" type="'+type+'" value="'+esc(r[name])+'" '+attrs+'></label>';
  const select=(name,label,choices)=>'<label>'+label+'<select name="'+name+'">'+choices.map(k=>'<option'+(r[name]===k?" selected":"")+'>'+esc(k)+'</option>').join("")+'</select></label>';
  panel(a.group+' / '+a.label,'<h2>'+(prev?"Edit timings":"Enter timings")+'</h2><p class="note">Type the minutes for the same workload, or use a timer. Include setup, review and rework.</p><form id="testForm"><div class="form-grid">'+f("date","Measurement date","date",'max="'+day()+'" required')+select("environment","Environment",["Test","Production"])+f("project","Project or test reference","text",'required maxlength="3000"')+f("version","Tested build","text",'placeholder="Enter build or leave unknown" maxlength="3000"')+'<div class="full"><p id="buildStatus" class="note" role="status"></p><button type="button" id="detectBuild">Read current build</button></div>'+'<label class="full">Matched workload<input required maxlength="3000" name="workload" value="'+esc(r.workload)+'" placeholder="e.g. Review the same 24 sheets in one model"></label>'+select("basis","Manual baseline",["Timed","Estimated"])+select("outcome","Assisted outcome",["Completed","Partial","Failed"])+f("manual","Manual time (min)","number",'required step="any" min="0"')+f("assisted","Assisted time (min)","number",'required step="any" min="0"')+'<div class="full row"><button type="button" data-clock="manual">Time manual work</button><button type="button" data-clock="assisted">Time assisted work</button><span id="clockRead" class="meta" aria-live="off"></span></div><label class="full">Evidence or notes<textarea name="notes" maxlength="3000" placeholder="Timing method, model scope, review or rework">'+esc(r.notes)+'</textarea></label></div><p id="formStatus" role="status"></p><div class="row"><button class="primary" type="submit">Save comparison</button><button type="button" id="cancel">Cancel</button></div></form>');
  const form=$("testForm");
  let buildKey=r.build_key || "", request=0;
  const version=form.elements.version, date=form.elements.date, detect=$("detectBuild"), info=$("buildStatus");
  function buildHint() {
    form.querySelector("[type=submit]").disabled=false;
    detect.hidden=!(a.command || a.page);
    detect.disabled=date.value!==day();
    info.textContent=buildKey ? "Saved build evidence. Editing the version replaces it with your entry." :
      (date.value!==day() ? "For an earlier test, enter the version you used on that date." :
      (version.value ? "Entered or previously recorded build." : "You can enter the version from the tool or its run log."));
  }
  async function readBuild() {
    const seq=++request;
    form.querySelector("[type=submit]").disabled=true;
    detect.disabled=true; info.textContent="Reading the command assembly loaded in Revit…";
    try {
      const snap=await api("/api/build",{action:a.id});
      if(seq!==request || !form.isConnected || date.value!==day())return;
      version.value=snap.version; buildKey=snap.key;
      if(prev) dirty=true;
      info.textContent="Loaded DLL "+snap.evidence.module.version+" · "+snap.evidence.module.name+
        (snap.evidence.page ? ". Deployed "+snap.evidence.page.entry+" and "+(snap.evidence.page.file_count-1)+" linked files checked on disk." : ".")+
        " Checked "+new Date(snap.evidence.captured).toLocaleTimeString()+".";
    } catch(err) {
      if(seq===request && form.isConnected) info.textContent=err.message+" You can enter the tested build manually.";
    } finally {
      if(seq===request && form.isConnected) {
        detect.disabled=date.value!==day();
        form.querySelector("[type=submit]").disabled=false;
      }
    }
  }
  detect.onclick=readBuild;
  buildHint();
  if(!prev && (a.command || a.page)) readBuild();
  form.oninput=e=>{
    dirty=true;
    if(e.target===version){request++; buildKey="";buildHint();}
    if(e.target===date){request++; if(buildKey)version.value="";buildKey="";buildHint();}
  };
  form.querySelectorAll("[data-clock]").forEach(b=>b.onclick=()=>{
    const name=b.dataset.clock;
    if(activeTimer) {
      if(activeTimer.name!==name)return;
      const minutes=(performance.now()-activeTimer.start)/60000;
      form.elements[name].value=Number(minutes.toFixed(4));stopTimer();
      $("clockRead").textContent="Recorded "+fmt(minutes)+" min";
      b.textContent="Time "+name+" work"; form.querySelectorAll("[data-clock]").forEach(x=>x.disabled=false);
    } else {
      if(form.elements[name].value && !confirm("Replace the existing duration when the timer stops?"))return;
      const start=performance.now();const tick=()=>{const sec=Math.floor((performance.now()-start)/1000);$("clockRead").textContent=Math.floor(sec/60)+"m "+sec%60+"s";};
      activeTimer={start,name,interval:setInterval(tick,250)};tick();b.textContent="Stop "+name+" timer";
      form.querySelectorAll("[data-clock]").forEach(x=>x.disabled=x!==b);
    }
    dirty=true;
  });
  $("cancel").onclick=closePanel;
  form.onsubmit=async e=>{
    e.preventDefault();if(activeTimer){status($("formStatus"),"Stop the timer to record its duration.",true);return;}
    const b=form.querySelector("[type=submit]");b.disabled=true;
    try {
      const saved=await api("/api/tests",{...Object.fromEntries(new FormData(form)),action:a.id,id:r.id,revision:r.revision,build_key:buildKey});
      state.tests=[saved,...state.tests.filter(x=>x.id!==saved.id)].sort((x,y)=>y.date.localeCompare(x.date));
      dirty=false;$("envFilter").value=saved.environment;$("reportFamily").value="All families";$("projectFilter").value="";$("buildFilter").value="";
      timingUpdates?.postMessage("saved");
      const returnTo=!$("board").hidden ? "board" : !$("extended").hidden ? "extended" : "report";
      page(returnTo);toast("Comparison saved");
    } catch(err){status($("formStatus"),err.message,true);b.disabled=false;}
  };
}
let github=null;
function githubFor(group){
  const ok=github && !github.error;
  return {issues:ok?github.issues.filter(i=>i.family===group):[],branches:ok?github.branches.filter(b=>b.family===group):[]};
}
function githubCount(group){const g=githubFor(group);return g.issues.length+g.branches.length;}
async function ghOpen(url){
  try{const r=await api("/api/github/open",{url});toast(r.message);}catch(err){toast(err.message);}
}
async function loadGithub(refresh=false){
  try{github=refresh?await api("/api/github",{refresh:true}):await api("/api/github");}
  catch(err){github={issues:[],branches:[],error:err.message==="Page unavailable."?"Close the dashboard window and run Open Dashboard.cmd again to connect GitHub.":err.message};}
  if(state && !$("board").hidden)drawActionMap();
  const open=$("detail").querySelector("[data-github-panel]");
  if($("drawer").open && open)githubPanel(open.dataset.githubPanel);
}
function githubPanel(group=""){
  const wrap=html=>'<div data-github-panel="'+esc(group)+'">'+html+'</div>';
  if(!github){panel("GitHub",wrap('<h2>Codex on GitHub</h2><p class="note">Reading the repository…</p>'));return;}
  const items=group?githubFor(group):github;
  const family=f=>f?'<span class="gh-family">'+dot(f)+esc(f)+'</span>':'<span class="gh-family">No family matched</span>';
  const row=(title,meta,url)=>'<div class="gh-row"><div><strong>'+title+'</strong><small>'+meta.filter(Boolean).join(" · ")+'</small></div>'+(url?'<button data-gh-url="'+esc(url)+'">Open</button>':'')+'</div>';
  const issues=items.issues.map(i=>row(esc("#"+i.number+" "+i.title),[esc("Updated "+i.updated),esc(i.labels.join(", ")),group?"":family(i.family)],i.url)).join("");
  const branches=items.branches.map(b=>row(esc(b.name)+(b.main?'<em>released</em>':''),[esc(b.date),esc(b.headline),group||b.main?"":family(b.family)],b.url)).join("");
  const read=github.read?" · read "+new Date(github.read).toLocaleString():"";
  const buttons=github.url?'<div class="row"><button class="primary" data-gh-url="'+esc(github.url+"/issues/new"+(group?"?title="+encodeURIComponent(group+": "):""))+'">New issue'+(group?" for "+esc(group):"")+'</button><button data-gh-url="'+esc(github.url)+'">Open repository</button><button id="ghRefresh">Read GitHub again</button></div>':'<div class="row"><button id="ghRefresh">Read GitHub again</button></div>';
  panel(group?group+" / GitHub":"GitHub",wrap((group?'<button class="link" id="ghAll">All issues and branches</button>':'')+
    '<h2>'+(group?dot(group)+esc(group)+" on GitHub":"Codex on GitHub")+'</h2>'+
    (github.repo?'<p class="note">'+esc(github.repo+(github.private?" · private":"")+read)+'. Read through the GitHub CLI on this PC. Each issue and branch is placed under a family by the words in its title or name.</p>':'')+
    (github.error?'<p class="note error">'+esc(github.error)+'</p>':'')+(github.warning?'<p class="note error">'+esc(github.warning)+'</p>':'')+
    buttons+'<p id="ghStatus" class="note" role="status"></p>'+
    '<h3>Open issues · '+items.issues.length+'</h3>'+(issues?'<div class="gh-list">'+issues+'</div>':'<p class="note">No open issues'+(group?" for this family":"")+'.</p>')+
    '<h3>Branches · '+items.branches.length+'</h3>'+(branches?'<div class="gh-list">'+branches+'</div>':'<p class="note">No branches'+(group?" for this family":"")+'.</p>')));
  $("detail").querySelectorAll("[data-gh-url]").forEach(b=>b.onclick=()=>ghOpen(b.dataset.ghUrl));
  if(group)$("ghAll").onclick=()=>githubPanel();
  $("ghRefresh").onclick=e=>{e.currentTarget.disabled=true;status($("ghStatus"),"Reading GitHub…");loadGithub(true);};
}
let noticeTimer;
function toast(msg){clearTimeout(noticeTimer);$("notice").textContent=msg;$("notice").hidden=false;noticeTimer=setTimeout(()=>$("notice").hidden=true,3500);}
function sourcesPanel() {
  panel("Connections",'<h2>Local sources</h2><p class="note">Last read '+esc(new Date(state.refreshed).toLocaleString())+'. Refresh after rebuilding a usage report, changing a ribbon, or testing in Revit.</p><div class="row"><button class="primary" id="refresh">Refresh sources</button><button data-source="slides">Open presentation</button><button data-source="distribution">Distribution folder</button><button data-source="repository">Codex repository</button></div><p id="sourceStatus" role="status"></p>'+Object.entries(state.sources).map(([k,v])=>'<div class="source-line"><strong>'+esc(k)+'</strong><span>'+esc(v)+'</span></div>').join("")+(STATIC?'':'<div class="source-line"><strong>GitHub</strong><span>'+esc(!github?"Reading…":github.error?github.error:github.repo+" · "+github.issue_count+" open issues · "+github.branches.length+" branches")+'</span></div>')+state.warnings.map(w=>'<p class="note error">'+esc(w)+'</p>').join("")+'<p class="note"> The presentation shows the original roadmap and historical estimates.</p>');
  $("refresh").onclick=async e=>{const btn=e.currentTarget;btn.disabled=true;status($("sourceStatus"),"Reading local sources…");try{const [fresh]=await Promise.all([api("/api/refresh",{}),loadGithub(true)]);state=fresh;drawActionMap();toolsView();reportView();extendedView();sourcesPanel();status($("sourceStatus"),"Sources refreshed.");}catch(err){status($("sourceStatus"),err.message,true);btn.disabled=false;}};
  $("detail").querySelectorAll("[data-source]").forEach(b=>b.onclick=async()=>{try{const x=await api("/api/source",{key:b.dataset.source});status($("sourceStatus"),x.message);}catch(err){status($("sourceStatus"),err.message,true);}});
}
async function init() {
  try {
    state=await api("/api/state");
    $("family").innerHTML=$("reportFamily").innerHTML=options(["All families",...state.groups.filter(g=>g!=="FORMA")]);
    document.querySelectorAll("[data-page]").forEach(b=>b.onclick=()=>page(b.dataset.page));
    $("quickTiming").onclick=timingPicker;$("sources").onclick=sourcesPanel;$("dismiss").onclick=closePanel;
    $("drawer").oncancel=e=>{e.preventDefault();closePanel();};
    $("family").onchange=$("search").oninput=toolsView;
    $("envFilter").onchange=$("buildFilter").onchange=$("reportFamily").onchange=$("projectFilter").oninput=reportView;
    window.addEventListener("beforeunload",e=>{if(dirty){e.preventDefault();e.returnValue="";}});
    $("reportedOnly").onchange=extendedView;
    if(timingUpdates) timingUpdates.onmessage=async event=>{
      if(event.data!=="saved")return;
      try {
        state=await api("/api/state");
        if(!$("board").hidden)drawActionMap();
        if(!$("extended").hidden)extendedView();
        if(!$("tools").hidden)toolsView();
        if(!$("report").hidden)reportView();
      } catch(err){toast(err.message);}
    };
    if(STATIC) document.body.classList.add("static");
    initActionMap();$("loading").hidden=true;
    $("github").onclick=()=>githubPanel();
    if(!STATIC) loadGithub();
    const initial=location.hash.slice(1);
    if(views.includes(initial))page(initial);
  } catch(err){$("loading").textContent=(STATIC?"Could not load the board. ":"Could not load the dashboard. Open Dashboard.cmd starts the local service. ")+err.message;}
}
init();
