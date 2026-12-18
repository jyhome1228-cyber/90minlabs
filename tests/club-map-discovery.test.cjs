'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8');
const code=read('assets/club-map.js'),atlas=JSON.parse(read('data/club-map.json'));
const pages=['index.html','club-map.html'];

function evaluateFilter({country='all',division='all',query='',favoritesOnly=false,followers=[]}={}){
 const fnSource=code.match(/function filterClubs\(\)\{[\s\S]*?\n\}/)?.[0];
 assert.ok(fnSource,'executable filter source exists');
 const state={country,division,query,favoritesOnly,followers,clubs:atlas.clubs,leagues:new Map(atlas.leagueMeta.map(m=>[m.id,m]))};
 const simplify=value=>String(value||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
 const scopeCountry=c=>state.leagues.get(c.league)?.country||c.countryCode;
 const leagueName=c=>state.leagues.get(c.league)?.nameKo||c.league||'';
 const clubName=c=>c.nameKo||c.name||'';
 const isFav=c=>state.followers.includes(c.legacyKey);
 const collator=new Intl.Collator('ko',{numeric:true,sensitivity:'base'});
 return new Function('state','simplify','scopeCountry','leagueName','clubName','isFav','teamCollator',fnSource+'\nreturn filterClubs();')(state,simplify,scopeCountry,leagueName,clubName,isFav,collator);
}

test('map discovery filters 162 actual clubs and keeps league grouping with alphabetical names',()=>{
 const all=evaluateFilter();
 assert.equal(all.length,162);
 const order=atlas.leagueMeta.map(x=>x.id);
 const groups=[...new Set(all.map(x=>x.league))];
 assert.deepEqual(groups,order,'league grouping matches catalog order');
 const collator=new Intl.Collator('ko',{numeric:true,sensitivity:'base'});
 for(const league of order){
  const names=all.filter(c=>c.league===league).map(c=>c.nameKo);
  assert.deepEqual(names,[...names].sort(collator.compare),'alphabetic display names: '+league);
 }
});
test('country, division and favorite filters preserve exactly matching clubs',()=>{
 assert.equal(evaluateFilter({country:'GB'}).length,44);
 assert.equal(evaluateFilter({division:1}).length,78);
 assert.equal(evaluateFilter({division:2}).length,84);
 assert.equal(evaluateFilter({country:'DE',division:2}).length,18);
 const club=atlas.clubs.find(x=>x.legacyKey==='epl:Arsenal');
 assert.ok(club);
 const picked=evaluateFilter({favoritesOnly:true,followers:[club.legacyKey]});
 assert.equal(picked.length,1);
 assert.equal(picked[0].id,club.id);
});
test('search matches Korean/English names, city and stadium without changing the catalog',()=>{
 const korean=evaluateFilter({query:'리버풀'});
 assert.ok(korean.some(c=>c.name==='Liverpool'));
 const english=evaluateFilter({query:'Arsenal'});
 assert.ok(english.some(c=>c.name==='Arsenal'));
 const stadium=evaluateFilter({query:'Anfield'});
 assert.ok(stadium.some(c=>c.name==='Liverpool'));
 const city=evaluateFilter({query:'London'});
 assert.ok(city.some(c=>c.city==='London'));
 assert.equal(evaluateFilter({query:'team-not-present-2026'}).length,0);
});
test('homepage and map share keyboard search, dynamic counts, fit controls and legacy keys',()=>{
 for(const p of pages){
  const html=read(p);
  for(const id of ['clubMapVisibleCount','clubMapDivisionSummary','clubMapFit','clubMapSearch'])
   assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1,p+' '+id);
 }
 for(const phrase of [
  'setTimeout(applySearch,130)',
  'event.key==="Enter"',
  'event.key==="Escape"',
  'root.document.querySelectorAll("[data-map-division]")',
  'document.createElement("span")'
 ]) assert.ok(code.includes(phrase),phrase);
 assert.match(code,/\$\("clubMapFit"\)\.addEventListener\("click",\(\)=>focusDefault\(\)\)/);
 assert.match(code,/const first=filtered\.filter\(c=>c\.division===1\)\.length/);
 assert.match(code,/FAVORITES_KEY="90minlabs\.myteams\.v1"/);
 assert.match(code,/className="map-favorite-indicator"/);
 const css=read('assets/club-map.css');
 assert.match(css,/\.map-results-bar\{display:flex/);
 assert.match(css,/\.map-fit-button:disabled/);
});
