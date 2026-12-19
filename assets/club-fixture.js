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
 return {date:found.date,time:found.time,league:found.league,home:ownHome,selected:club,opponent:lookup(opponent)||opponent,stadium:found.venue||found.stadium||ground?.stadium||null,city:found.venue||found.stadium?null:ground?.cityKo||ground?.city||null,venueConfirmed:Boolean(found.venue||found.stadium),source:feed.sourceByLeague?.[found.league]||feed.providerUrl,verified:feed.verifiedAtKst};
}
function el(tag,cls,value){const e=root.document.createElement(tag);if(cls)e.className=cls;if(value!==undefined)e.textContent=value;return e;}
function teamName(team){return team.nameKo||team.wikiKo||team.name||"구단 미확인";}
function badgeFor(team){
 const badge=el("span","next-fixture-crest");
 badge.textContent=String(team.name||"FC").slice(0,3).toUpperCase();
 root.ClubLogos?.badge(badge,{name:team.name,searchName:team.searchName,crestId:team.crestId,eager:true});
 return badge;
}
function sourceLink(match){
 if(!match.source||!/^https:\/\//.test(match.source))return null;
 const a=el("a","next-fixture-source","일정 출처");a.href=match.source;a.target="_blank";a.rel="noopener noreferrer";return a;
}
function render(target,match){
 target.replaceChildren();
 if(!match){target.append(el("p","next-fixture-empty","확인된 다음 경기 일정이 없습니다."));return;}
 const box=el("div","next-fixture-card"),top=el("div","next-fixture-top");
 top.append(el("span","",match.date.replaceAll("-",".")+" · "+match.time+" KST"),el("span","next-fixture-venue",match.home?"홈":"원정"));
 const ground=el("div","next-fixture-ground",match.stadium||"경기장 미확인");
 if(match.city)ground.append(el("small",""," · "+match.city));
 const note=match.stadium&&!match.venueConfirmed?el("small","next-fixture-note","홈 구단 경기장 기준 · 실제 개최지 확인 필요"):null;
 const source=sourceLink(match);
 if(target.id==="teamNextFixture"&&match.selected){
  const home=match.home?match.selected:match.opponent,away=match.home?match.opponent:match.selected;
  const versus=el("div","next-fixture-versus"),left=el("div","next-fixture-team is-home"),right=el("div","next-fixture-team is-away");
  left.append(badgeFor(home),el("strong","",teamName(home)));
  right.append(badgeFor(away),el("strong","",teamName(away)));
  versus.append(left,el("span","next-fixture-vs","VS"),right);
  const bottom=el("div","next-fixture-bottom"),place=el("div","");
  place.append(ground);if(note)place.append(note);bottom.append(place);if(source)bottom.append(source);
  box.append(top,versus,bottom);
 }else{
  const pairing=el("div","next-fixture-pair");pairing.append(badgeFor(match.opponent),el("strong","","vs "+teamName(match.opponent)));
  box.append(top,pairing,ground);if(note)box.append(note);if(source)box.append(source);
 }
 target.append(box);
}
async function load(club){
 const get=path=>root.NinetyMinData?.get(path)||root.fetch("./"+path).then(r=>r.ok?r.json():null);
 const [feed,catalog,profiles]=await Promise.all(["data/nearby-fixtures.json","data/club-map.json","data/team-profiles.json"].map(path=>Promise.resolve().then(()=>get(path)).catch(()=>null)));
 return next(club,feed,catalog,profiles);
}
root.ClubFixture=Object.freeze({next,render,load});
})(typeof window!=="undefined"?window:globalThis);
