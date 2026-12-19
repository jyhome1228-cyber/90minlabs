/* Map-side club profile: existing site datasets, lazy-loaded on selection. */
(function(root){
"use strict";
const paths=["team-profiles","team-results","league-data","club-heritage","nearby-fixtures","club-map"];
let revision=0, inflight=null, cached=null, cacheAt=0;
const norm=s=>String(s||"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");
function model(club,db){
 const p=db[0]?.clubs?.[club.legacyKey]||{},r=db[1]?.teams?.[club.legacyKey]||{},l=db[2]?.leagues?.[club.league]||{},h=db[3]?.clubs?.[club.legacyKey]||{};
 const names=new Set([club.name,r.matchName,p.searchName].filter(Boolean).map(norm));
 const matches=(r.matches||[]).filter(m=>m.date&&m.homeScore!=null&&m.awayScore!=null&&Number.isFinite(Number(m.homeScore))&&Number.isFinite(Number(m.awayScore))&&(names.has(norm(m.home))||names.has(norm(m.away)))).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5).map(m=>{
 const home=names.has(norm(m.home)),own=Number(home?m.homeScore:m.awayScore),other=Number(home?m.awayScore:m.homeScore);
 return {...m,opponent:home?m.away:m.home,own,other,result:own>other?"승":own<other?"패":"무",venue:home?"홈":"원정"};
 });
 return {p,r,l,h,matches,standing:(l.standings?.rows||[]).find(x=>names.has(norm(x.team))),players:(l.scorers?.rows||[]).filter(x=>x.team&&names.has(norm(x.team))).slice(0,5),founded:p.foundedYear||h.foundedYear,history:h.overviewKo||p.historyKo};
}
async function getData(){
 if(cached&&Date.now()-cacheAt<180000)return cached;
 if(!inflight)inflight=Promise.all(paths.map(async name=>{
  try{const path="data/"+name+".json";if(root.NinetyMinData)return await root.NinetyMinData.get(path,{timeoutMs:8000});const res=await root.fetch("./"+path);return res.ok?await res.json():null;}catch{return null;}
 })).then(data=>{cached=data;cacheAt=Date.now();return data;}).finally(()=>{inflight=null;});
 return inflight;
}
const doc=()=>root.document;
function node(tag,cls,content){const n=doc().createElement(tag);if(cls)n.className=cls;if(content!==undefined)n.textContent=String(content);return n;}
function section(parent,title){const s=node("section","atlas-profile-section");s.append(node("h4","atlas-profile-section-title",title));parent.append(s);return s;}
function empty(parent,content){parent.append(node("p","atlas-profile-muted",content||"아직 등록된 자료가 없습니다."));}
function source(parent,label,url,date){
 if(!date&&!url)return;
 const row=node("p","atlas-profile-source",date?String(date).slice(0,10)+" 기준":"");
 if(url&&/^https:\/\//i.test(url)){const a=node("a","",label);a.href=url;a.target="_blank";a.rel="noopener noreferrer";row.append(a);}
 parent.append(row);
}
function fact(parent,label,value){const item=node("div","atlas-profile-fact");item.append(node("span","",label),node("strong","",value??"미등록"));parent.append(item);}
function crestColors(parent,club){
 const url=root.ClubLogos?.localUrl(club.name)||root.ClubLogos?.fastUrl(club.name);
 if(!url)return;
 const img=new root.Image();
 img.onload=()=>{
  if(!parent.isConnected)return;
  try{
   const canvas=doc().createElement("canvas");canvas.width=40;canvas.height=40;
   const ctx=canvas.getContext("2d",{willReadFrequently:true});ctx.drawImage(img,0,0,40,40);
   const pixels=ctx.getImageData(0,0,40,40).data,counts=new Map();
   for(let i=0;i<pixels.length;i+=4){
    const r=pixels[i],g=pixels[i+1],b=pixels[i+2];if(pixels[i+3]<180||Math.min(r,g,b)>235)continue;
    const key=[r,g,b].map(v=>Math.min(255,Math.round(v/48)*48)).join(",");
    counts.set(key,(counts.get(key)||0)+1);
   }
   const colors=[];
   for(const [key,count] of [...counts].sort((a,b)=>b[1]-a[1])){
    const channels=key.split(",").map(Number);
    if(count<12||colors.some(c=>Math.hypot(...c.map((v,i)=>v-channels[i]))<90))continue;
    colors.push(channels);if(colors.length===3)break;
   }
   if(!colors.length)return;
   const line=node("div","atlas-profile-palette");line.append(node("span","","엠블럼 색상"));
   for(const color of colors){const swatch=node("span","atlas-palette-swatch");swatch.style.backgroundColor="rgb("+color.join(",")+")";swatch.setAttribute("aria-hidden","true");line.append(swatch);}
   line.title="엠블럼 이미지에서 추출한 대표 색상";parent.insertBefore(line,parent.children[1]||null);
  }catch{} // External or unreadable imagery never prevents the profile from rendering.
 };
 img.src=url;
}
function renderData(parent,club,data){
 const {p,r,l,h,matches,standing,players,founded,history}=model(club,data);
 const info=section(parent,"구단 정보"),facts=node("div","atlas-profile-facts");
 fact(facts,"감독",p.manager||"미등록");fact(facts,"창단",founded?founded+"년":null);
 fact(facts,"리그 순위",standing?.rank?standing.rank+"위":null);fact(facts,"승점",standing?.points);
 info.append(facts);source(info,"감독 출처",p.managerSourceUrl,p.managerVerifiedAt);source(info,"순위 출처",l.standings?.sourceUrl,l.standings?.updatedAt);
 const upcoming=section(parent,"다음 경기");
 if(root.ClubFixture)root.ClubFixture.render(upcoming,root.ClubFixture.next({...p,...club},data[4],data[5],data[0]));
 const recent=section(parent,"최근 경기");
 if(matches.length){
 const form=node("div","atlas-profile-form");for(const m of matches){const badge=node("span","atlas-form-result",m.result);badge.dataset.result=m.result;form.append(badge);}recent.append(form);
 const caption=node("p","atlas-profile-muted","최신 경기순 · 스코어는 선택 구단 기준");recent.append(caption);
 for(const m of matches){const row=node("div","atlas-profile-match"),result=node("span","atlas-match-result",m.result);result.dataset.result=m.result;
 const opponent=node("div","atlas-match-opponent");opponent.append(node("strong","",m.opponent),node("small","",m.venue+(m.competition?" · "+m.competition:"")));
 row.append(result,opponent,node("strong","atlas-match-score",m.own+" : "+m.other),node("time","atlas-match-date",m.date.slice(5).replace("-",".")));recent.append(row);}
 source(recent,"경기 기록 출처",r.sourceUrl,matches[0].date);
 }else empty(recent,"최근 경기 데이터가 등록되지 않았습니다.");
 const stars=section(parent,"주요 선수");
 if(players.length){for(const x of players){const row=node("div","atlas-profile-player");row.append(node("strong","",x.player),node("span","",Number.isFinite(x.goals)?x.goals+"골":""));stars.append(row);}source(stars,"리그 득점 기록",l.scorers?.sourceUrl,l.scorers?.updatedAt);}
 else empty(stars,"현재 선수의 주요 기록이 등록되지 않았습니다.");
 if(h.legends?.length){stars.append(node("h5","atlas-profile-subtitle","역대 대표 선수"));const names=node("div","atlas-profile-names");for(const name of h.legends)names.append(node("span","",name));stars.append(names);}
 const identity=section(parent,"구단의 역사와 아이덴티티");crestColors(identity,club);
 if(history)identity.append(node("p","atlas-profile-history",history));else empty(identity,"구단 역사 자료가 아직 등록되지 않았습니다.");
 for(const t of (h.timeline||[]).slice(0,3)){const row=node("div","atlas-profile-timeline");row.append(node("span","",t.year),node("strong","",t.title));identity.append(row);}
 if(h.honours?.length){identity.append(node("h5","atlas-profile-subtitle","주요 업적"));for(const x of h.honours.slice(0,3))identity.append(node("p","atlas-profile-history",[x.season,x.competition,x.detail].filter(Boolean).join(" · ")));}
 if(h.rivalries?.length){identity.append(node("h5","atlas-profile-subtitle","라이벌"));for(const x of h.rivalries.slice(0,3))identity.append(node("p","atlas-profile-history",[x.derby,x.description].filter(Boolean).join(" · ")));}
 if(h.sources?.[0])source(identity,h.sources[0].label||"역사 자료 출처",h.sources[0].url);
 if(data.some(x=>!x))empty(parent,"일부 자료를 불러오지 못했습니다. 잠시 후 다시 선택해 주세요.");
}
function clear(){revision++;const parent=doc()?.getElementById("clubMapProfileContent");if(parent){parent.replaceChildren();parent.removeAttribute("aria-busy");parent.dataset.clubId="";}}
async function render(club){
 const parent=doc()?.getElementById("clubMapProfileContent");if(!parent)return;
 if(parent.dataset.clubId===club.id)return;
 const ticket=++revision;parent.dataset.clubId=club.id;parent.replaceChildren(node("p","atlas-profile-loading","구단 정보 불러오는 중…"));parent.setAttribute("aria-busy","true");
 const panel=parent.closest(".map-detail");if(panel)panel.scrollTop=0;
 const data=await getData();if(ticket!==revision)return;
 parent.replaceChildren();parent.removeAttribute("aria-busy");renderData(parent,club,data);
}
root.AtlasClubProfile=Object.freeze({render,clear,model});
})(typeof window!=="undefined"?window:globalThis);
