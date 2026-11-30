"use strict";
const $=id=>document.getElementById(id);
const THEME_KEY="mmvr_theme_v1";
const THEMES=["purple","emerald","mono","reverse"];
function applyTheme(theme,notify=false){
 const chosen=THEMES.includes(theme)?theme:"purple";
 document.body.dataset.theme=chosen;
 localStorage.setItem(THEME_KEY,chosen);
 syncThemeChoices();
 if(notify)showToast("Theme changed to "+({purple:"Lavender",emerald:"Emerald",mono:"Mono",reverse:"Reverse mono"}[chosen])+".");
}
function syncThemeChoices(){
 const active=document.body.dataset.theme||"purple";
 document.querySelectorAll("[data-theme-choice]").forEach(button=>{
  const selected=button.dataset.themeChoice===active;
  button.classList.toggle("selected",selected);
  button.setAttribute("aria-pressed",String(selected));
 });
}

const GAME={bas:{name:"Blade & Sorcery",label:"BLADE & SORCERY",short:"B&S"},bonelab:{name:"BONELAB",label:"BONELAB",short:"BONELAB"}};
const demoMods=[
{id:"bas-demo-01",game:"bas",title:"Expanded Weapon Arsenal",author:"MMVR Preview Team",source:"nexus",category:"Weapons",description:"A preview listing for a broad weapon collection. The finished card will show real mod descriptions, version details, images, and file metadata from the provider.",tags:["weapons","swords","axes","weapon pack"],downloads:18240,date:"2026-10-20",url:"https://www.nexusmods.com/bladeandsorcery"},
{id:"bas-demo-02",game:"bas",title:"Advanced Combat Framework",author:"Preview Studio",source:"modio",category:"Frameworks",description:"Example framework listing demonstrating source attribution, category tags, and a compact metadata layout.",tags:["framework","combat","gameplay","API"],downloads:12520,date:"2026-10-12",url:"https://mod.io/g/blade-and-sorcery"},
{id:"bas-demo-03",game:"bas",title:"Character & Avatar Collection",author:"Preview Creator",source:"nexus",category:"Characters",description:"Example character-focused listing. Search terms such as avatars, NPCs, and characters should be able to find relevant results.",tags:["characters","avatars","NPCs"],downloads:9630,date:"2026-09-21",url:"https://www.nexusmods.com/bladeandsorcery"},
{id:"bas-demo-04",game:"bas",title:"Enhanced Visual Effects",author:"Preview Labs",source:"modio",category:"Visuals",description:"Sample visual enhancement entry for testing relevance, source filters, and sorting.",tags:["graphics","visuals","effects","lighting"],downloads:7340,date:"2026-11-02",url:"https://mod.io/g/blade-and-sorcery"},
{id:"bas-demo-05",game:"bas",title:"New Arena Environments",author:"Preview Mapper",source:"nexus",category:"Maps",description:"Sample environment and map listing for the Blade & Sorcery workspace.",tags:["maps","arena","levels","environment"],downloads:4180,date:"2026-08-17",url:"https://www.nexusmods.com/bladeandsorcery"},
{id:"bon-demo-01",game:"bonelab",title:"Expanded Avatar Library",author:"MMVR Preview Team",source:"modio",category:"Characters",description:"Preview avatar pack listing with a clear source badge, creator name, tags, and a dedicated detail panel.",tags:["avatars","characters","player models"],downloads:24800,date:"2026-11-04",url:"https://mod.io/g/bonelab"},
{id:"bon-demo-02",game:"bonelab",title:"Custom Sandbox Maps",author:"Preview Mapper",source:"nexus",category:"Maps",description:"Sample map collection listing for testing map-related search phrases and category filtering.",tags:["maps","sandbox","levels","custom maps"],downloads:15800,date:"2026-10-19",url:"https://www.nexusmods.com/bonelab"},
{id:"bon-demo-03",game:"bonelab",title:"Physics Tuning Pack",author:"Preview Studio",source:"modio",category:"Gameplay",description:"Example gameplay tweak entry. A full integration will expose the actual release and compatibility information when available.",tags:["physics","realistic","gameplay","movement"],downloads:11900,date:"2026-09-08",url:"https://mod.io/g/bonelab"},
{id:"bon-demo-04",game:"bonelab",title:"Weapon Systems Collection",author:"Preview Creator",source:"nexus",category:"Weapons",description:"Preview weapons listing for the BONELAB browser.",tags:["guns","firearms","weapons","weapon pack"],downloads:8700,date:"2026-08-26",url:"https://www.nexusmods.com/bonelab"},
{id:"bon-demo-05",game:"bonelab",title:"Visual Enhancement Suite",author:"Preview Labs",source:"modio",category:"Visuals",description:"Sample graphics and visual effects entry for the BONELAB workspace.",tags:["graphics","visuals","textures","lighting"],downloads:6120,date:"2026-07-30",url:"https://mod.io/g/bonelab"}
];
const synonyms={gun:["guns","firearm","firearms","pistol","rifle","weapon","weapons"],guns:["gun","firearm","firearms","pistol","rifle","weapons"],weapon:["weapons","sword","swords","gun","guns","firearms"],sword:["swords","blade","weapon","weapons"],avatar:["avatars","character","characters","player model"],character:["characters","avatar","avatars","npc"],npc:["npcs","character","characters"],map:["maps","level","levels","arena","environment"],graphics:["visual","visuals","texture","textures","lighting","effects"],realistic:["realism","physics","immersive"],physics:["realistic","movement","gameplay"],blood:["gore","effects","combat"],spiderman:["spider man","superhero","character","avatar"],lightsaber:["light saber","energy sword","sci fi weapon","weapon"]};
let activeGame="bas",activePage="discover",activeSource="all",searchTerm="",selectedIds=new Set(),currentDetail=null,toastTimer,visibleResultLimit=60;
let liveMods=null,liveEnabled=false,providerErrors={},searchTimer=null,requestSerial=0,activeCollectionId=null;
const searchCache=new Map();
const SEARCH_CACHE_TTL=45000;
const savedKey=()=> "mmvr_saved_"+activeGame;
const saved=()=>JSON.parse(localStorage.getItem(savedKey())||"[]");
const writeSaved=items=>{localStorage.setItem(savedKey(),JSON.stringify(items));updateStats()};
const readObj=(key,def)=>{try{return JSON.parse(localStorage.getItem(key))??def}catch{return def}};
let collections=readObj("mmvr_collections_v2",{});
for(const game of ["bas","bonelab"]){collections[game]=(collections[game]||[]).map((item,index)=>({...item,id:item.id||"col-migrated-"+game+"-"+index,ids:Array.isArray(item.ids)?item.ids:[]}));}
localStorage.setItem("mmvr_collections_v2",JSON.stringify(collections));
let history=readObj("mmvr_history_v2",[]);
let downloadCache=readObj("mmvr_download_cache_v1",[]);
let installedMods=readObj("mmvr_installed_mods_v1",{bas:[],bonelab:[]});
for(const game of ["bas","bonelab"])if(!Array.isArray(installedMods[game]))installedMods[game]=[];
const installedForGame=()=>installedMods[activeGame];
function saveInstalled(){localStorage.setItem("mmvr_installed_mods_v1",JSON.stringify(installedMods));updateStats();}
function escapeHTML(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function apiUrl(path){const base=String(window.MMVR_API_BASE_URL||"").trim().replace(/\/+$/,"");return base+path}
function normalize(s){return String(s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9 ]/g," ").trim()}
function distance(a,b){const row=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){let prev=row[0];row[0]=i;for(let j=1;j<=b.length;j++){const old=row[j];row[j]=Math.min(row[j]+1,row[j-1]+1,prev+(a[i-1]===b[j-1]?0:1));prev=old}}return row[b.length]}
function expandedTerms(q){const terms=normalize(q).split(/\s+/).filter(Boolean),out=new Set(terms);terms.forEach(t=>(synonyms[t]||[]).forEach(x=>normalize(x).split(" ").forEach(y=>out.add(y))));return [...out]}
function relevance(mod,q){
 if(!q)return 1;
 const original=normalize(q),terms=original.split(/\s+/).filter(Boolean);
 const title=normalize(mod.title),author=normalize(mod.author),desc=normalize(mod.description);
 const tagText=normalize([mod.category,...(mod.tags||[])].join(" "));
 const allText=normalize([mod.title,mod.author,mod.description,mod.category,...(mod.tags||[])].join(" "));
 let total=0,matched=0;
 for(const term of terms){
  const variants=[term,...(synonyms[term]||[]).flatMap(x=>normalize(x).split(/\s+/))];
  let best=0;
  for(const value of variants){
   if(!value)continue;
   if(title===value)best=Math.max(best,1.5);
   else if(title.split(" ").includes(value))best=Math.max(best,1.15);
   else if(title.includes(value))best=Math.max(best,.95);
   if(tagText.split(" ").includes(value))best=Math.max(best,.9);
   else if(tagText.includes(value))best=Math.max(best,.72);
   if(author.split(" ").includes(value))best=Math.max(best,.62);
   else if(author.includes(value))best=Math.max(best,.45);
   if(desc.includes(value))best=Math.max(best,.5);
   for(const word of title.split(" ")){
    if(value.length>3&&word.length>3&&distance(value,word)===1)best=Math.max(best,.68);
   }
  }
  if(best>0)matched++;
  total+=best;
 }
 let score=total/terms.length;
 if(matched===terms.length)score+=.12;
 if(title.includes(original))score+=.2;
 if(terms.length>1&&allText.includes(original))score+=.08;
 return Math.min(1.5,score);
}
function openSettings(){
 syncThemeChoices();
 $("nexusApiKey").value=sessionStorage.getItem("mmvr_nexus_key")||"";
 $("modioApiKey").value=sessionStorage.getItem("mmvr_modio_key")||"";
 $("modioBasGameId").value=localStorage.getItem("mmvr_modio_bas_id")||"";
 $("modioBonelabGameId").value=localStorage.getItem("mmvr_modio_bonelab_id")||"3809";
 $("settingsModal").classList.remove("hidden");document.body.style.overflow="hidden";
}
function closeSettings(){$("settingsModal").classList.add("hidden");document.body.style.overflow=""}
function saveSettings(){
 sessionStorage.setItem("mmvr_nexus_key",$("nexusApiKey").value.trim());
 sessionStorage.setItem("mmvr_modio_key",$("modioApiKey").value.trim());
 localStorage.setItem("mmvr_modio_bas_id",$("modioBasGameId").value.trim());
 localStorage.setItem("mmvr_modio_bonelab_id",$("modioBonelabGameId").value.trim());
 closeSettings();liveMods=null;searchCache.clear();loadProviderHealth();showToast("Provider connections saved for this browser session.");
}
function clearSettings(){
 sessionStorage.removeItem("mmvr_nexus_key");
 sessionStorage.removeItem("mmvr_modio_key");
 localStorage.removeItem("mmvr_modio_bas_id");localStorage.removeItem("mmvr_modio_bonelab_id");
 $("modioApiKey").value="";$("modioBasGameId").value="";$("modioBonelabGameId").value="";
 closeSettings();searchCache.clear();liveMods=null;providerErrors={};loadProviderHealth();showToast("Optional provider credentials cleared. Public Nexus search remains available.");
}
function showToast(msg){const el=$("toast");el.textContent=msg;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),2400)}
function updateStats(){const n=saved().length;$("savedCount").textContent=n;$("statSaved").textContent=n;$("statGame").textContent=GAME[activeGame].short;const badge=$("installedCount");if(badge)badge.textContent=installedForGame().length;}
function setGame(g){activeCollectionId=null;visibleResultLimit=60;activeGame=g;liveMods=null;providerErrors={};selectedIds.clear();document.querySelectorAll("[data-game]").forEach(b=>{const on=b.dataset.game===g;b.classList.toggle("active",on);b.setAttribute("aria-selected",String(on))});$("sideGameName").textContent=GAME[g].name;$("statGame").textContent=GAME[g].short;updateStats();renderCurrent();loadProviderHealth()}

