/* Next scheduled fixture, using the site's KST fixture register. */
(function(root){"use strict";
const norm=x=>String(x||"").normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g,"");
function side(m,key){
 return {name:m[key+"Team"]||m[key],league:m[key+"TeamLeague"]||m.league};
}
function next(club,feed,catalog,profiles,now=Date.now()){
 const matchKey=x=>x.league===club.league&&[club.name,club.searchName].filter(Boolean).map(norm).includes(norm(x.name));
 const start=m=>Date.parse(m.date+"T"+m.time+":00+09:00");
 const found=(feed?.matches||[]).filter(m=>m.status==="scheduled"&&Number.isFinite(start(m))&&start(m)>now&&(matchKey(side(m,"home"))||matchKey(side(m,"away")))).sort((a,b)=>start(a)-start(b))[0];
 if(!found)return null;
 const home=side(found,"home"),away=side(found,"away"),ownHome=matchKey(home),opponent=ownHome?away:home;
 const lookup=x=>(catalog?.clubs||[]).find(c=>c.league===x.league&&norm(c.name)===norm(x.name))||profiles?.clubs?.[x.league+":"+x.name]||null;
 const ground=ownHome?club:lookup(home);
 return {date:found.date,time:found.time,league:found.league,home:ownHome,opponent:lookup(opponent)||opponent,stadium:found.venue||found.stadium||ground?.stadium||null,city:found.venue||found.stadium?null:ground?.cityKo||ground?.city||null,venueConfirmed:Boolean(found.venue||found.stadium),source:feed.sourceByLeague?.[found.league]||feed.providerUrl,verified:feed.verifiedAtKst};
}
function el(tag,cls,value){const e=root.document.createElement(tag);if(cls)e.className=cls;if(value!==undefined)e.textContent=value;return e;}
function render(target,match){
 target.replaceChildren();
 if(!match){target.append(el("p","next-fixture-empty","확인된 다음 경기 일정이 없습니다."));return;}
 const box=el("div","next-fixture-card"),top=el("div","next-fixture-top");
 top.append(el("span","",match.date.replaceAll("-",".")+" "+match.time+" KST"),el("span","next-fixture-venue",match.home?"홈":"원정"));
 const pairing=el("div","next-fixture-pair"),badge=el("span","next-fixture-crest");
 badge.textContent=String(match.opponent.name||"FC").slice(0,3).toUpperCase();
 root.ClubLogos?.badge(badge,{name:match.opponent.name,searchName:match.opponent.searchName,crestId:match.opponent.crestId,eager:true});
 pairing.append(badge,el("strong","","vs "+(match.opponent.nameKo||match.opponent.wikiKo||match.opponent.name)));
 const ground=el("div","next-fixture-ground",match.stadium||"경기장 미확인");
 if(match.city)ground.append(el("small",""," · "+match.city));
 box.append(top,pairing,ground);
 if(match.stadium&&!match.venueConfirmed)box.append(el("small","next-fixture-note","홈 구단 경기장 기준 · 실제 개최지 확인 필요"));
 if(match.source&&/^https:\/\//.test(match.source)){const a=el("a","next-fixture-source","일정 출처");a.href=match.source;a.target="_blank";a.rel="noopener noreferrer";box.append(a);}
 target.append(box);
}
async function load(club){
 const get=path=>root.NinetyMinData?.get(path)||root.fetch("./"+path).then(r=>r.ok?r.json():null);
 const [feed,catalog,profiles]=await Promise.all(["data/nearby-fixtures.json","data/club-map.json","data/team-profiles.json"].map(path=>Promise.resolve().then(()=>get(path)).catch(()=>null)));
 return next(club,feed,catalog,profiles);
}
root.ClubFixture=Object.freeze({next,render,load});
})(typeof window!=="undefined"?window:globalThis);
