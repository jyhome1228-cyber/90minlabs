/* 90MIN LABS · Four-league club map (2026/27). Static catalog + Leaflet, no live geocoding.
 * Coordinates tagged city-approx must not be presented as precise stadium locations.
 * Favorites share the existing MY CLUB localStorage key; no account sync is implied.
 */
(function(root){
"use strict";
const $=id=>document.getElementById(id);
const FAVORITES_KEY="90minlabs.myteams.v1",FAVORITE_LIMIT=18;
const teamCollator=new Intl.Collator("ko",{numeric:true,sensitivity:"base"});
let searchTimer=0,travelTimer=0,travelSequence=0;
let rosterOpen=false,pendingMarkers=null,viewportFrame=0,regionData=null,hotspotKey=null;
const isTraveling=()=>workspace().dataset.traveling==="true";
const reducedMotion=()=>Boolean(root.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
const workspace=()=>$("clubMapCanvas").closest(".map-workspace");
const nationNames={GB:"United Kingdom",ES:"Spain",IT:"Italy",DE:"Germany"};
const countryCenters={all:{center:[46.2,3.4],zoom:5},GB:{center:[53.0,-1.8],zoom:6},ES:{center:[40.5,-3.3],zoom:6},IT:{center:[42.5,12.6],zoom:6},DE:{center:[51.0,10.2],zoom:6}};
const countries={GB:"잉글랜드",ES:"스페인",IT:"이탈리아",DE:"독일"};
const params=new URLSearchParams(root.location.search);
const state={country:countryCenters[params.get("country")]?params.get("country"):"all",
 division:["1","2"].includes(params.get("division"))?Number(params.get("division")):"all",
 cityKey:params.get("city")||null,
 query:"",favoritesOnly:params.get("favorites")==="1",clubs:[],leagues:new Map(),selectedId:params.get("club")||null,
 map:null,markerLayer:null,pointLayer:null,leaderLayer:null,regionLayer:null,worldCityLabels:null,geoLayer:null,countryLayer:null,countryLabels:null,markers:new Map(),followers:[],storageInvalid:false,ready:false,loading:false};
const simplify=value=>String(value||"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase().replace(/[^\p{L}\p{N}]/gu,"");
const usableCoord=club=>Number.isFinite(club.lat)&&Number.isFinite(club.lng)&&Math.abs(club.lat)<=90&&Math.abs(club.lng)<=180;
const clubName=club=>club?.nameKo||club?.name||"";
const mapCity=club=>[club?.cityKo,club?.city].filter(Boolean).join(" · ");
const isFav=club=>state.followers.includes(club.legacyKey);
function scopeCountry(club){return state.leagues.get(club.league)?.country||club.countryCode;}
function leagueName(club){return state.leagues.get(club.league)?.nameKo||club.league||"";}
function normalizeFollowed(){
 try{
  const raw=root.localStorage.getItem(FAVORITES_KEY);
  if(!raw){state.followers=[];state.storageInvalid=false;return;}
  const x=JSON.parse(raw);
  if(x?.version!==1||!Array.isArray(x.teams)||x.teams.some(t=>typeof t!=="string"||t.length>140))throw Error("Invalid saved MY CLUB records");
  state.followers=[...new Set(x.teams)].slice(0,FAVORITE_LIMIT);
  state.storageInvalid=false;
 }catch(e){
  state.storageInvalid=true;
  $("clubMapStatus").textContent="MY CLUB 저장 기록을 읽을 수 없어 저장을 차단했습니다.";
 }
}
function updateFavorite(club){
 if(state.storageInvalid){$("clubMapStatus").textContent="저장된 기록이 손상되어 기존 데이터를 변경하지 않았습니다.";return;}
 const before=state.followers.slice(),present=isFav(club);
 if(!present&&state.followers.length>=FAVORITE_LIMIT){
  $("clubMapStatus").textContent="관심팀은 최대 "+FAVORITE_LIMIT+"개까지 등록할 수 있습니다.";return;
 }
 const next=present?before.filter(k=>k!==club.legacyKey):[...before,club.legacyKey];
 try{
  root.localStorage.setItem(FAVORITES_KEY,JSON.stringify({version:1,teams:next}));
  state.followers=next;
  renderFiltered({keepView:true});
  $("clubMapStatus").textContent=present?"관심팀을 해제했습니다.":"MY CLUB에 저장했습니다. 같은 브라우저에서 유지됩니다.";
 }catch(e){
  state.followers=before;
  $("clubMapStatus").textContent="MY CLUB 저장에 실패했습니다. 기존 저장값을 유지합니다.";
 }
}
function profileUrl(club){
 return "team.html?team="+encodeURIComponent(club.name)+"&league="+encodeURIComponent(club.league);
}
function updateUrl(){
 try{
  const url=new URL(root.location.href);
  for(const name of ["country","division","favorites","club","city"])url.searchParams.delete(name);
  if(state.country!=="all")url.searchParams.set("country",state.country);
  if(state.division!=="all")url.searchParams.set("division",String(state.division));
  if(state.favoritesOnly)url.searchParams.set("favorites","1");
  if(state.cityKey&&state.country!=="all")url.searchParams.set("city",state.cityKey);
  if(state.selectedId)url.searchParams.set("club",state.selectedId);
  root.history.replaceState(null,"",url.pathname+url.search+url.hash);
 }catch(e){}
}
function refreshControls(){
 root.document.querySelectorAll("[data-map-country]").forEach(b=>{
  const active=b.dataset.mapCountry===state.country;b.classList.toggle("is-active",active);b.setAttribute("aria-pressed",String(active));
 });
 root.document.querySelectorAll("[data-map-division]").forEach(b=>{
  const active=b.dataset.mapDivision===String(state.division);b.classList.toggle("is-active",active);b.setAttribute("aria-pressed",String(active));
 });
 $("clubMapFavoritesOnly").checked=state.favoritesOnly;
}
function filterClubs(){
 const q=simplify(state.query),order=new Map([...state.leagues.keys()].map((key,index)=>[key,index]));
 return state.clubs.filter(c=>{
  if(state.country!=="all"&&scopeCountry(c)!==state.country)return false;
  if(state.division!=="all"&&c.division!==state.division)return false;
  if(state.favoritesOnly&&!isFav(c))return false;
  if(!q)return true;
  return [c.name,c.nameKo,c.city,c.cityKo,c.stadium,leagueName(c)].some(v=>simplify(v).includes(q));
 }).sort((a,b)=>(order.get(a.league)??99)-(order.get(b.league)??99)||teamCollator.compare(clubName(a),clubName(b)));
}
function cityKeyFor(club){return scopeCountry(club)+":"+simplify(club.city||club.cityKo);}
function currentStep(){
 if(state.query||state.favoritesOnly)return "club";
 if(state.country==="all")return "country";
 return state.cityKey?"club":"city";
}
function cityGroups(clubs){
 const groups=new Map();
 for(const club of clubs){
  const key=cityKeyFor(club);
  if(!groups.has(key))groups.set(key,{key,name:club.cityKo||club.city,nameEn:club.city||"",clubs:[],lat:0,lng:0});
  const item=groups.get(key);item.clubs.push(club);item.lat+=club.lat;item.lng+=club.lng;
 }
 for(const item of groups.values()){
  item.lat/=item.clubs.length;item.lng/=item.clubs.length;
 }
 return [...groups.values()].sort((a,b)=>b.clubs.length-a.clubs.length||teamCollator.compare(a.name,b.name));
}
function syncDrawer(){
 const show=currentStep()!=="country"&&(rosterOpen||Boolean(state.selectedId));
 const frame=workspace(),profile=Boolean(state.selectedId)&&currentStep()!=="country",wasOpen=frame.dataset.profile==="open";
 frame.dataset.drawer=show?"open":"closed";
 frame.dataset.profile=profile?"open":"closed";
 $("clubMapSidebar")?.setAttribute("aria-label",profile?"구단 프로필":"국가·도시·구단 탐색 목록");
 if(profile!==wasOpen){
  if(!profile)root.AtlasClubProfile?.clear();
  if(state.map){state.map.invalidateSize({animate:false,pan:true});scheduleViewportLayout();}
 }
 const button=$("clubMapRoster");
 if(button){button.hidden=currentStep()==="country"||profile;button.setAttribute("aria-expanded",String(show));button.setAttribute("aria-label",show?"구단 목록 닫기":"구단 목록");button.title=show?"구단 목록 닫기":"구단 목록";}
}
// Coalesce viewport work. Never lay out markers while Leaflet is animating.
function scheduleViewportLayout(){
 if(!state.map||isTraveling()||viewportFrame)return;
 const run=()=>{viewportFrame=0;if(!isTraveling()){layoutAtlasPoints();renderWorldCityLabels();}};
 if(root.requestAnimationFrame)viewportFrame=root.requestAnimationFrame(run);else run();
}
function frameStats(samples,duration){
 const sorted=[...samples].sort((a,b)=>a-b),sum=samples.reduce((a,b)=>a+b,0);
 return {durationMs:Math.round(duration),frames:samples.length,estimatedFps:sum?Math.round(samples.length*1000/sum):null,p95Ms:sorted.length?Math.round(sorted[Math.ceil(sorted.length*.95)-1]*10)/10:null,over32ms:samples.filter(v=>v>32).length};
}
let probe=null,lastFrameStats=null;
function startFrameProbe(token){
 if(params.get("atlasPerf")!=="1"||!root.requestAnimationFrame)return;
 if(probe){probe.token=token;return;}
 const start=root.performance.now(),active={token,start,last:start,samples:[],id:0};probe=active;
 const tick=now=>{if(probe!==active)return;if(active.last!==null)active.samples.push(now-active.last);active.last=now;active.id=root.requestAnimationFrame(tick);};
 active.id=root.requestAnimationFrame(tick);
}
function stopFrameProbe(token){
 const active=probe;if(!active||active.token!==token)return;
 const finish=()=>{if(probe!==active)return;root.cancelAnimationFrame?.(active.id);probe=null;lastFrameStats=frameStats(active.samples,root.performance.now()-active.start);root.console?.info("[Atlas frame timing]",lastFrameStats);};
 // Include arrival and layout, not only the camera motion.
 root.requestAnimationFrame(()=>root.requestAnimationFrame(finish));
}
root.AtlasMapPerformance=Object.freeze({last:()=>lastFrameStats});
function finishTravel(token){
 if(token!==travelSequence)return;
 clearTimeout(travelTimer);
 workspace().dataset.traveling="false";
 if(regionData)attachRegions();
 if(pendingMarkers){const filtered=pendingMarkers;pendingMarkers=null;updateMarkers(filtered);}
 scheduleViewportLayout();
 stopFrameProbe(token);
}
function beginTravel(){
 clearTimeout(travelTimer);
 const token=++travelSequence;
 if(reducedMotion()||!state.map){workspace().dataset.traveling="false";return token;}
 workspace().dataset.traveling="true";
 if(viewportFrame){root.cancelAnimationFrame?.(viewportFrame);viewportFrame=0;}
 startFrameProbe(token);
 travelTimer=setTimeout(()=>finishTravel(token),1500);
 return token;
}
function trackCamera(after){
 const token=beginTravel();
 let finished=false;
 const complete=()=>{
  state.map?.off("moveend",complete);
  if(finished||token!==travelSequence)return;
  finished=true;
  finishTravel(token);
  if(after)after();
 };
 if(reducedMotion())return complete;
 state.map.once("moveend",complete);
 clearTimeout(travelTimer);travelTimer=setTimeout(complete,1450);
 return ()=>{};
}
function clearSelection(){
 state.selectedId=null;
 $("clubMapDetail").hidden=true;
 syncDrawer();
 $("clubMapDetail").closest(".map-sidebar")?.classList.remove("has-selection");
}
function selectCountry(country){
 if(!countries[country])return;
 rosterOpen=false;beginTravel();
 state.country=country;state.cityKey=null;state.query="";state.favoritesOnly=false;
 $("clubMapSearch").value="";
 clearSelection();renderFiltered({animate:true});
}
function selectCity(key){
 if(state.country==="all")return;
 const found=cityGroups(filterClubs()).find(c=>c.key===key);
 if(!found)return;
 rosterOpen=false;beginTravel();
 state.cityKey=key;clearSelection();renderFiltered({keepView:true});
 if(state.map){
  const target=[found.lat,found.lng],zoom=8.75;
  state.map.stop();
  const reveal=()=>{if(state.cityKey!==key||currentStep()!=="club")return;revealCityClubs();};
  const done=trackCamera(reveal);
  if(reducedMotion()){state.map.setView(target,zoom,{animate:false});done();}
  else state.map.flyTo(target,zoom,{duration:.78,easeLinearity:.32});
 }
 if(root.matchMedia?.("(max-width: 790px)").matches){
  root.requestAnimationFrame?.(()=>$("clubMapCanvas")?.scrollIntoView?.({behavior:reducedMotion()?"auto":"smooth",block:"start"}));
 }
}
function backExplore(){
 rosterOpen=false;beginTravel();
 if(state.query){state.query="";$("clubMapSearch").value="";clearSelection();}
 else if(state.favoritesOnly){state.favoritesOnly=false;clearSelection();}
 else if(state.cityKey){state.cityKey=null;clearSelection();}
 else{state.country="all";clearSelection();}
 renderFiltered({animate:true});
}
function staticCrest(container,club,eager){
 container.replaceChildren();
 container.textContent=(club.name||"?").replace(/[^A-Za-z]/g,"").slice(0,2).toUpperCase()||"FC";
 if(root.ClubLogos?.badge)root.ClubLogos.badge(container,{name:club.name,searchName:club.name,crestId:club.crestId||null,eager:!!eager});
}
function clubRow(club){
 const button=root.document.createElement("button");button.type="button";
 button.className="map-club-row"+(club.id===state.selectedId?" is-selected":"");
 button.dataset.clubId=club.id;
 button.setAttribute("aria-label",clubName(club)+" 구단 위치 보기");
 button.title=clubName(club)+" · "+(club.cityKo||club.city||"");
 const crest=root.document.createElement("span");crest.className="map-club-crest";staticCrest(crest,club,true);
 const label=root.document.createElement("span");label.className="map-club-label";
 const title=root.document.createElement("strong");title.textContent=clubName(club);
 const desc=root.document.createElement("small");desc.textContent=club.cityKo+" · "+leagueName(club);
 label.append(title,desc);
 if(isFav(club)){
  const star=root.document.createElement("span");star.className="map-favorite-indicator";
  star.textContent="★";star.setAttribute("aria-label","MY CLUB에 등록한 구단");
  title.append(star);
 }
 const tier=root.document.createElement("span");tier.className="map-row-division"+(club.division===2?" is-second":"");tier.textContent=club.division+"부";
 button.append(crest,label,tier);
 button.addEventListener("click",()=>selectClub(club,true));
 return button;
}
function renderCityList(filtered){
 const list=$("clubMapCityList");list.replaceChildren();
 const cities=cityGroups(filtered);
 $("clubMapListCount").textContent=cities.length+"개 도시 · "+filtered.length+"개 구단";
 if(!cities.length){
  const empty=root.document.createElement("p");empty.className="map-empty";
  empty.textContent="선택한 조건에 해당하는 도시가 없습니다.";list.append(empty);return;
 }
 const frag=root.document.createDocumentFragment();
 for(const city of cities){
  const button=root.document.createElement("button");button.type="button";button.className="atlas-city-row";
  button.dataset.mapCity=city.key;
  button.setAttribute("aria-label",city.name+" 연고 구단 "+city.clubs.length+"개 보기");
  const label=root.document.createElement("span");label.className="atlas-city-label";
  const title=root.document.createElement("strong");title.textContent=city.name;
  const english=root.document.createElement("small");english.textContent=city.nameEn;
  label.append(title,english);
  const meta=root.document.createElement("span");meta.className="atlas-city-total";meta.textContent=city.clubs.length+"팀";
  button.append(label,meta);
  button.addEventListener("click",()=>selectCity(city.key));
  frag.append(button);
 }
 list.append(frag);
}
function updateExploreUI(filtered){
 const step=currentStep(),city=state.cityKey?cityGroups(filterClubs()).find(x=>x.key===state.cityKey):null;
 const chooser=$("clubMapCountryChooser");
 chooser.hidden=step!=="country";
 const sidebar=$("clubMapSidebar");if(sidebar)sidebar.dataset.stage=step;
 workspace().dataset.stage=step;
 syncDrawer();
 $("clubMapWorld").hidden=step==="country";
 $("clubMapWorld").title=state.cityKey?(countries[state.country]||"국가")+" 전체":"유럽 전체";
 $("clubMapWorld").setAttribute("aria-label",state.cityKey?"국가 전체 지도로 돌아가기":"유럽 전체 지도로 돌아가기");
 const tabs=root.document.querySelector(".map-country-tabs");if(tabs)tabs.hidden=step==="country";
 const controls=root.document.querySelector(".map-controls");if(controls)controls.dataset.step=step;
 const legend=root.document.querySelector(".map-legend");
 if(legend)legend.hidden=true;
 const filters=root.document.querySelector(".map-controls .map-filter-row");
 if(filters)filters.hidden=step==="country";
 $("clubMapGuide").hidden=step!=="country";
 $("clubMapCityList").hidden=true;
 $("clubMapList").hidden=step==="country";
 const breadcrumb=$("clubMapBreadcrumb");
 breadcrumb.hidden=step==="country";
 $("clubMapBack").textContent=step==="city"?"‹ 4대 리그":"‹ "+(city?countries[state.country]+" 도시":"탐색 단계");
 $("clubMapBreadcrumbTitle").textContent=step==="city"?countries[state.country]+" · 구단":city?.name||"구단 검색";
 for(const el of root.document.querySelectorAll("[data-map-step]")){
  const stages=["country","city","club"];
  el.classList.toggle("is-active",el.dataset.mapStep===step);
  el.classList.toggle("is-complete",stages.indexOf(el.dataset.mapStep)<stages.indexOf(step));
 }
 if(step==="country")$("clubMapListCount").textContent="4개 국가 · 8개 리그";
 const bar=root.document.querySelector(".map-results-bar");if(bar)bar.hidden=step==="country";
 // Show the country club crest gallery immediately.
 updateCountryHotspots();
}
function renderList(filtered){
 updateExploreUI(filtered);
 const list=$("clubMapList");root.ClubLogos?.release?.(list);list.replaceChildren();
 if(currentStep()==="country")return;
 const teams=state.cityKey&&!state.query&&!state.favoritesOnly?filtered.filter(c=>cityKeyFor(c)===state.cityKey):filtered;
 $("clubMapListCount").textContent=teams.length+"개 구단";
 // Do not mount or decode dozens of hidden roster crests during navigation.
 if(!rosterOpen&&state.map&&workspace().dataset.mapReady!=="fallback")return;
 if(!teams.length){
  const p=root.document.createElement("p");p.className="map-empty";p.textContent="검색 조건에 맞는 구단이 없습니다. 필터를 변경해 보세요.";list.append(p);return;
 }
 const fragment=root.document.createDocumentFragment();
 // Separate leagues in the sidebar without changing the underlying team order
 // or breaking exact names, legacy favorite keys, or map marker selection.
 const grouped=new Map();
 for(const club of teams){
  if(!grouped.has(club.league))grouped.set(club.league,[]);
  grouped.get(club.league).push(club);
 }
 for(const [league,teams] of grouped){
  const heading=root.document.createElement("div");heading.className="map-list-group";
  const text=root.document.createElement("span");text.textContent=state.leagues.get(league)?.nameKo||league;
  const count=root.document.createElement("em");count.textContent=teams.length+"개";
  heading.append(text,count);fragment.append(heading);
  const grid=root.document.createElement("div");grid.className="atlas-crest-grid";
  for(const club of teams)grid.append(clubRow(club));
  fragment.append(grid);
 }
 list.append(fragment);
}
function localCrest(club){
 const crestUrl=root.ClubLogos?.fastUrl?.(club.name)||root.ClubLogos?.localUrl?.(club.name);
 return typeof crestUrl==="string"&&/^assets\/club-crests(?:-96)?\/[a-z0-9-]+\.(?:svg|webp)$/.test(crestUrl)?crestUrl:null;
}
const escapeHtml=value=>String(value??"").replace(/[&<>"\']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
function crestPreviewIcon(clubs,kind){
 const unique=[...new Map(clubs.map(club=>[club.id,club])).values()];
 const preview=unique.slice(0,3);
 const more=unique.length-preview.length;
 const tiles=preview.map(club=>{
  const url=localCrest(club);
  const initials=(club.name||"FC").replace(/[^A-Za-z]/g,"").slice(0,2).toUpperCase()||"FC";
  return '<span class="atlas-preview-crest'+(club.division===2?' is-second':'')+'">'+(url?'<img src="'+url+'" alt="" decoding="async">':initials)+'</span>';
 }).join("");
 const cities=new Map();
 for(const club of unique){const city=club.cityKo||club.city;if(city)cities.set(city,(cities.get(city)||0)+1);}
 const ranked=[...cities.entries()].sort((a,b)=>b[1]-a[1]);
 const label=ranked.length===1?ranked[0][0]:ranked.length>1?ranked[0][0]+" 외 "+(ranked.length-1)+"곳":"구단";
 const size=Math.max(92,preview.length*42+(more?31:0)+12);
 const delay=Math.abs(unique.reduce((n,c)=>n+Math.round((c.lat||0)*13)+Math.round((c.lng||0)*21),0))%260;
 return root.L.divIcon({className:kind+" atlas-preview-shell",html:'<span class="atlas-map-token" style="--atlas-delay:'+delay+'ms"><span class="atlas-preview">'+tiles+(more?'<span class="atlas-preview-more">+'+more+'</span>':'')+'</span><span class="atlas-marker-name">'+escapeHtml(label)+'</span></span>',iconSize:[size,75],iconAnchor:[size/2,29]});
}
function markerIcon(club){
 const classes=["map-pin",club.division===2?"is-second":"",isFav(club)?"is-favorite":"",state.selectedId===club.id?"is-current":""].filter(Boolean);
 const zoom=state.map?.getZoom?.()||5;
 const crestUrl=root.ClubLogos?.fastUrl?.(club.name)||root.ClubLogos?.localUrl?.(club.name);
 const withCrest=(zoom>=9||currentStep()==="club")&&typeof crestUrl==="string"&&/^assets\/club-crests(?:-96)?\/[a-z0-9-]+\.(?:svg|webp)$/.test(crestUrl);
 if(withCrest){
  if(state.cityKey&&!state.query&&!state.favoritesOnly)return individualClubIcon(club);
  classes.push("has-crest");
  return root.L.divIcon({className:"club-pin-shell",html:'<span class="'+classes.join(" ")+'"><img src="'+crestUrl+'" loading="lazy" decoding="async" alt=""></span>',iconSize:[52,52],iconAnchor:[26,26]});
 }
 return root.L.divIcon({className:"club-pin-shell",html:'<span class="'+classes.join(" ")+'"></span>',iconSize:[22,22],iconAnchor:[11,11]});
}
function clusterIcon(group){
 const clubs=group.getAllChildMarkers().flatMap(marker=>marker.atlasClubs||[]);
 return crestPreviewIcon(clubs,"club-cluster-shell");
}
// A local, deliberately simplified map: no roads, labels, or external raster tiles.
function activeCountryStyle(code,hover=false){
 const selected=state.country===code;
 return {color:hover?"#a2bfd9":"#536a7e",weight:hover?1.5:.75,lineJoin:"round",lineCap:"round",
  opacity:hover?.85:.66,fillColor:hover?"#719bb9":selected?"#46637c":"#3b536a",fillOpacity:1};
}
const leagueNames={GB:"프리미어리그 · 챔피언십",ES:"라리가 · 라리가 2",IT:"세리에 A · 세리에 B",DE:"분데스리가 · 2. 분데스리가"};
function countryTooltip(code){
 const count=state.clubs.filter(c=>scopeCountry(c)===code).length;
 return '<span class="atlas-hover-name">'+countries[code]+'</span><span class="atlas-hover-league">'+leagueNames[code]+'</span><span class="atlas-hover-count">'+count+'개 구단</span>';
}
async function loadLocalGeoOutline(){
 if(!state.map||!root.L?.geoJSON)return;
 try{
  const r=await fetch("./data/europe-base.geojson?v=20261219-worldfull",{cache:"force-cache"});
  if(!r.ok)throw Error("Europe outline "+r.status);
  const data=await r.json();
  if(!state.map||data.type!=="FeatureCollection"||!Array.isArray(data.features))throw Error("Invalid geography");
  state.map.createPane("atlas-geography");
  const pane=state.map.getPane("atlas-geography");pane.style.zIndex="245";pane.style.pointerEvents="none";
  state.geoLayer=root.L.geoJSON(data,{pane:"atlas-geography",renderer:root.L.canvas?.({pane:"atlas-geography",padding:.2}),interactive:false,
   smoothFactor:.35,style:()=>({color:"#40546a",weight:.55,opacity:.52,lineJoin:"round",lineCap:"round",fillColor:"#27394c",fillOpacity:1})}).addTo(state.map);
  createCountryHotspots(data);
  loadRegions();
  workspace().dataset.mapReady="true";
  state.map.invalidateSize({pan:false});
  if(!isTraveling())focusDefault();scheduleViewportLayout();
 }catch(e){
  workspace().dataset.mapReady="fallback";
  state.map?.invalidateSize({pan:false});
  $("clubMapStatus").textContent="지도 연결이 제한되어 있습니다. 국가 목록에서 선택하세요.";
  renderList(filterClubs());
 }
}
async function loadRegions(){
 try{
  const r=await fetch("./data/club-regions.geojson?v=20261219-1",{cache:"force-cache"});
  if(!r.ok)return;
  const data=await r.json();
  if(!state.map||data.type!=="FeatureCollection")return;
  regionData=data;if(!isTraveling())attachRegions();
 }catch(e){/* Optional background detail must not prevent club navigation. */}
}
function attachRegions(){
 if(!state.map||!regionData||state.regionLayer)return;
 const data=regionData;regionData=null;
 const pane=state.map.createPane("atlas-regions");pane.style.zIndex="445";pane.style.pointerEvents="none";
 state.regionLayer=root.L.geoJSON(data,{pane:"atlas-regions",renderer:root.L.canvas?.({pane:"atlas-regions",padding:.2}),interactive:false,smoothFactor:.65,style:regionStyle}).addTo(state.map);
}
function regionStyle(feature){
 const world=currentStep()==="country",active=feature.properties?.country===state.country;
 return {color:"#a1b4c4",opacity:world?.22:active?.43:.10,weight:world?.55:.7,lineJoin:"round",lineCap:"round",fill:false,interactive:false};
}
const worldCityNames=new Set(["London","Manchester","Liverpool","Newcastle","Birmingham","Cardiff","Madrid","Barcelona","Valencia","Sevilla","Bilbao","Rome","Milan","Naples","Turin","Palermo","Berlin","Hamburg","Munich","Frankfurt","Dortmund","Cologne"]);
function renderWorldCityLabels(){
 if(!state.map||!state.worldCityLabels)return;
 state.worldCityLabels.clearLayers();
 if(currentStep()!=="country")return;
 const map=state.map,size=map.getSize(),taken=[];
 for(const marker of state.countryLabels?.getLayers?.()||[]){
  const p=map.latLngToContainerPoint(marker.getLatLng());
  taken.push({x:p.x,y:p.y,w:103,h:48});
 }
 for(const city of cityGroups(state.clubs).filter(c=>worldCityNames.has(c.nameEn))){
  const p=map.latLngToContainerPoint([city.lat,city.lng]),w=Math.max(35,city.name.length*12+10),h=22;
  if(p.x<22||p.x>size.x-22||p.y<25||p.y>size.y-22||taken.some(q=>Math.abs(q.x-p.x)<(q.w+w)/2&&Math.abs(q.y-p.y)<(q.h+h)/2))continue;
  taken.push({x:p.x,y:p.y,w,h});
  const icon=root.L.divIcon({className:"atlas-background-city",html:'<span>'+escapeHtml(city.name)+'</span>',iconSize:[w,h],iconAnchor:[w/2,h/2]});
  root.L.marker([city.lat,city.lng],{pane:"atlas-city-labels",icon,interactive:false,keyboard:false}).addTo(state.worldCityLabels);
 }
}
function updateCountryHotspots(){
 if(!state.map)return;
 const visible=currentStep()==="country",key=currentStep()+":"+state.country;
 if(state.countryLayer&&key===hotspotKey)return;
 if(state.countryLayer)hotspotKey=key;
 if(state.regionLayer)state.regionLayer.setStyle(regionStyle);
 if(state.countryLayer){
  const pane=state.map.getPane("atlas-country-hit");if(pane)pane.style.pointerEvents=visible?"auto":"none";
  state.countryLayer.eachLayer(layer=>{
   const code=layer.atlasCode;
   layer.setStyle(visible?activeCountryStyle(code):{...activeCountryStyle(code),fillColor:state.country===code?"#3d5870":"#27394c",color:state.country===code?"#6d879e":"#40546a",weight:.65,opacity:.65});
  });
 }
 if(state.countryLabels){
  if(visible&&!state.map.hasLayer(state.countryLabels))state.map.addLayer(state.countryLabels);
  if(!visible&&state.map.hasLayer(state.countryLabels))state.map.removeLayer(state.countryLabels);
 }
}
function createCountryHotspots(data){
 if(!state.map||!root.L?.geoJSON)return;
 const nationCodes=Object.fromEntries(Object.entries(nationNames).map(([code,name])=>[name,code]));
 const features=data.features.filter(feature=>Boolean(nationCodes[feature.properties?.name]));
 const shapes=new Map();
 state.map.createPane("atlas-country-hit");
 const pane=state.map.getPane("atlas-country-hit");pane.style.zIndex="440";pane.style.pointerEvents="auto";
 state.countryLayer=root.L.geoJSON({type:"FeatureCollection",features},{
  pane:"atlas-country-hit",interactive:true,smoothFactor:.35,style:f=>activeCountryStyle(nationCodes[f.properties.name]),
  onEachFeature:(feature,geo)=>{
   const code=nationCodes[feature.properties.name];geo.atlasCode=code;shapes.set(code,geo);
   geo.on("mouseover",()=>{if(currentStep()==="country")geo.setStyle(activeCountryStyle(code,true));});
   geo.on("mouseout",()=>{if(currentStep()==="country")geo.setStyle(activeCountryStyle(code));});
   geo.on("click",event=>{
    if(currentStep()!=="country")return;
    root.L.DomEvent?.stopPropagation?.(event.originalEvent||event);
    geo.closeTooltip();geo.getElement?.()?.blur?.();selectCountry(code);
   });
   geo.bindTooltip(countryTooltip(code),{sticky:true,direction:"top",className:"atlas-nation-tooltip",opacity:1});
   geo.on("tooltipopen",()=>{if(currentStep()!=="country")geo.closeTooltip();});
  }
 }).addTo(state.map);
 // Tiny selectable targets provide a keyboard/touch equivalent of polygon hover.
 const markerLocations={GB:[53.5,-2.1],ES:[40.3,-3.7],IT:[42.8,12.4],DE:[51.2,10.3]};
 state.countryLabels=root.L.layerGroup();
 for(const [code,latlng] of Object.entries(markerLocations)){
  const icon=root.L.divIcon({className:"atlas-nation-shell",html:'<span class="atlas-world-node"><span class="atlas-node-name">'+countries[code]+'</span><span class="atlas-country-target" aria-hidden="true"></span></span>',iconSize:[112,52],iconAnchor:[56,26]});
  const marker=root.L.marker(latlng,{icon,keyboard:true,alt:countries[code]+" 선택",title:countries[code]+" 선택"});
  marker.bindTooltip(countryTooltip(code),{direction:"top",offset:[0,-12],className:"atlas-nation-tooltip",opacity:1});
  const highlight=()=>shapes.get(code)?.setStyle(activeCountryStyle(code,true));
  const restore=()=>shapes.get(code)?.setStyle(activeCountryStyle(code));
  marker.on("mouseover",highlight);marker.on("mouseout",restore);
  marker.on("add",()=>{
   const el=marker.getElement();if(!el)return;
   el.setAttribute("aria-label",countries[code]+" 선택");
   el.addEventListener("focus",()=>{highlight();marker.openTooltip();});
   el.addEventListener("blur",()=>{restore();marker.closeTooltip();});
  });
  marker.on("click",()=>{marker.closeTooltip();selectCountry(code);});
  state.countryLabels.addLayer(marker);
 }
 updateCountryHotspots();
}
// Trackpad pinch is a ctrl+wheel gesture in Chromium/Firefox, and a
// GestureEvent in desktop Safari. Keep normal wheel scrolling available to the page.
function bindMapPinch(map){
 const canvas=map.getContainer();
 let remainder=0,frame=0,anchor=null,lastInput=0,safariScale=null;
 const flush=()=>{
  frame=0;
  if(isTraveling()){remainder=0;return;}
  const step=.25;
  const delta=Math.trunc(remainder/step)*step;
  if(!delta)return;
  remainder-=delta;
  const zoom=map.getZoom();
  const target=Math.max(map.getMinZoom(),Math.min(map.getMaxZoom(),zoom+delta));
  if(target===zoom){remainder=0;return;}
  map.setZoomAround(anchor,target,{animate:false});
 };
 const queue=(delta,event)=>{
  const now=Date.now();
  if(now-lastInput>250)remainder=0;
  lastInput=now;
  anchor=Number.isFinite(event.clientX)&&Number.isFinite(event.clientY)?map.mouseEventToContainerPoint(event):map.getSize().divideBy(2);
  remainder+=delta;
  if(!frame)frame=root.requestAnimationFrame(flush);
 };
 canvas.addEventListener("wheel",event=>{
  if(!event.ctrlKey)return;
  event.preventDefault();
  if(safariScale!==null||isTraveling())return;
  const pixels=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?canvas.clientHeight:1);
  queue(-pixels/120,event);
 },{passive:false,capture:true});
 // Desktop Safari's trackpad path is separate from Leaflet's native mobile touch zoom.
 if(root.matchMedia?.("(pointer: fine)").matches){
  canvas.addEventListener("gesturestart",event=>{
   event.preventDefault();safariScale=1;remainder=0;
  },{passive:false});
  canvas.addEventListener("gesturechange",event=>{
   event.preventDefault();
   if(safariScale===null||!Number.isFinite(event.scale)||event.scale<=0)return;
   const delta=Math.log2(event.scale/safariScale);safariScale=event.scale;
   if(!isTraveling())queue(delta,event);
  },{passive:false});
  canvas.addEventListener("gestureend",event=>{
   event.preventDefault();safariScale=null;
  },{passive:false});
 }
}
function createMap(){
 if(!root.L){workspace().dataset.mapReady="fallback";$("clubMapStatus").textContent="지도 라이브러리를 불러오지 못했습니다. 국가 목록을 이용하세요.";return;}
 try{
  state.map=root.L.map("clubMapCanvas",{scrollWheelZoom:false,zoomControl:false,preferCanvas:false,minZoom:2,maxZoom:18,zoomSnap:.25,zoomDelta:.5}).setView(countryCenters[state.country].center,countryCenters[state.country].zoom);
  state.map.attributionControl.setPrefix(false);
  // Keep native touch, double-click and keyboard zoom, plus desktop trackpad pinch.
  bindMapPinch(state.map);
  state.map.attributionControl.addAttribution("Natural Earth");
  state.map.on("click",()=>{closeDetail();});
  state.markerLayer=root.L.markerClusterGroup?root.L.markerClusterGroup({
   showCoverageOnHover:false,spiderfyOnMaxZoom:true,animate:false,spiderfyDistanceMultiplier:2.45,maxClusterRadius:zoom=>zoom<8?92:56,disableClusteringAtZoom:12,
   iconCreateFunction:clusterIcon,removeOutsideVisibleBounds:true,chunkedLoading:true
  }):root.L.layerGroup();
  state.map.addLayer(state.markerLayer);
  state.pointLayer=root.L.layerGroup().addTo(state.map);
  state.leaderLayer=root.L.layerGroup().addTo(state.map);
  const leaderPane=state.map.createPane("atlas-leaders");leaderPane.style.zIndex="470";leaderPane.style.pointerEvents="none";
  const labelPane=state.map.createPane("atlas-city-labels");labelPane.style.zIndex="448";labelPane.style.pointerEvents="none";
  state.worldCityLabels=root.L.layerGroup().addTo(state.map);
  // Club-stage crest icons do not depend on zoom; avoid recreating them on every zoomend.
  state.map.on("moveend resize",scheduleViewportLayout);
  state.map.whenReady(()=>{root.requestAnimationFrame?.(()=>state.map.invalidateSize({pan:false}));});
  loadLocalGeoOutline();
 }catch(e){workspace().dataset.mapReady="fallback";$("clubMapStatus").textContent="지도 표시를 완료하지 못했습니다. 구단 목록은 이용할 수 있습니다.";state.map=null;}
}
// Open the overlapping city-center markers as real, labeled club choices.
function revealCityClubs(){
 if(state.cityKey&&!state.query&&!state.favoritesOnly){scheduleViewportLayout();return;}
 const layer=state.markerLayer;
 if(!layer?.getVisibleParent)return;
 const groups=new Set();
 for(const marker of state.markers.values()){
  const parent=layer.getVisibleParent(marker);
  if(parent&&parent!==marker&&typeof parent.spiderfy==="function")groups.add(parent);
 }
 if(groups.size===1)[...groups][0].spiderfy();
}
function updateVisibleMarkerIcons(){
 for(const [id,marker] of state.markers){
  const club=state.clubs.find(c=>c.id===id);
  if(club)marker.setIcon(markerIcon(club));
 }
}
function pointSize(){return root.matchMedia?.("(max-width: 790px)").matches?[74,54]:[92,64];}
function pointCrest(club){
 const url=localCrest(club),initials=(club.name||"FC").replace(/[^A-Za-z]/g,"").slice(0,2).toUpperCase()||"FC";
 return '<span class="atlas-point-crest'+(club.division===2?' is-second':'')+'">'+(url?'<img src="'+url+'" alt="" decoding="async">':initials)+'</span>';
}
function cityIcon(city){
 const teams=[...city.clubs].sort((a,b)=>a.division-b.division||teamCollator.compare(clubName(a),clubName(b))),size=pointSize();
 const count=teams.length,delay=Math.abs(Math.round(city.lat*13+city.lng*21))%240;
 return root.L.divIcon({className:"atlas-city-point",html:'<span class="atlas-point-token" style="--atlas-delay:'+delay+'ms"><span class="atlas-point-stack">'+teams.slice(0,2).map(pointCrest).join("")+(count>2?'<span class="atlas-point-count">'+count+'</span>':'')+'</span><span class="atlas-point-name">'+escapeHtml(city.name)+'</span></span>',iconSize:size,iconAnchor:[size[0]/2,21]});
}
function individualClubIcon(club){
 const size=pointSize(),selected=state.selectedId===club.id?" is-picked":"",name=clubName(club).replace(/\s+(FC|AFC|CF)$/i,"");
 return root.L.divIcon({className:"atlas-club-point",html:'<span class="atlas-point-token'+selected+'"><span class="atlas-point-stack">'+pointCrest(club)+'</span><span class="atlas-point-name">'+escapeHtml(name)+'</span></span>',iconSize:size,iconAnchor:[size[0]/2,21]});
}
// Screen-space collision layout: never merge unrelated cities or change their real anchor.
function layoutNodePositions(points,width,height,w,h){
 const result=[],bins=new Map(),cellW=w+3,cellH=h+3;
 const binKey=(x,y)=>x+":"+y;
 const candidates=[[0,0]];
 for(let radius=28;radius<=310;radius+=22){
  const count=Math.max(8,Math.ceil(radius*.26));
  for(let i=0;i<count;i++){const a=i*2*Math.PI/count;candidates.push([Math.cos(a)*radius,Math.sin(a)*radius]);}
 }
 const collides=(x,y,q)=>Math.abs(x-q.x)<w+3&&Math.abs(y-q.y)<h+3;
 const hitsAt=(x,y)=>{let hits=0;const cx=Math.floor(x/cellW),cy=Math.floor(y/cellH);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const bin=bins.get(binKey(cx+dx,cy+dy));if(bin)for(const q of bin)if(collides(x,y,q))hits++;}return hits;};
 for(const point of points){
  if(point.x<-w||point.x>width+w||point.y<-h||point.y>height+h){result.push(point);continue;}
  let best=null,score=Infinity;
  for(const [dx,dy] of candidates){
   const x=Math.max(w/2+5,Math.min(width-w/2-5,point.x+dx)),y=Math.max(24,Math.min(height-h+22,point.y+dy));
   const hits=hitsAt(x,y),value=hits*100000+(x-point.x)**2+(y-point.y)**2;
   if(value<score){score=value;best={x,y};if(value===0)break;}
  }
  if(score>=100000){
   // A crowded mobile map can exhaust the local rings: search the remaining free screen space.
   for(let y=24;y<=height-h+22;y+=8){for(let x=w/2+5;x<=width-w/2-5;x+=8){
    if(hitsAt(x,y))continue;
    const value=(x-point.x)**2+(y-point.y)**2;
    if(value<score){score=value;best={x,y};}
   }}
  }
  result.push(best);
  const key=binKey(Math.floor(best.x/cellW),Math.floor(best.y/cellH));if(!bins.has(key))bins.set(key,[]);bins.get(key).push(best);
 }
 // If the irregular local placement gets boxed in, re-pack just the visible nodes
 // on a regular grid, assigning nearest free cells. True coordinates stay unchanged.
 const visible=points.map((p,i)=>({p,i})).filter(({p})=>p.x>=-w&&p.x<=width+w&&p.y>=-h&&p.y<=height+h);
 if(visible.some(({i},k)=>visible.slice(0,k).some(({i:j})=>collides(result[i].x,result[i].y,result[j])))){
  const cells=[];
  for(let y=24;y<=height-h+22;y+=h+3)for(let x=w/2+2;x<=width-w/2-2;x+=w+3)cells.push({x,y});
  if(cells.length>=visible.length)for(const {p,i} of visible){
   let nearest=0,dist=Infinity;
   for(let c=0;c<cells.length;c++){const n=(cells[c].x-p.x)**2+(cells[c].y-p.y)**2;if(n<dist){dist=n;nearest=c;}}
   result[i]=cells.splice(nearest,1)[0];
  }
 }
 return result;
}
function layoutAtlasPoints(){
 const map=state.map;
 if(!map||!state.pointLayer||!state.leaderLayer||isTraveling())return;
 state.leaderLayer.clearLayers();
 const markers=state.pointLayer.getLayers(),size=map.getSize();
 if(!markers.length||!size.x||!size.y)return;
 const [w,h]=pointSize(),origins=markers.map(m=>map.latLngToContainerPoint(m.atlasOrigin)),positions=layoutNodePositions(origins,size.x,size.y,w,h);
 for(let i=0;i<markers.length;i++){
  const m=markers[i],p=positions[i],origin=origins[i],target=map.containerPointToLatLng([p.x,p.y]);
  m.setLatLng(target);
  if(Math.hypot(p.x-origin.x,p.y-origin.y)>6){
   root.L.polyline([m.atlasOrigin,target],{pane:"atlas-leaders",color:"#b4c9dc",weight:.85,opacity:.38,interactive:false,lineCap:"round",className:"atlas-leader-line"}).addTo(state.leaderLayer);
   root.L.circleMarker(m.atlasOrigin,{pane:"atlas-leaders",radius:2.2,stroke:false,fillColor:"#c1d6e8",fillOpacity:.55,interactive:false}).addTo(state.leaderLayer);
  }
 }
}
function clearAtlasMarkers(){
 state.markerLayer?.clearLayers();state.pointLayer?.clearLayers();state.leaderLayer?.clearLayers();state.markers.clear();state.worldCityLabels?.clearLayers();
}
function updateMarkers(filtered){
 if(!state.map||!state.markerLayer)return;
 if(isTraveling()){pendingMarkers=filtered;clearAtlasMarkers();return;}
 pendingMarkers=null;clearAtlasMarkers();
 const step=currentStep();
 if(step==="country"){scheduleViewportLayout();return;}
 if(step==="city"){
  for(const city of cityGroups(filtered)){
   const marker=root.L.marker([city.lat,city.lng],{icon:cityIcon(city),title:city.name+" · "+city.clubs.length+"개 구단",alt:city.name+" 연고지"});
   marker.bindTooltip('<span class="atlas-hover-name">'+escapeHtml(city.name)+'</span><span class="atlas-hover-league">'+city.clubs.slice(0,3).map(c=>escapeHtml(clubName(c))).join(" · ")+(city.clubs.length>3?" 외 "+(city.clubs.length-3)+"팀":"")+'</span>',{direction:"top",offset:[0,-22],className:"atlas-nation-tooltip",opacity:1});
   marker.atlasClubs=city.clubs;marker.atlasOrigin=[city.lat,city.lng];
   marker.on("click",()=>city.clubs.length===1?selectClub(city.clubs[0],true):selectCity(city.key));
   marker.on("mouseover",()=>{marker.setZIndexOffset(500);});
   marker.on("mouseout",()=>{marker.setZIndexOffset(0);});
   state.markers.set("city:"+city.key,marker);
   state.pointLayer.addLayer(marker);
  }
  scheduleViewportLayout();return;
 }
 const visible=state.cityKey&&!state.query&&!state.favoritesOnly
  ?filtered.filter(club=>cityKeyFor(club)===state.cityKey):filtered;
 for(const club of visible){
  if(!usableCoord(club))continue;
  const marker=root.L.marker([club.lat,club.lng],{icon:markerIcon(club),title:clubName(club),alt:clubName(club)+" 지도 마커"});
  marker.atlasClubs=[club];marker.atlasOrigin=[club.lat,club.lng];
  marker.bindTooltip(escapeHtml(clubName(club)),{direction:"top",offset:[0,-25],className:"atlas-nation-tooltip",opacity:1});
  marker.on("click",()=>selectClub(club,false));
  state.markers.set(club.id,marker);
  if(state.cityKey&&!state.query&&!state.favoritesOnly)state.pointLayer.addLayer(marker);
  else state.markerLayer.addLayer(marker);
 }
 scheduleViewportLayout();
}
function focusDefault(animate=false){
 if(!state.map)return;
 state.map.invalidateSize({pan:false,animate:false});
 state.map.stop();
 const motion=animate&&!reducedMotion(),mobile=root.matchMedia?.("(max-width: 790px)").matches,opts={animate:motion,duration:.78,easeLinearity:.32,paddingTopLeft:mobile?[24,55]:[66,48],paddingBottomRight:mobile?[24,48]:[66,48],maxZoom:8};
 const set=(center,zoom)=>{if(motion){trackCamera();state.map.flyTo(center,zoom,{duration:1.05,easeLinearity:.22});}else state.map.setView(center,zoom,{animate:false});};
 const fit=bounds=>{if(motion){trackCamera();state.map.flyToBounds(bounds,opts);}else state.map.fitBounds(bounds,{...opts,animate:false});};
 if(currentStep()==="country"){
  // Frame western and central Europe, with all four choices visible on mobile.
  const bounds=root.L.latLngBounds([[35,-12.5],[60,23]]);
  fit(bounds);return;
 }
 const filtered=filterClubs().filter(usableCoord);
 if(state.cityKey){
  const city=cityGroups(filtered).find(x=>x.key===state.cityKey);
  if(city){set([city.lat,city.lng],8.75);return;}
 }
 const visible=filtered.filter(c=>!(scopeCountry(c)==="ES"&&c.lat<33));
 const frame=visible.length?visible:filtered;
 if(frame.length>=2&&root.L?.latLngBounds){
  const bounds=root.L.latLngBounds(frame.map(c=>[c.lat,c.lng]));
  fit(bounds);return;
 }
 if(frame.length===1){set([frame[0].lat,frame[0].lng],8);return;}
 const target=countryCenters[state.country];set(target.center,target.zoom);
}
function focusClub(club){
 if(!state.map||!usableCoord(club))return;
 const layer=state.markers.get(club.id);
 // With overlapping city-center pins, let MarkerCluster spiderfy the shared point.
 if(layer&&state.pointLayer?.hasLayer(layer)){state.map.panTo(layer.getLatLng(),{animate:!reducedMotion(),duration:.3});}
 else if(layer&&typeof state.markerLayer.zoomToShowLayer==="function"){
  state.markerLayer.zoomToShowLayer(layer,()=>{if(!state.map)return;state.map.panTo([club.lat,club.lng],{animate:true,duration:.3});});
 }else{
  state.map.setView([club.lat,club.lng],Math.max(state.map.getZoom(),club.precision==="stadium-approx"?11:9),{animate:true});
 }
}
function showDetail(club){
 const panel=$("clubMapDetail");panel.hidden=false;
 syncDrawer();
 const sidebar=panel.closest(".map-sidebar");if(sidebar)sidebar.classList.add("has-selection");
 $("clubMapDetailName").textContent=clubName(club);
 $("clubMapDetailEn").textContent=club.name;
 $("clubMapDetailLeague").textContent=(countries[scopeCountry(club)]||"해외")+' · '+leagueName(club)+' · '+club.division+'부';
 $("clubMapDetailCity").textContent=mapCity(club);
 $("clubMapDetailStadium").textContent=club.stadium||"홈구장 자료 확인 중";
 const isStadium=club.precision==="stadium-approx";
 $("clubMapDetailPrecision").textContent=isStadium?"경기장 근사 위치":"연고 도시 대표 위치";
 $("clubMapDetailNote").textContent=isStadium?"외부 자료의 경기장 근사 좌표이며 공식 위치 검증이 필요합니다.":"마커는 도시 대표 지점입니다. 홈구장 건물 위치가 아닙니다.";
 const oldCrest=$("clubMapDetailCrest"),crest=oldCrest.cloneNode(false);oldCrest.replaceWith(crest);
 staticCrest(crest,club,true);
 const href=profileUrl(club),link=$("clubMapProfile");
 if(href){link.href=href;link.classList.remove("is-disabled");link.removeAttribute("aria-disabled");link.textContent="구단 상세 보기";}
 else if($("clubAtlas")){
  link.href="club-map.html?club="+encodeURIComponent(club.id);
  link.classList.remove("is-disabled");link.removeAttribute("aria-disabled");link.textContent="지도에서 크게 보기";
 }else{link.removeAttribute("href");link.classList.add("is-disabled");link.setAttribute("aria-disabled","true");link.textContent="구단 상세 준비 중";}
 const follow=$("clubMapFollow"),active=isFav(club);
 follow.textContent=active?"MY CLUB 저장됨":"MY CLUB에 저장";
 follow.setAttribute("aria-pressed",String(active));
 follow.disabled=state.storageInvalid;
 follow.onclick=()=>updateFavorite(club);
 root.AtlasClubProfile?.render(club);
}
function closeDetail(){
 state.selectedId=null;$("clubMapDetail").hidden=true;
 syncDrawer();
 $("clubMapDetail").closest(".map-sidebar")?.classList.remove("has-selection");
 updateUrl();
 root.document.querySelectorAll(".map-club-row.is-selected").forEach(row=>row.classList.remove("is-selected"));
 for(const [id,marker] of state.markers){const club=state.clubs.find(c=>c.id===id);if(club)marker.setIcon(markerIcon(club));}
}
function selectClub(club,focus){
 const fromCountry=currentStep()==="city";
 if(fromCountry||state.country==="all"||scopeCountry(club)!==state.country){
  if(fromCountry)beginTravel();
  state.country=scopeCountry(club);state.cityKey=cityKeyFor(club);
  renderFiltered({keepView:true});
 }
 state.selectedId=club.id;showDetail(club);updateUrl();
 root.document.querySelectorAll(".map-club-row").forEach(row=>{
  const selected=row.dataset.clubId===club.id;
  row.classList.toggle("is-selected",selected);
  // Keep the selected row in the sidebar without scrolling the whole page.
  if(selected){
   const list=$("clubMapList"),item=row.getBoundingClientRect(),frame=list.getBoundingClientRect();
   if(item.top<frame.top||item.bottom>frame.bottom)list.scrollTop+=item.top-frame.top-24;
  }
 });
 for(const [id,marker] of state.markers){const current=state.clubs.find(c=>c.id===id);if(current)marker.setIcon(markerIcon(current));}
 if(fromCountry&&state.map){
  const target=[club.lat,club.lng];state.map.stop();
  const done=trackCamera(()=>{if(state.selectedId===club.id)revealCityClubs();});
  if(reducedMotion()){state.map.setView(target,8.75,{animate:false});done();}
  else state.map.flyTo(target,8.75,{duration:.78,easeLinearity:.32});
 }else if(focus)focusClub(club);
 if(root.matchMedia?.("(max-width: 790px)").matches){
  const reduced=Boolean(root.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  const target=$("clubMapCanvas");
  root.requestAnimationFrame?.(()=>target.scrollIntoView({behavior:reduced?"auto":"smooth",block:"start"}));
 }
 $("clubMapStatus").textContent=clubName(club)+" · "+(club.precision==="stadium-approx"?"경기장 근사 위치":"연고 도시 기준 위치");
}
function appendCountryCounts(){
 for(const button of root.document.querySelectorAll("[data-map-country]")){
  if(button.querySelector(".map-tab-count"))continue;
  const country=button.dataset.mapCountry;
  const n=state.clubs.filter(c=>country==="all"||scopeCountry(c)===country).length;
  const small=root.document.createElement("small");small.className="map-tab-count";small.textContent=n;
  small.setAttribute("aria-hidden","true");button.append(small);
 }
}
function renderFiltered({keepView=false,animate=false}={}){
 const filtered=filterClubs();
 if(state.cityKey&&!filtered.some(c=>cityKeyFor(c)===state.cityKey))state.cityKey=null;
 refreshControls();renderList(filtered);updateMarkers(filtered);
 $("clubMapTotal").textContent=state.clubs.length.toLocaleString("ko-KR");
 const stage=currentStep();
 const visible=stage==="club"&&state.cityKey&&!state.query&&!state.favoritesOnly?filtered.filter(c=>cityKeyFor(c)===state.cityKey):filtered;
 const first=visible.filter(c=>c.division===1).length;
 const second=visible.length-first;
 $("clubMapVisibleCount").textContent=visible.length.toLocaleString("ko-KR");
 $("clubMapDivisionSummary").textContent="1부 "+first+" · 2부 "+second;
 $("clubMapFit").disabled=!state.map||!filtered.length;
 const chosen=state.clubs.find(c=>c.id===state.selectedId);
 if(chosen&&visible.some(c=>c.id===chosen.id))showDetail(chosen);
 else{
  state.selectedId=null;$("clubMapDetail").hidden=true;
  $("clubMapDetail").closest(".map-sidebar")?.classList.remove("has-selection");
 }
 syncDrawer();
 if(!keepView)focusDefault(animate);
 updateUrl();
 if(!state.storageInvalid){
  $("clubMapStatus").textContent=state.map
   ?stage==="country"?"국가를 선택하세요":stage==="city"?"도시 또는 구단을 선택하세요":"구단을 선택하세요"
   :"지도 연결이 제한되어 있습니다. 왼쪽 국가·도시 목록으로 탐색할 수 있습니다.";
 }
}
function bindControls(){
 root.document.querySelectorAll("[data-map-country]").forEach(btn=>{
  const country=btn.dataset.mapCountry;
  btn.addEventListener("click",()=>{
   if(country==="all"){
    state.country="all";state.cityKey=null;state.query="";state.favoritesOnly=false;
    $("clubMapSearch").value="";clearSelection();renderFiltered();
   }else selectCountry(country);
  });
 });
 root.document.querySelectorAll("[data-map-entry-country]").forEach(btn=>{
  const country=btn.dataset.mapEntryCountry;
  btn.addEventListener("click",()=>selectCountry(country));
 });
 $("clubMapBack").addEventListener("click",backExplore);
 $("clubMapWorld").addEventListener("click",backExplore);
 $("clubMapRoster").addEventListener("click",()=>{
  if(workspace().dataset.drawer==="open"){rosterOpen=false;closeDetail();}
  else{rosterOpen=true;renderList(filterClubs());}
 });
 $("clubMapDrawerClose").addEventListener("click",()=>{rosterOpen=false;closeDetail();$("clubMapRoster").focus();});
 root.document.querySelectorAll("[data-map-division]").forEach(btn=>btn.addEventListener("click",()=>{
  state.division=btn.dataset.mapDivision==="all"?"all":Number(btn.dataset.mapDivision);clearSelection();renderFiltered();
 }));
 const search=$("clubMapSearch");
 const applySearch=()=>{
  clearTimeout(searchTimer);
  const next=search.value.trim();
  if(next===state.query)return;
  state.query=next;state.cityKey=null;clearSelection();
  renderFiltered();
 };
 search.addEventListener("input",event=>{
  if(event.isComposing)return;
  clearTimeout(searchTimer);
  searchTimer=setTimeout(applySearch,130);
 });
 search.addEventListener("compositionend",()=>{
  clearTimeout(searchTimer);
  searchTimer=setTimeout(applySearch,0);
 });
 search.addEventListener("keydown",event=>{
  if(event.isComposing)return;
  if(event.key==="Escape"&&search.value){
   event.preventDefault();clearTimeout(searchTimer);
   search.value="";state.query="";clearSelection();renderFiltered();
  }else if(event.key==="Enter"){
   event.preventDefault();applySearch();
   const first=filterClubs()[0];
   if(first){
    state.country=scopeCountry(first);state.cityKey=cityKeyFor(first);
    renderFiltered({keepView:true});selectClub(first,true);
   }
  }
 });
 $("clubMapFavoritesOnly").addEventListener("change",event=>{
  state.favoritesOnly=Boolean(event.target.checked);clearSelection();renderFiltered();
 });
 $("clubMapReset").addEventListener("click",()=>{
  clearTimeout(searchTimer);
  state.country="all";state.cityKey=null;state.division="all";state.query="";state.favoritesOnly=false;clearSelection();
  $("clubMapSearch").value="";renderFiltered();
 });
 $("clubMapFit").addEventListener("click",()=>focusDefault());
 $("clubMapClose").addEventListener("click",closeDetail);
 root.addEventListener("storage",event=>{if(event.key===FAVORITES_KEY){normalizeFollowed();renderFiltered({keepView:true});}});
 root.addEventListener("pageshow",()=>{if(state.ready){normalizeFollowed();renderFiltered({keepView:true});}});
 root.addEventListener("resize",()=>{if(!state.map)return;state.map.invalidateSize({pan:false});if(currentStep()==="country")focusDefault();});
}
async function loadData(){
 const path="data/club-map.json";
 const data=root.NinetyMinData?await root.NinetyMinData.get(path):await fetch("./"+path).then(r=>{if(!r.ok)throw Error("HTTP "+r.status);return r.json();});
 if(!data||data.season!=="2026/27"||!Array.isArray(data.clubs)||!Array.isArray(data.leagueMeta)||data.clubs.length!==162)throw Error("Invalid map catalog");
 state.clubs=data.clubs.filter(c=>usableCoord(c)&&typeof c.id==="string"&&typeof c.legacyKey==="string");
 state.leagues=new Map(data.leagueMeta.map(l=>[l.id,l]));
 if(state.clubs.length!==data.clubs.length)throw Error("Unlocated clubs in map catalog");
 return data;
}
async function start(){
 if(!$("clubMapCanvas"))return;
 bindControls();normalizeFollowed();refreshControls();
 try{
  const data=await loadData();
  const chosen=state.clubs.find(c=>c.id===state.selectedId);
  if(chosen){
   state.country=scopeCountry(chosen);
   state.cityKey=cityKeyFor(chosen);
   state.division="all";
   state.favoritesOnly=false;
  }else if(state.cityKey&&state.country!=="all"){
   if(!state.clubs.some(c=>scopeCountry(c)===state.country&&cityKeyFor(c)===state.cityKey))state.cityKey=null;
  }else if(state.country==="all")state.cityKey=null;
  state.ready=true;appendCountryCounts();createMap();renderFiltered();
  if(chosen)selectClub(chosen,true);
 }catch(e){
  workspace().dataset.mapReady="fallback";
  $("clubMapStatus").textContent="지도 데이터를 가져오지 못했습니다. 새로고침 후 다시 확인해 주세요.";
  $("clubMapList").replaceChildren();
  const p=root.document.createElement("p");p.className="map-empty";p.textContent="구단 위치 데이터를 불러오지 못했습니다."; $("clubMapList").append(p);
 }
}
let started=false;
function startWhenVisible(){
 if(started||!$("clubMapCanvas"))return;
 // index.html contains several hash-routed views. Never create Leaflet on
 // a display:none section: it would initialize with a zero-sized viewport.
 if($("clubMapCanvas").closest(".view.hidden"))return;
 started=true;start();
}
function onHomeVisible(){
 if(!started){startWhenVisible();return;}
 if(state.map)root.requestAnimationFrame?.(()=>state.map.invalidateSize({pan:false}));
}
root.document.addEventListener("ninetymin:home:visible",onHomeVisible);
if(root.document.readyState==="loading")root.document.addEventListener("DOMContentLoaded",startWhenVisible,{once:true});
else startWhenVisible();
})(window);
