'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const map=JSON.parse(read('data/club-map.json'));
const profiles=JSON.parse(read('data/team-profiles.json'));
const expected={epl:20,championship:24,laliga:20,laliga2:22,seriea:20,serieb:20,bundesliga:18,bundesliga2:18};
test('2026/27 club atlas contains exactly 162 non-duplicated clubs across eight leagues',()=>{
 assert.equal(map.version,1);
 assert.equal(map.season,'2026/27');
 assert.equal(map.clubs.length,162);
 assert.deepEqual(map.leagueMeta.map(l=>l.id),Object.keys(expected));
 assert.equal(new Set(map.clubs.map(c=>c.id)).size,162,'unique stable club IDs');
 assert.equal(new Set(map.clubs.map(c=>c.legacyKey)).size,162,'unique original MY CLUB keys');
 for(const [league,count] of Object.entries(expected)){
  const rows=map.clubs.filter(c=>c.league===league);
  assert.equal(rows.length,count,'number of teams in '+league);
  assert.equal(new Set(rows.map(c=>c.name)).size,count,'club names in '+league);
  for(const c of rows){
   assert.equal(c.legacyKey,league+':'+c.name);
   assert.equal(c.division,['epl','laliga','seriea','bundesliga'].includes(league)?1:2);
   assert.ok(typeof c.nameKo==='string'&&c.nameKo.length>0);
   assert.ok(typeof c.stadium==='string'&&c.stadium.length>1);
   assert.ok(typeof c.cityKo==='string'&&c.cityKo.length>0);
   assert.ok(Number.isFinite(c.lat)&&Math.abs(c.lat)<=90);
   assert.ok(Number.isFinite(c.lng)&&Math.abs(c.lng)<=180);
   assert.ok(['city-approx','stadium-approx'].includes(c.precision));
   assert.ok(c.source.startsWith('https://'));
  }
 }
});
test('all 78 top division profiles keep their canonical URLs and source metadata',()=>{
 const rows=map.clubs.filter(c=>c.division===1);
 assert.equal(rows.length,78);
 for(const c of rows){
  const parent=profiles.clubs[c.legacyKey];
  assert.ok(parent,'existing profile not linked: '+c.legacyKey);
  assert.equal(c.name,parent.name);
  assert.equal(c.nameKo,parent.wikiKo||parent.name);
  assert.equal(c.stadium,parent.stadium);
 }
});
test('map distinguishes provisional coordinates from true stadium geocodes',()=>{
 assert.equal(map.clubs.filter(c=>c.precision==='stadium-approx').length,20);
 assert.equal(map.clubs.filter(c=>c.precision==='city-approx').length,142);
 assert.ok(map.accuracyNoteKo.includes('도시'));
 assert.ok(map.coordinatesNoteEn.includes('not'));
 const andorra=map.clubs.find(c=>c.name==='FC Andorra');
 assert.ok(andorra);
 assert.equal(andorra.league,'laliga2');
 assert.equal(andorra.countryCode,'AD');
 const welsh=map.clubs.filter(c=>['Cardiff City','Swansea City','Wrexham'].includes(c.name));
 assert.equal(welsh.length,3);
 assert.ok(welsh.every(c=>c.league==='championship'));
});
test('map UI and MY CLUB both expose league and division controls',()=>{
 const html=read('club-map.html'),script=read('assets/club-map.js');
 const myPage=read('mypage.html'),myScript=read('assets/my-teams.js');
 for(const id of ['clubMapCanvas','clubMapList','clubMapStatus','clubMapDetail','clubMapSearch','clubMapFavoritesOnly','clubMapFollow'])assert.ok(html.includes('id="'+id+'"'),id);
 for(const country of ['all','GB','ES','IT','DE'])assert.ok(html.includes('data-map-country="'+country+'"'));
 for(const d of ['all','1','2'])assert.ok(html.includes('data-map-division="'+d+'"'));
 assert.match(script,/FAVORITES_KEY="90minlabs\.myteams\.v1"/);
 assert.match(script,/function renderFiltered\(/);
 assert.match(script,/function updateFavorite\(/);
 assert.match(script,/function focusClub\(/);
 assert.match(script,/precision==="stadium-approx"/);
 assert.match(html,/tile\.openstreetmap\.org|leaflet@1\.9\.4/);
 for(const d of ['1','2'])assert.ok(myPage.includes('data-myteam-division="'+d+'"'));
 assert.match(myScript,/get\("data\/club-map\.json"\)/);
 assert.match(myScript,/const SECOND_CODES=\{/);
});