let detectedGameLocations=[];
function desktopInvoke(){return window.__TAURI__?.core?.invoke||null}
async function openExternalUrl(url){
 if(!/^https:\/\//i.test(String(url||"")))throw new Error("Only secure HTTPS links can be opened.");
 const invoke=desktopInvoke();
 if(invoke)return invoke("open_external_url",{url});
 const link=document.createElement("a");link.href=url;link.target="_blank";link.rel="noopener noreferrer";
 document.body.appendChild(link);link.click();link.remove();
}
function checkDesktopRuntime(){const invoke=desktopInvoke();$("desktopRuntimeStatus").textContent=invoke?"MMVR Desktop runtime connected":"Desktop-only feature — open the Windows app to use this panel";$("detectGames").disabled=!invoke;$("scanModFolder").disabled=!invoke}
async function detectDesktopGames(){const invoke=desktopInvoke();if(!invoke)return showToast("Game detection is available in the Windows desktop app.");$("detectGames").disabled=true;try{detectedGameLocations=await invoke("detect_game_locations");$("gameDetectionResults").innerHTML=detectedGameLocations.map(g=>'<article class="pcvr-game-card"><strong>'+escapeHTML(g.game==="bas"?"Blade & Sorcery":"BONELAB")+'</strong><p>'+escapeHTML(g.path||"Game folder not found")+'</p><small>'+escapeHTML(g.modsPath||"No standard Mods folder detected")+'</small></article>').join("");$("scanFolderChoice").innerHTML='<option value="">Choose a detected folder…</option>'+detectedGameLocations.filter(g=>g.modsPath).map(g=>'<option value="'+escapeHTML(g.modsPath)+'">'+escapeHTML(g.game)+" — Mods</option>").join("");}catch(error){showToast("Detection failed: "+String(error))}finally{$("detectGames").disabled=false}}
async function scanDesktopMods(){const invoke=desktopInvoke(),path=$("scanFolderChoice").value;if(!invoke||!path)return showToast("Choose a detected folder in the Windows desktop app.");try{const result=await invoke("scan_mod_folder",{path});const entries=result.entries||[];const dllOwners=new Map();entries.forEach(e=>(e.dllFiles||[]).forEach(file=>{const key=file.toLowerCase();dllOwners.set(key,[...(dllOwners.get(key)||[]),e.name])}));const collisions=[...dllOwners.entries()].filter(([,owners])=>owners.length>1);const totalFiles=entries.reduce((n,e)=>n+(e.fileCount||0),0);const totalBytes=entries.reduce((n,e)=>n+(e.totalBytes||e.sizeBytes||0),0);$("folderScanResults").innerHTML='<div class="scan-result-head"><strong>'+entries.length+' items · '+totalFiles+' files · '+formatBytes(totalBytes)+'</strong><small>'+escapeHTML(result.path)+'</small></div>'+(collisions.length?'<div class="scan-warning"><b>'+collisions.length+' possible DLL name conflicts</b><small>Shared filenames can indicate load-order or overwrite conflicts; this scan does not prove the mods are incompatible.</small></div>':'<div class="scan-safe">No repeated DLL filenames detected between scanned folders.</div>')+entries.map(e=>{const own=(e.dllFiles||[]).filter(f=>(dllOwners.get(f.toLowerCase())||[]).length>1);const label=e.packageArchive?"MOD ARCHIVE":e.containsManifest?"MANIFEST FOUND":e.looksLikeMod?"FOLDER CONTENTS":"OTHER FILE";const details=[e.manifestName,e.manifestVersion?"v"+e.manifestVersion:null,e.manifestAuthor?"by "+e.manifestAuthor:null].filter(Boolean).join(" · ");return '<div class="scan-entry"><span>'+(e.isDirectory?"📁":e.packageArchive?"📦":"📄")+'</span><strong>'+escapeHTML(e.manifestName||e.name)+'<small>'+escapeHTML(label)+(details?" · "+escapeHTML(details):"")+(e.isDirectory?" · "+e.fileCount+" files · "+formatBytes(e.totalBytes||0):" · "+formatBytes(e.sizeBytes))+(e.dllFiles?.length?" · "+e.dllFiles.length+" DLLs":"")+'</small></strong>'+(own.length?'<span class="duplicate-flag">'+own.length+' DLL COLLISION(S)</span>':'')+'</div>'}).join("")}catch(error){showToast("Scan failed: "+String(error))}}

function setPage(p){if(activePage==="collections"&&p!=="collections")activeCollectionId=null;activePage=p;document.querySelector(".app-layout")?.classList.toggle("discover-mode",p==="discover");document.querySelector(".app-layout")?.classList.toggle("search-active",p==="discover"&&Boolean(searchTerm.trim()));document.querySelectorAll("[data-page]").forEach(b=>b.classList.toggle("active",b.dataset.page===p));$("discoverView").classList.toggle("hidden",p!=="discover");$("libraryView").classList.toggle("hidden",p==="discover"||p==="pcvr");$("pcvrView").classList.toggle("hidden",p!=="pcvr");if(p!=="discover"&&p!=="pcvr")renderLibrary();if(p==="pcvr")checkDesktopRuntime()}
function matches(){
 let items=liveEnabled?(Array.isArray(liveMods)?liveMods:[]):demoMods.filter(m=>m.game===activeGame);
 const normalizeValue=value=>String(value||"").toLowerCase().trim().replace(/&/g,"and").replace(/[^a-z0-9]+/g," ");
 if(activeSource!=="all")items=items.filter(m=>String(m.source||"").toLowerCase()===activeSource);
 const creatorQuery=normalize($("creatorFilter")?.value||"");if(creatorQuery)items=items.filter(m=>normalize(m.author).includes(creatorQuery));
 if($("directDownloadFilter")?.checked)items=items.filter(m=>m.download?.status==="direct"||/^https:\/\//i.test(m.download?.url||""));
 const category=$("categoryFilter").value;
 if(category!=="all"){
  const wanted=normalizeValue(category);
  const aliases={
   "characters":["character","characters","avatar","avatars","npc","skin"],
   "weapons":["weapon","weapons","sword","gun","firearm","blade"],
   "maps":["map","maps","level","levels","environment","arena"],
   "frameworks":["framework","frameworks","dependency","dependencies","api","library","loader"],
   "visuals":["visual","visuals","graphics","texture","textures","lighting","shader"],
   "gameplay":["gameplay","physics","movement","combat","mechanic"]
  }[wanted]||[wanted];
  items=items.filter(m=>{
   const haystack=normalizeValue([m.category,m.title,m.description,...(m.tags||[])].join(" "));
   return aliases.some(alias=>haystack.split(" ").includes(alias));
  });
 }
 const version=$("gameVersionFilter").value,status=$("compatibilityFilter").value;
 items=items.filter(m=>{
  const state=compatibilityState(m);
  if(version==="unknown"&&!state.unknown)return false;
  if(version!=="all"&&version!=="unknown"&&!state.versions.includes(version))return false;
  if(status==="mentioned"&&state.unknown)return false;
  if(status==="unknown"&&!state.unknown)return false;
  if(status==="mismatch"&&!state.mismatch)return false;
  if(status==="stale"&&!state.stale)return false;
  return true;
 });
 if($("savedOnly").checked){const ids=new Set(saved().map(x=>x.id));items=items.filter(m=>ids.has(m.id))}
 const minDownloads=Number($("minimumDownloadsFilter")?.value||0);if(minDownloads)items=items.filter(m=>Number(m.downloads||0)>=minDownloads);
 items=items.map(m=>({...m,score:relevance(m,searchTerm)}));
 const minimum=Number($("matchFilter").value)||0;
 if(searchTerm.trim())items=items.filter(m=>m.score>=minimum);
 const sort=$("sortFilter").value;
 items.sort((a,b)=>{
  if(sort==="popular")return Number(b.downloads||0)-Number(a.downloads||0);
  if(sort==="newest")return String(b.date||"").localeCompare(String(a.date||""));
  if(sort==="title")return String(a.title||"").localeCompare(String(b.title||""));
  return Number(b.score||0)-Number(a.score||0)||Number(b.downloads||0)-Number(a.downloads||0);
 });
 return items;
}
function gameVersionInfo(mod){
 const description=String(mod.description||""),tags=(mod.tags||[]).map(String),found=new Set();
 if((mod.game||activeGame)==="bas"){
  for(const match of [...description,...tags].join(" ").matchAll(/\\b(?:U\\s*|Update\\s*)(\\d{1,2})(?:\\.\\d+)?\\b/gi))found.add("U"+match[1]);
 }else{
  const patterns=[/(?:bonelab|game)\\s*(?:version|ver\\.?|update)?\\s*[:=v]?\\s*(1\\.\\d+(?:\\.\\d+)?)/gi,/(?:requires?|compatible with|tested on|supports?)\\s+(?:bonelab\\s*)?(?:version\\s*)?v?(1\\.\\d+(?:\\.\\d+)?)/gi];
  for(const pattern of patterns)for(const match of description.matchAll(pattern))found.add(match[1]);
  for(const tag of tags){const match=tag.match(/^(?:bonelab[-_ ]?)?v?(1\\.\\d+(?:\\.\\d+)?)$/i);if(match)found.add(match[1]);}
 }
 return [...found].slice(0,6);
}
function compatibilityState(mod){
 const versions=gameVersionInfo(mod),target=$("targetVersionFilter")?.value||"none";
 const date=mod.date?new Date(mod.date+"T23:59:59"):null;
 const stale=!!(date&&!Number.isNaN(date.getTime())&&Date.now()-date.getTime()>180*86400000);
 return {versions,unknown:!versions.length,mismatch:target!=="none"&&versions.length>0&&!versions.includes(target),stale};
}
function compatibilityLabel(mod){
 const state=compatibilityState(mod);
 const label=state.mismatch?"POSSIBLE MISMATCH · "+state.versions.join(", "):state.versions.length?"VERSION MENTIONED · "+state.versions.join(", "):"VERSION NOT SPECIFIED";return state.stale?label+" · NOT RECENTLY UPDATED":label;
}
function refreshCompatibilityFilters(){
 const items=liveEnabled?(liveMods||[]):demoMods.filter(m=>m.game===activeGame);
 const versions=[...new Set(items.flatMap(gameVersionInfo))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
 const versionSelect=$("gameVersionFilter"),targetSelect=$("targetVersionFilter"),oldVersion=versionSelect.value,oldTarget=targetSelect.value;
 if(oldVersion!=="all"&&oldVersion!=="unknown"&&!versions.includes(oldVersion))versions.push(oldVersion);
 if(oldTarget!=="none"&&!versions.includes(oldTarget))versions.push(oldTarget);
 versions.sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
 versionSelect.innerHTML='<option value="all">All versions</option><option value="unknown">Not specified</option>'+versions.map(v=>'<option value="'+escapeHTML(v)+'">'+escapeHTML(v)+'</option>').join("");
 targetSelect.innerHTML='<option value="none">No comparison</option>'+versions.map(v=>'<option value="'+escapeHTML(v)+'">'+escapeHTML(v)+'</option>').join("");
 versionSelect.value=oldVersion;targetSelect.value=oldTarget;
}
function cardHTML(m,opts={}){const isSaved=saved().some(x=>x.id===m.id),thumb=m.thumbnail?'<img src="'+escapeHTML(m.thumbnail)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':'<span>'+(m.source==="nexus"?"NEXUS MODS":m.source==="modio"?"mod.io":"MMVR PREVIEW")+'</span>',check=opts.selectable?'<input class="select-mod" type="checkbox" data-select="'+escapeHTML(m.id)+'" '+(selectedIds.has(m.id)?"checked":"")+' aria-label="Select '+escapeHTML(m.title)+'">':"";return '<article class="mod-card '+(opts.selectable?"library-card":"")+'">'+check+'<div class="mod-thumb">'+thumb+'</div><div class="mod-info"><h3 class="mod-title">'+escapeHTML(m.title)+'</h3><div class="mod-meta"><span>by '+escapeHTML(m.author)+'</span><span class="tag tag-source">'+(m.source==="nexus"?"NEXUS MODS":"mod.io")+'</span><span class="tag">'+escapeHTML(m.category)+'</span><span class="tag tag-compatibility">'+escapeHTML(compatibilityLabel(m))+'</span><span>'+m.downloads.toLocaleString()+(liveEnabled?" downloads":" preview downloads")+'</span></div><p class="mod-desc">'+escapeHTML(m.description)+'</p></div><div class="mod-actions"><button class="save-button '+(isSaved?"saved":"")+'" data-save="'+escapeHTML(m.id)+'" title="'+(isSaved?"Remove from saved":"Save mod")+'">'+(isSaved?"★":"☆")+'</button><button class="details-button" data-details="'+escapeHTML(m.id)+'">DETAILS</button></div></article>'}
function renderDiscover(){
 refreshCompatibilityFilters();
 const items=matches(),visible=items.slice(0,visibleResultLimit);
 $("resultCount").textContent=items.length+(liveEnabled?" live ":" preview ")+(items.length===1?"result":"results");
 $("resultSummary").textContent="Showing "+visible.length+" of "+items.length+" matching mods";
 $("modResults").innerHTML=visible.length?visible.map(m=>cardHTML(m)).join(""):(liveEnabled?'<div class="empty-state"><strong>No live mods matched</strong><p>Try a broader search or change provider filters.</p></div>':'<div class="empty-state"><strong>No matching preview mods</strong><p>Try another phrase, broaden the match threshold, or clear a filter.</p></div>');
 $("showMoreResults").classList.toggle("hidden",visible.length>=items.length);
 $("showMoreResults").textContent="Show 40 more · "+(items.length-visible.length)+" remaining";
 const errors=Object.entries(providerErrors).map(([k,v])=>k+": "+v).join(" · ");
 $("catalogueNoticeTitle").textContent=liveEnabled?"LIVE PROVIDER RESULTS":"PREVIEW CATALOGUE";
 $("catalogueNoticeText").textContent=liveEnabled?(errors||"Live listings from Nexus Mods and mod.io. The current provider response can contain up to 100 results."):"These are demonstration cards, not real mods. Configure provider credentials during deployment to enable live listings.";
 $("providerStatus").innerHTML="<i></i> "+(liveEnabled?"LIVE API MODE":"PREVIEW MODE");
 document.querySelector(".app-layout")?.classList.toggle("discover-mode",activePage==="discover");
 document.querySelector(".app-layout")?.classList.toggle("search-active",activePage==="discover"&&Boolean(searchTerm.trim()));
 bindModActions();
}
function bindModActions(){document.querySelectorAll("[data-save]").forEach(b=>b.onclick=()=>toggleSaved(b.dataset.save));document.querySelectorAll("[data-details]").forEach(b=>b.onclick=()=>openDetails(b.dataset.details));document.querySelectorAll("[data-select]").forEach(c=>c.onchange=()=>{c.checked?selectedIds.add(c.dataset.select):selectedIds.delete(c.dataset.select);updateSelectionInfo()})}
function trackInstallation(mod){
 if(!mod)return;
 const list=installedForGame(),existing=list.find(x=>x.id===mod.id);
 const version=prompt("Installed mod version (optional):",existing?.version||mod.version||"");if(version===null)return;
 const installPath=prompt("Install folder or path (optional):",existing?.installPath||"");if(installPath===null)return;
 const notes=prompt("Notes (optional):",existing?.notes||"");if(notes===null)return;
 if(existing){existing.version=version.trim();existing.installPath=installPath.trim();existing.notes=notes.trim();existing.status="tracked";}
 else list.push({id:mod.id,title:mod.title,game:activeGame,source:mod.source,providerId:mod.providerId||"",version:version.trim(),installPath:installPath.trim(),notes:notes.trim(),installedAt:new Date().toISOString(),status:"tracked"});
 saveInstalled();showToast(existing?"Installation record updated":"Installation tracked");if(activePage==="installed")renderLibrary();
}
function editInstallation(item){const version=prompt("Installed version:",item.version||"");if(version===null)return;const path=prompt("Install folder or path:",item.installPath||"");if(path===null)return;const notes=prompt("Notes:",item.notes||"");if(notes===null)return;item.version=version.trim();item.installPath=path.trim();item.notes=notes.trim();saveInstalled();renderLibrary();}
function addSavedLinks(){
 const field=$("savedLinksInput"),raw=field.value.trim();
 if(!raw)return showToast("Paste at least one Nexus Mods or mod.io link.");
 const urls=raw.split(/[\\s,]+/).map(x=>x.trim()).filter(Boolean),list=saved(),seen=new Set(list.map(x=>String(x.url||"").toLowerCase()));
 let added=0,invalid=0,duplicates=0;
 for(const value of urls){
  let url;try{url=new URL(value)}catch{invalid++;continue}
  if(url.protocol!=="https:"||!/(^|\\.)nexusmods\\.com$|(^|\\.)mod\\.io$/.test(url.hostname)){invalid++;continue}
  const isNexus=url.hostname.endsWith("nexusmods.com");
  const match=isNexus?url.pathname.match(/\\/mods\\/(\\d+)/i):url.pathname.match(/\\/m\\/(?:[^/]*?[-.])?(\\d+)(?:\\/|$)/i)||url.pathname.match(/\\/(\\d+)(?:\\/|$)/);
  if(!match){invalid++;continue}
  const providerId=match[1],canonical=url.origin+url.pathname;
  if(seen.has(canonical.toLowerCase())){duplicates++;continue}
  const slug=url.pathname.split("/").filter(Boolean).slice(-1)[0]||"Saved mod";
  const title=decodeURIComponent(slug).replace(/[-_]+/g," ").replace(/\\b\\w/g,c=>c.toUpperCase());
  list.unshift({id:"manual-"+(isNexus?"nexus":"modio")+"-"+activeGame+"-"+providerId,providerId,source:isNexus?"nexus":"modio",game:activeGame,title,author:"Saved link",category:"User-saved link",description:"Added by pasting a provider URL. Open the source page to view its current details.",downloads:0,url:canonical,thumbnail:"",manualLink:true});
  seen.add(canonical.toLowerCase());added++;
 }
 if(added)writeSaved(list);
 field.value="";renderLibrary();
 showToast(added+" link(s) saved · "+duplicates+" duplicate(s) · "+invalid+" invalid link(s).");
}
function toggleSaved(id){const mod=matches().find(m=>m.id===id)||saved().find(m=>m.id===id)||demoMods.find(m=>m.id===id);if(!mod)return;const list=saved();const exists=list.some(m=>m.id===id);writeSaved(exists?list.filter(m=>m.id!==id):[...list,mod]);showToast(exists?"Removed from saved mods":"Saved to "+GAME[activeGame].name+" library");renderCurrent()}
function openDetails(id){
 const mod=matches().find(m=>m.id===id)||saved().find(m=>m.id===id)||demoMods.find(m=>m.id===id);
 if(!mod)return;
 currentDetail=mod;
 $("detailSource").textContent=mod.source==="nexus"?"NEXUS MODS":mod.source==="modio"?"mod.io":"MMVR PREVIEW";
 $("detailTitle").textContent=mod.title;
 const meta=['<span>By '+escapeHTML(mod.author||"Unknown creator")+'</span>','<span>'+escapeHTML(mod.category||"Uncategorized")+'</span>','<span>'+Number(mod.downloads||0).toLocaleString()+(mod.providerId?' downloads':' preview downloads')+'</span>','<span>'+escapeHTML(GAME[mod.game||activeGame]?.name||"Unknown game")+'</span>'];
 if(mod.date){const date=new Date(mod.date+"T12:00:00");if(!Number.isNaN(date.getTime()))meta.push('<span>Updated '+date.toLocaleDateString()+'</span>')}
 if(mod.version)meta.push('<span>Version '+escapeHTML(mod.version)+'</span>');
  const state=compatibilityState(mod);meta.push('<span class="compatibility-meta">'+escapeHTML(state.versions.length?"Creator mentions game version: "+state.versions.join(", "):"Compatibility unknown — creator did not specify a game version")+'</span>');if(state.mismatch)meta.push('<span class="compatibility-warning">Possible mismatch with '+escapeHTML($("targetVersionFilter").value)+'. The creator did not list this version; verify on the source page.</span>');if(state.stale)meta.push('<span class="compatibility-caution">Listing has not been updated in over 180 days. This does not prove incompatibility.</span>');
 $("detailMeta").innerHTML=meta.join("");
 $("detailDescription").textContent=mod.description||"No description was provided by the source.";
 $("detailTags").innerHTML=(mod.tags||[]).map(t=>'<span class="tag">'+escapeHTML(t)+'</span>').join("");
 $("detailFiles").innerHTML=mod.providerId?'<div class="file-loading">Loading current provider file information…</div>':'<div class="file-loading">Preview entry — live file information is unavailable.</div>';
 if(mod.providerId&&liveEnabled)loadModDetails(mod);
 $("detailSave").textContent=saved().some(x=>x.id===mod.id)?"Remove from saved":"Save mod";
 $("detailModal").classList.remove("hidden");document.body.style.overflow="hidden";
 $("detailSave").onclick=()=>{toggleSaved(mod.id);$("detailSave").textContent=saved().some(x=>x.id===mod.id)?"Remove from saved":"Save mod"};$("detailInstall").textContent=installedForGame().some(x=>x.id===mod.id)?"Update installation record":"Track installation";$("detailInstall").onclick=()=>trackInstallation(mod);
 $("detailOpen").onclick=()=>openSource(mod);
}
function providerHeaders(){return {"x-nexus-api-key":sessionStorage.getItem("mmvr_nexus_key")||"","x-modio-api-key":sessionStorage.getItem("mmvr_modio_key")||"","x-modio-bas-game-id":localStorage.getItem("mmvr_modio_bas_id")||"","x-modio-bonelab-game-id":localStorage.getItem("mmvr_modio_bonelab_id")||""}}
async function loadModDetails(mod){
 $("detailFiles").innerHTML='<div class="file-loading">Loading provider file information…</div>';
 try{
  const params=new URLSearchParams({game:mod.game||activeGame,source:mod.source,id:mod.providerId});
  const response=await fetch(apiUrl("/api/mod?")+params.toString(),{headers:providerHeaders(),signal:AbortSignal.timeout(18000)});
  let data;try{data=await response.json()}catch{throw new Error("The provider returned an unreadable response.")}
  if(!response.ok)throw new Error(data.error||"Could not load file information.");
  if(currentDetail?.id!==mod.id)return;
  if(data.details?.description)$("detailDescription").textContent=data.details.description;
  if(data.details?.version)$("detailMeta").innerHTML+='<span>Version '+escapeHTML(data.details.version)+'</span>';
  const files=data.files||[];
  const checkedAt=new Date().toISOString();
  const cached=files.map(file=>({
   id:mod.id+"-"+String(file.id||file.name||"file"),
   modId:mod.id,providerId:String(mod.providerId||""),title:mod.title,game:mod.game||activeGame,source:mod.source,modUrl:mod.url,
   name:file.name||"Mod file",version:file.version||"",size:Number(file.size||0),
   downloadUrl:file.download?.status==="direct"&&/^https:\/\//i.test(file.download.url||"")?file.download.url:"",
   status:file.download?.status==="direct"&&/^https:\/\//i.test(file.download.url||"")?"direct":"provider_page",
   expiresAt:file.download?.expiresAt||null,checkedAt
  }));
  downloadCache=[...cached,...downloadCache.filter(old=>!cached.some(item=>item.id===old.id))].slice(0,150);
  localStorage.setItem("mmvr_download_cache_v1",JSON.stringify(downloadCache));
  $("detailFiles").innerHTML=files.length?'<div class="file-heading">AVAILABLE FILES</div>'+files.map(file=>{
   let href=mod.url,label="VIEW FILES";
   if(file.download?.status==="direct"&&file.download.url){
    try{if(new URL(file.download.url).protocol==="https:"){href=file.download.url;label="DOWNLOAD"}}catch{}
   }
   const size=file.size?formatBytes(file.size):"Size not provided";
   const flags=[file.primary?"PRIMARY FILE":"",file.category||""].filter(Boolean).join(" · ");
    return '<div class="file-row"><div><strong>'+escapeHTML(file.name||"Mod file")+'</strong><small>'+escapeHTML(file.version||"Version not listed")+' · '+size+' · '+(label==="DOWNLOAD"?"Direct provider link":"Provider download page")+(flags?" · "+escapeHTML(flags):"")+'</small></div><a class="details-button" href="'+escapeHTML(href)+'" target="_blank" rel="noopener noreferrer">'+label+'</a></div>';
  }).join(""):'<div class="file-loading">No file records were returned by this provider.</div>';
 }catch(error){if(currentDetail?.id===mod.id)$("detailFiles").innerHTML='<div class="file-loading">'+escapeHTML(error.message)+'</div>'}
}
async function refreshDownloadRecord(item){
  if(!item?.providerId)return showToast("Open this mod from Discover to refresh its files.");
  const button=document.querySelector('[data-download-refresh="'+CSS.escape(item.id)+'"]');
  if(button){button.disabled=true;button.textContent="CHECKING…"}
  try{
   const params=new URLSearchParams({game:item.game,source:item.source,id:item.providerId});
   const response=await fetch(apiUrl("/api/mod?")+params.toString(),{headers:providerHeaders(),signal:AbortSignal.timeout(18000)});
   const data=await response.json();
   if(!response.ok)throw new Error(data.error||"Could not refresh provider files.");
   const checkedAt=new Date().toISOString();
   const refreshed=(Array.isArray(data.files)?data.files:[]).map(file=>({
    id:item.modId+"-"+String(file.id||file.name||"file"),modId:item.modId,providerId:item.providerId,
    title:item.title,game:item.game,source:item.source,modUrl:item.modUrl,
    name:file.name||"Mod file",version:file.version||"",size:Number(file.size||0),
    downloadUrl:file.download?.status==="direct"&&/^https:\/\//i.test(file.download.url||"")?file.download.url:"",
    status:file.download?.status==="direct"&&/^https:\/\//i.test(file.download.url||"")?"direct":"provider_page",
    expiresAt:file.download?.expiresAt||null,checkedAt
   }));
   if(!refreshed.length)throw new Error("The provider returned no downloadable files.");
   downloadCache=[...refreshed,...downloadCache.filter(old=>old.modId!==item.modId)].slice(0,150);
   localStorage.setItem("mmvr_download_cache_v1",JSON.stringify(downloadCache));
   renderLibrary();showToast("Download links refreshed.");
  }catch(error){if(button){button.disabled=false;button.textContent="REFRESH"}showToast(error.message||"Refresh failed.")}
 }
 function formatBytes(value){if(!value)return "Size not provided";const units=["B","KB","MB","GB"];let n=value,i=0;while(n>=1024&&i<units.length-1){n/=1024;i++}return n.toFixed(i?1:0)+" "+units[i]}
function closeDetails(){$("detailModal").classList.add("hidden");document.body.style.overflow=""}
function openSource(mod){if(!mod?.url)return showToast("No source page is available for this entry.");const now=new Date().toISOString();history.unshift({id:mod.id,title:mod.title,game:activeGame,source:mod.source,url:mod.url,at:now});history=history.slice(0,80);localStorage.setItem("mmvr_history_v2",JSON.stringify(history));openExternalUrl(mod.url).catch(error=>showToast(error.message||"Could not open source page."))}
function renderLibrary(){
 const names={installed:["LOCAL LOADOUT","Installed mods","Track the mods you have installed in your local game folder."],saved:["SAVED LIBRARY","Saved mods","Your bookmarked mods for "+GAME[activeGame].name+"."],collections:["MOD ORGANIZATION","Collections","Group saved mods into separate loadouts and projects."],history:["YOUR ACTIVITY","Recently viewed","Source pages you've opened from this game workspace."],downloads:["DOWNLOAD CENTER","Download links","A central place for verified file links and download details."]};
 const [eyebrow,title,desc]=names[activePage];$("libraryEyebrow").textContent=eyebrow;$("libraryTitle").textContent=activeCollectionId&&activePage==="collections"?"Collection contents":title;$("libraryDescription").textContent=activeCollectionId&&activePage==="collections"?"Manage the saved mods inside this collection.":desc;
 $("libraryToolbar").classList.toggle("hidden",activePage!=="saved");$("installedSummary").classList.toggle("hidden",activePage!=="installed");$("collectionCreator").classList.toggle("hidden",activePage!=="collections");
 let html="";
 if(activePage==="installed"){
  const items=installedForGame(),duplicateIds=new Set(),keys=new Map();
  items.forEach(item=>{const key=String(item.providerId||item.title||"").toLowerCase().replace(/[^a-z0-9]/g,"");if(keys.has(key)){duplicateIds.add(item.id);duplicateIds.add(keys.get(key))}else keys.set(key,item.id)});
  $("installedSummary").innerHTML='<div class="installed-stat"><strong>'+items.length+'</strong><span>TRACKED INSTALLATIONS</span></div><div class="installed-stat"><strong>'+duplicateIds.size+'</strong><span>POSSIBLE DUPLICATES</span></div><div class="installed-stat"><strong>'+items.filter(x=>x.status==="disabled").length+'</strong><span>DISABLED RECORDS</span></div><p>Browser tracker only: it cannot yet read or change your Windows game folders.</p>';
  html=items.length?items.map(item=>'<div class="collection-item installed-item"><div class="collection-symbol">✓</div><div class="collection-mod-title"><strong>'+escapeHTML(item.title)+'</strong><small>'+escapeHTML(item.version||"Version not recorded")+' · Added '+new Date(item.installedAt).toLocaleDateString()+' · '+escapeHTML(item.installPath||"Folder not recorded")+'</small>'+(item.notes?'<small>'+escapeHTML(item.notes)+'</small>':'')+'</div><span class="install-status '+(item.status==="disabled"?"disabled":"active")+'">'+(item.status==="disabled"?"DISABLED":"TRACKED")+'</span>'+(duplicateIds.has(item.id)?'<span class="duplicate-flag">POSSIBLE DUPLICATE</span>':'')+'<button class="details-button" data-install-toggle="'+escapeHTML(item.id)+'">'+(item.status==="disabled"?"ENABLE":"DISABLE")+'</button><button class="details-button" data-install-edit="'+escapeHTML(item.id)+'">EDIT</button><button class="details-button" data-install-remove="'+escapeHTML(item.id)+'">REMOVE RECORD</button></div>').join(""):'<div class="empty-state"><strong>No installed mods tracked</strong><p>Open a mod details panel and choose Track installation after installing it in your game.</p></div>';
 }else if(activePage==="saved"){
  $("installedSummary").innerHTML="";
  const items=saved();if(!items.length)html='<div class="empty-state"><strong>Your saved library is empty</strong><p>Save mods from Discover. Each game keeps its own independent saved list.</p></div>';else html=items.map(m=>cardHTML(m,{selectable:true})).join("");
 }else if(activePage==="history"){
  const items=history.filter(x=>x.game===activeGame);html=items.length?items.map(x=>'<div class="collection-item"><div class="collection-symbol">↗</div><div><strong>'+escapeHTML(x.title)+'</strong><small>'+(x.source==="nexus"?"Nexus Mods":"mod.io")+' · '+new Date(x.at).toLocaleString()+'</small></div><button class="details-button" data-history-open="'+escapeHTML(x.id)+'">OPEN SOURCE</button></div>').join(""):'<div class="empty-state"><strong>Nothing viewed yet</strong><p>Open a source page from a mod details panel to see it here.</p></div>';
 }else if(activePage==="collections"){
  const list=collections[activeGame]||[];
  if(activeCollectionId){
   const collection=list.find(x=>x.id===activeCollectionId);if(!collection){activeCollectionId=null;return renderLibrary()}
   const members=saved().filter(m=>collection.ids.includes(m.id));
   html='<div class="collection-toolbar"><button class="button button-ghost button-small" id="backCollections">← All collections</button><span>'+members.length+' saved mod(s)</span></div>';
   html+=members.length?members.map(m=>'<div class="collection-item"><div class="collection-symbol">▣</div><div class="collection-mod-title"><strong>'+escapeHTML(m.title)+'</strong><small>'+(m.source==="nexus"?"Nexus Mods":"mod.io")+' · '+escapeHTML(m.category)+'</small></div><button class="details-button" data-collection-remove="'+escapeHTML(m.id)+'">REMOVE</button><button class="details-button" data-collection-detail="'+escapeHTML(m.id)+'">DETAILS</button></div>').join(""):'<div class="empty-state"><strong>This collection is empty</strong><p>Save mods, then select them in Saved mods and add them to this collection.</p></div>';
  }else{
   html=list.length?list.map(c=>'<div class="collection-item"><div class="collection-symbol">≡</div><div class="collection-mod-title"><strong>'+escapeHTML(c.name)+'</strong><small>'+c.ids.length+' mod(s) · '+GAME[activeGame].name+'</small></div><button class="details-button" data-collection-view="'+escapeHTML(c.id)+'">OPEN</button><button class="details-button" data-collection-delete="'+escapeHTML(c.id)+'">DELETE</button></div>').join(""):'<div class="empty-state"><strong>No collections created</strong><p>Create a collection below, then add saved mods from your library.</p></div>';
  }
 }else if(activePage==="downloads"){
  const items=downloadCache.filter(item=>item.game===activeGame);
  html=items.length?items.map(item=>'<div class="collection-item download-item"><div class="collection-symbol">↓</div><div class="collection-mod-title"><strong>'+escapeHTML(item.name)+'</strong><small>'+escapeHTML(item.title)+' · '+escapeHTML(item.version||"Version not listed")+' · '+(item.size?formatBytes(item.size):"Size not provided")+' · '+(item.status==="direct"?"Direct link":"Provider page")+' · Checked '+new Date(item.checkedAt).toLocaleString()+'</small></div><button class="details-button" data-download-open="'+escapeHTML(item.id)+'">'+(item.status==="direct"?"DOWNLOAD":"OPEN PAGE")+'</button><button class="details-button" data-download-refresh="'+escapeHTML(item.id)+'">REFRESH</button><button class="details-button" data-download-remove="'+escapeHTML(item.id)+'">REMOVE</button></div>').join(""):'<div class="empty-state"><strong>No file records saved yet</strong><p>Open a live mod details panel. MMVR will remember the file names and provider download options returned by the source.</p></div>';
 }else{html='<div class="empty-state"><strong>Download center unavailable</strong><p>Open a live mod details panel to load provider file records.</p></div>'}
 $("libraryContent").innerHTML=html;bindModActions();
 document.querySelectorAll("[data-select]").forEach(c=>c.onchange=()=>{c.checked?selectedIds.add(c.dataset.select):selectedIds.delete(c.dataset.select);updateSelectionInfo()});
 document.querySelectorAll("[data-history-open]").forEach(b=>b.onclick=()=>{const x=history.find(h=>h.id===b.dataset.historyOpen&&h.game===activeGame);if(x)window.open(x.url,"_blank","noopener,noreferrer")});
 document.querySelectorAll("[data-collection-view]").forEach(b=>b.onclick=()=>{activeCollectionId=b.dataset.collectionView;renderLibrary()});
 document.querySelectorAll("[data-collection-delete]").forEach(b=>b.onclick=()=>{if(!confirm("Delete this collection? Saved mods will not be deleted."))return;collections[activeGame]=collections[activeGame].filter(x=>x.id!==b.dataset.collectionDelete);localStorage.setItem("mmvr_collections_v2",JSON.stringify(collections));renderLibrary();showToast("Collection deleted")});
 document.querySelectorAll("[data-collection-remove]").forEach(b=>b.onclick=()=>{const c=collections[activeGame].find(x=>x.id===activeCollectionId);if(c)c.ids=c.ids.filter(id=>id!==b.dataset.collectionRemove);localStorage.setItem("mmvr_collections_v2",JSON.stringify(collections));renderLibrary();showToast("Removed from collection")});
 document.querySelectorAll("[data-collection-detail]").forEach(b=>b.onclick=()=>openDetails(b.dataset.collectionDetail));
 document.querySelectorAll("[data-download-open]").forEach(button=>button.onclick=()=>{
  const item=downloadCache.find(entry=>entry.id===button.dataset.downloadOpen);if(!item)return;
  const expired=item.expiresAt&&new Date(item.expiresAt).getTime()<Date.now();
  const target=item.status==="direct"&&!expired?item.downloadUrl:item.modUrl;
  if(!target)return showToast("No usable download link. Open the mod details again to refresh it.");
  window.open(target,"_blank","noopener,noreferrer");
  if(expired)showToast("The direct link expired; opened the provider page instead.");
 });
 document.querySelectorAll("[data-download-refresh]").forEach(button=>button.onclick=()=>{const item=downloadCache.find(entry=>entry.id===button.dataset.downloadRefresh);if(item)refreshDownloadRecord(item)});
  document.querySelectorAll("[data-download-remove]").forEach(button=>button.onclick=()=>{
  downloadCache=downloadCache.filter(entry=>entry.id!==button.dataset.downloadRemove);
  localStorage.setItem("mmvr_download_cache_v1",JSON.stringify(downloadCache));renderLibrary();
 });
 document.querySelectorAll("[data-install-toggle]").forEach(b=>b.onclick=()=>{const item=installedForGame().find(x=>x.id===b.dataset.installToggle);if(item){item.status=item.status==="disabled"?"tracked":"disabled";saveInstalled();renderLibrary()}});
 document.querySelectorAll("[data-install-remove]").forEach(b=>b.onclick=()=>{if(!confirm("Remove this installation record? This does not uninstall or delete game files."))return;installedMods[activeGame]=installedForGame().filter(x=>x.id!==b.dataset.installRemove);saveInstalled();renderLibrary()});
 document.querySelectorAll("[data-install-edit]").forEach(b=>b.onclick=()=>{const item=installedForGame().find(x=>x.id===b.dataset.installEdit);if(item)editInstallation(item)});
 const back=$("backCollections");if(back)back.onclick=()=>{activeCollectionId=null;renderLibrary()};
 updateSelectionInfo();
}function updateSelectionInfo(){$("selectionInfo").textContent=selectedIds.size+" selected";const select=$("targetCollection");if(select){const current=select.value;select.innerHTML='<option value="">Choose collection…</option>'+(collections[activeGame]||[]).map(c=>'<option value="'+escapeHTML(c.id)+'">'+escapeHTML(c.name)+'</option>').join("");if(current)select.value=current}const add=$("addToCollection");if(add)add.disabled=selectedIds.size===0||!(collections[activeGame]||[]).length}
function renderCurrent(){if(activePage==="discover")renderDiscover();else renderLibrary();updateStats()}
async function loadProviderHealth(){try{const r=await fetch(apiUrl("/api/health?game=")+encodeURIComponent(activeGame),{headers:providerHeaders(),signal:AbortSignal.timeout(10000)});if(!r.ok)throw new Error("Provider status unavailable.");const d=await r.json();liveEnabled=Boolean(d.providers?.nexus?.configured||d.providers?.modio?.configured);if(liveEnabled)await runLiveSearch();else renderDiscover()}catch(e){liveEnabled=false;providerErrors={api:e.name==="TimeoutError"?"Provider status check timed out.":"Could not reach the MMVR API."};renderDiscover()}}
async function runLiveSearch(){
 if(!liveEnabled)return;
 const serial=++requestSerial;
 const p=new URLSearchParams({game:activeGame,q:searchTerm,source:activeSource,limit:"100"});
 const cacheKey=p.toString();
 const cached=searchCache.get(cacheKey);
 if(cached&&Date.now()-cached.at<SEARCH_CACHE_TTL){liveMods=cached.results;providerErrors={...cached.errors};renderDiscover();return}
 try{
  const r=await fetch(apiUrl("/api/search?")+cacheKey,{headers:providerHeaders(),signal:AbortSignal.timeout(15000)});
  let d;try{d=await r.json()}catch{throw new Error("The MMVR API returned an unreadable response.")}
  if(serial!==requestSerial)return;
  if(!r.ok)throw new Error(d.error||"Search request failed (HTTP "+r.status+").");
  liveMods=Array.isArray(d.results)?d.results:[];
  providerErrors=d.errors||{};
  if(liveMods.length===0){
   liveEnabled=false;
   liveMods=null;
   providerErrors={...providerErrors,api:providerErrors.api||"The live provider returned no listings. Showing the clearly labeled preview catalogue instead."};
   renderDiscover();
   return;
  }
  searchCache.set(cacheKey,{at:Date.now(),results:liveMods,errors:providerErrors});
  if(searchCache.size>30){const oldest=searchCache.keys().next().value;searchCache.delete(oldest)}
  renderDiscover();
 }catch(e){
  if(serial!==requestSerial)return;
  liveMods=null;liveEnabled=false;providerErrors={api:e.name==="TimeoutError"?"The provider request timed out. Showing the preview catalogue while the live source is unavailable.":e.message+" Showing the preview catalogue while the live source is unavailable."};renderDiscover();
 }
}
function scheduleLiveSearch(){clearTimeout(searchTimer);if(liveEnabled)searchTimer=setTimeout(runLiveSearch,450)}
async function downloadSavedMods(selectedOnly=false){
 const all=saved();
 const list=selectedOnly?all.filter(m=>selectedIds.has(m.id)):all;
 if(!list.length)return showToast(selectedOnly?"Select at least one saved mod first.":"Your saved library is empty.");
 if(list.length>5&&!confirm("Prepare downloads for "+list.length+" saved mods? Your browser may open one tab per mod."))return;
 const desktop=Boolean(desktopInvoke());
 const reservedTabs=desktop?[]:list.map(()=>window.open("about:blank","_blank"));
 const button=$(selectedOnly?"downloadSelected":"downloadAll");
 const original=button?.textContent;
 if(button){button.disabled=true;button.textContent="PREPARING…"}
 let direct=0,fallback=0,failed=0;
 try{
  for(let i=0;i<list.length;i++){
   const mod=list[i];
   try{
    const params=new URLSearchParams({game:mod.game||activeGame,source:mod.source,id:String(mod.providerId||"")});
    if(!mod.providerId)throw new Error("Missing provider ID");
    let file=null;
    if(mod.providerId&&["nexus","modio"].includes(mod.source)){
     try{
      const response=await fetch(apiUrl("/api/mod?")+params.toString(),{headers:providerHeaders(),signal:AbortSignal.timeout(18000)});
      const data=await response.json();
      if(response.ok){
       const files=Array.isArray(data.files)?data.files:[];
       file=files.find(x=>x.primary&&x.download?.status==="direct"&&/^https:\/\//i.test(x.download.url||""))
        ||files.find(x=>x.download?.status==="direct"&&/^https:\/\//i.test(x.download.url||""));
      }
     }catch(error){console.warn("MMVR provider file lookup; opening source page instead:",mod.title,error)}
    }
    const target=file?.download?.url||mod.url;
    if(!target)throw new Error("No download or source URL");
    if(desktop)await openExternalUrl(target);
    else if(reservedTabs[i]&&!reservedTabs[i].closed)reservedTabs[i].location.replace(target);
    else await openExternalUrl(target);
    if(file)direct++;else fallback++;
   }catch(error){if(reservedTabs[i]&&!reservedTabs[i].closed)reservedTabs[i].close();failed++;console.warn("MMVR batch download:",mod.title,error)}
   if(i<list.length-1)await new Promise(resolve=>setTimeout(resolve,650));
  }
  showToast("Batch finished: "+direct+" direct download(s), "+fallback+" provider page(s), "+failed+" failed.");
 }finally{if(button){button.disabled=false;button.textContent=original|| (selectedOnly?"Download selected":"Download all")}}
}
function bulkOpen(){const list=saved().filter(m=>selectedIds.size===0||selectedIds.has(m.id));if(!list.length)return showToast("There are no saved mod links to open.");if(list.length>1&&!confirm("Open "+list.length+" source pages in separate tabs? Your browser may block multiple pop-ups."))return;let opened=0;list.forEach((m,i)=>setTimeout(()=>{const w=window.open(m.url,"_blank","noopener,noreferrer");if(w)opened++},i*220));showToast("Opening "+list.length+" saved source pages")}
function exportLibrary(){
 const payload={format:"MMVR_LIBRARY_BACKUP",version:1,exportedAt:new Date().toISOString(),installed:installedMods,saved:{bas:readObj("mmvr_saved_bas",[]),bonelab:readObj("mmvr_saved_bonelab",[])},collections:readObj("mmvr_collections_v2",{}),history:readObj("mmvr_history_v2",[]),downloads:readObj("mmvr_download_cache_v1",[]).map(item=>({...item,downloadUrl:"",status:"provider_page"}))};
 const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});
 const url=URL.createObjectURL(blob);const link=document.createElement("a");
 link.href=url;link.download="mmvr-library-backup-"+new Date().toISOString().slice(0,10)+".json";
 document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 showToast("Library backup exported. Provider credentials were not included.");
}
function importLibraryFile(file){
 if(!file)return;
 const reader=new FileReader();
 reader.onload=()=>{
  try{
   const data=JSON.parse(String(reader.result||""));
   if(data.format!=="MMVR_LIBRARY_BACKUP"||data.version!==1||!data.saved||typeof data.saved!=="object")throw new Error("This is not a supported MMVR backup.");
   for(const game of ["bas","bonelab"]){
    const oldInstalled=Array.isArray(installedMods[game])?installedMods[game]:[],newInstalled=Array.isArray(data.installed?.[game])?data.installed[game]:[],byInstallId=new Map(oldInstalled.map(x=>[x.id,x]));newInstalled.filter(x=>x&&typeof x.id==="string"&&typeof x.title==="string").forEach(x=>byInstallId.set(x.id,x));installedMods[game]=[...byInstallId.values()];
    const existing=readObj("mmvr_saved_"+game,[]),incoming=Array.isArray(data.saved[game])?data.saved[game]:[];
    const merged=new Map(existing.filter(x=>x&&x.id).map(x=>[x.id,x]));
    incoming.filter(x=>x&&typeof x.id==="string"&&typeof x.title==="string").forEach(x=>merged.set(x.id,x));
    localStorage.setItem("mmvr_saved_"+game,JSON.stringify([...merged.values()]));
   }
   const currentCollections=readObj("mmvr_collections_v2",{});
   for(const game of ["bas","bonelab"]){
    const current=Array.isArray(currentCollections[game])?currentCollections[game]:[];
    const incoming=Array.isArray(data.collections?.[game])?data.collections[game]:[];
    const byId=new Map(current.filter(x=>x&&x.id).map(x=>[x.id,x]));
    incoming.filter(x=>x&&typeof x.id==="string"&&typeof x.name==="string").forEach(x=>{const old=byId.get(x.id);byId.set(x.id,old?{...old,ids:[...new Set([...(old.ids||[]),...(x.ids||[])])]}:x)});
    currentCollections[game]=[...byId.values()];
   }
   localStorage.setItem("mmvr_collections_v2",JSON.stringify(currentCollections));saveInstalled();
   const oldHistory=readObj("mmvr_history_v2",[]),newHistory=Array.isArray(data.history)?data.history:[];
   const historyMap=new Map([...oldHistory,...newHistory].filter(x=>x&&x.id&&x.at).map(x=>[x.id+"|"+x.at,x]));
   localStorage.setItem("mmvr_history_v2",JSON.stringify([...historyMap.values()].sort((a,b)=>String(b.at).localeCompare(String(a.at))).slice(0,100)));
   const oldDownloads=readObj("mmvr_download_cache_v1",[]),newDownloads=Array.isArray(data.downloads)?data.downloads:[];
   const downloadMap=new Map(oldDownloads.filter(x=>x&&x.id).map(x=>[x.id,x]));
   newDownloads.filter(x=>x&&typeof x.id==="string").forEach(x=>downloadMap.set(x.id,{...x,downloadUrl:"",status:"provider_page"}));
   localStorage.setItem("mmvr_download_cache_v1",JSON.stringify([...downloadMap.values()].slice(0,150)));
   collections=readObj("mmvr_collections_v2",{});history=readObj("mmvr_history_v2",[]);downloadCache=readObj("mmvr_download_cache_v1",[]);
   selectedIds.clear();renderCurrent();showToast("Backup imported and merged with this library.");
  }catch(error){showToast(error.message||"Could not import this backup.")}
 };
 reader.onerror=()=>showToast("Could not read the selected backup file.");
 reader.readAsText(file);
}
async function inspectDesktopArchive(){
 const invoke=desktopInvoke(),path=$("archivePathInput").value.trim(),output=$("archiveInspectionResults");
 if(!invoke)return showToast("ZIP inspection is available in the Windows desktop app.");
 if(!path)return showToast("Enter the full path to a ZIP file first.");
 const button=$("inspectArchive"),original=button.textContent;
 button.disabled=true;button.textContent="INSPECTING…";output.textContent="Inspecting archive safely…";
 try{
  const result=await invoke("inspect_mod_archive",{path});
  const entries=result.entries||[],warnings=result.warnings||[];
  output.innerHTML='<div class="scan-result-head"><strong>'+escapeHTML(String(result.entryCount||entries.length))+' safe entries · '+formatBytes(result.totalUncompressedBytes||0)+'</strong><small>'+escapeHTML(result.archivePath||path)+'</small></div>'+
   (warnings.length?'<div class="scan-warning">'+warnings.map(w=>'<small>'+escapeHTML(w)+'</small>').join("")+'</div>':'<div class="scan-safe">No archive warnings.</div>')+
   entries.slice(0,250).map(entry=>'<div class="scan-entry"><span>'+(entry.isDirectory?"📁":"📄")+'</span><strong>'+escapeHTML(entry.path)+'<small>'+formatBytes(entry.sizeBytes||0)+(entry.compressedBytes!=null?" · compressed "+formatBytes(entry.compressedBytes):"")+'</small></strong></div>').join("")+
   (entries.length>250?'<div class="scan-safe">Showing first 250 entries.</div>':"");
 }catch(error){output.textContent="Inspection failed: "+String(error);showToast("ZIP inspection failed.")}
 finally{button.disabled=false;button.textContent=original||"Inspect ZIP"}
}
function recordSearch(q){if(!q.trim())return;const item={q,game:activeGame,at:new Date().toISOString()};const arr=readObj("mmvr_searches_v2",[]);if(arr[0]?.q!==q||arr[0]?.game!==activeGame)arr.unshift(item);localStorage.setItem("mmvr_searches_v2",JSON.stringify(arr.slice(0,30)))}
function renderSuggestions(){const box=$("suggestions");const q=searchTerm.trim();if(q.length<2){box.classList.add("hidden");return}const hints=[q,...(synonyms[normalize(q)]||[])].slice(0,5);box.innerHTML=hints.map(x=>'<button class="suggestion" data-suggest="'+escapeHTML(x)+'">Search for <b>'+escapeHTML(x)+'</b></button>').join("");box.classList.remove("hidden");box.querySelectorAll("[data-suggest]").forEach(b=>b.onclick=()=>{$("globalSearch").value=b.dataset.suggest;searchTerm=b.dataset.suggest;box.classList.add("hidden");recordSearch(searchTerm);setPage("discover");renderDiscover()})}
document.querySelectorAll("[data-game]").forEach(b=>b.addEventListener("click",()=>setGame(b.dataset.game)));document.querySelectorAll("[data-page]").forEach(b=>b.addEventListener("click",()=>setPage(b.dataset.page)));document.querySelectorAll("[data-source]").forEach(b=>b.addEventListener("click",()=>{activeSource=b.dataset.source;visibleResultLimit=60;document.querySelectorAll("[data-source]").forEach(x=>x.classList.toggle("active",x===b));if(liveEnabled)runLiveSearch();else renderDiscover()}));
$("globalSearch").addEventListener("input",e=>{visibleResultLimit=60;searchTerm=e.target.value;renderSuggestions();if(activePage!=="discover")setPage("discover");renderDiscover();scheduleLiveSearch()});$("globalSearch").addEventListener("keydown",e=>{if(e.key==="Enter"){recordSearch(searchTerm);$("suggestions").classList.add("hidden");renderDiscover()}if(e.key==="Escape")$("suggestions").classList.add("hidden")});document.addEventListener("click",e=>{if(!e.target.closest(".global-search-wrap"))$("suggestions").classList.add("hidden")});document.addEventListener("keydown",e=>{if(e.key==="/"&&document.activeElement.tagName!=="INPUT"&&document.activeElement.tagName!=="TEXTAREA"){e.preventDefault();$("globalSearch").focus()}if(e.key==="Escape"){closeDetails();closeSettings()}});
["categoryFilter","sortFilter","matchFilter","savedOnly","gameVersionFilter","targetVersionFilter","compatibilityFilter","minimumDownloadsFilter"].forEach(id=>$(id).addEventListener("change",()=>{visibleResultLimit=60;renderDiscover()}));
$("directDownloadFilter").addEventListener("change",()=>{visibleResultLimit=60;renderDiscover()});$("creatorFilter").addEventListener("input",()=>{visibleResultLimit=60;renderDiscover()});
$("showMoreResults").onclick=()=>{visibleResultLimit+=40;renderDiscover()};$("clearFilters").onclick=()=>{activeSource="all";$("categoryFilter").value="all";$("sortFilter").value="relevance";$("matchFilter").value="0";$("minimumDownloadsFilter").value="0";$("creatorFilter").value="";$("directDownloadFilter").checked=false;visibleResultLimit=60;$("savedOnly").checked=false;$("gameVersionFilter").value="all";$("targetVersionFilter").value="none";$("compatibilityFilter").value="all";document.querySelectorAll("[data-source]").forEach(b=>b.classList.toggle("active",b.dataset.source==="all"));renderDiscover()};$("heroBrowse").onclick=()=>{$("globalSearch").focus();window.scrollTo({top:0,behavior:"smooth"})};$("heroSaved").onclick=()=>setPage("saved");$("selectAll").onclick=()=>{saved().forEach(m=>selectedIds.add(m.id));renderLibrary()};$("clearSelection").onclick=()=>{selectedIds.clear();renderLibrary()};$("openSelected").onclick=bulkOpen;$("downloadSelected").onclick=()=>downloadSavedMods(true);$("downloadAll").onclick=()=>downloadSavedMods(false);$("addSavedLinks").onclick=addSavedLinks;$("createCollection").onclick=()=>{const name=$("collectionName").value.trim();if(!name)return showToast("Enter a collection name first.");collections[activeGame]=collections[activeGame]||[];if(collections[activeGame].some(c=>c.name.toLowerCase()===name.toLowerCase()))return showToast("A collection with that name already exists.");collections[activeGame].push({id:"col-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,7),name,ids:[]});localStorage.setItem("mmvr_collections_v2",JSON.stringify(collections));$("collectionName").value="";renderLibrary();showToast("Collection created")};$("addToCollection").onclick=()=>{const id=$("targetCollection").value;if(!id)return showToast("Choose a collection first.");const c=(collections[activeGame]||[]).find(x=>x.id===id);if(!c)return;const valid=new Set(saved().map(m=>m.id));const additions=[...selectedIds].filter(x=>valid.has(x)&&!c.ids.includes(x));c.ids.push(...additions);localStorage.setItem("mmvr_collections_v2",JSON.stringify(collections));selectedIds.clear();showToast(additions.length+" mod(s) added to collection");renderLibrary()};$("exportLibrary").onclick=exportLibrary;$("importLibrary").onclick=()=>$("importLibraryFile").click();$("importLibraryFile").onchange=e=>{importLibraryFile(e.target.files?.[0]);e.target.value=""};$("settingsButton").onclick=openSettings;$("settingsSave").onclick=saveSettings;$("settingsClear").onclick=clearSettings;$("settingsCancel").onclick=closeSettings;$("settingsClose").onclick=closeSettings;document.querySelectorAll("[data-close-settings]").forEach(b=>b.onclick=closeSettings);document.querySelectorAll("[data-close-modal]").forEach(b=>b.onclick=closeDetails);$("detailModal").addEventListener("click",e=>{if(e.target.classList.contains("modal-backdrop"))closeDetails()});document.addEventListener("keydown",e=>{if(e.key==="Enter"&&document.activeElement===$("collectionName"))$("createCollection").click()});
document.querySelectorAll("[data-theme-choice]").forEach(button=>button.addEventListener("click",()=>applyTheme(button.dataset.themeChoice,true)));
$("detectGames").onclick=detectDesktopGames;$("scanModFolder").onclick=scanDesktopMods;$("inspectArchive").onclick=inspectDesktopArchive;checkDesktopRuntime();
applyTheme(localStorage.getItem(THEME_KEY)||"purple");
setGame("bas");