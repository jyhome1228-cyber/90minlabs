'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const home=read('index.html'),map=read('club-map.html'),js=read('assets/club-map.js'),shell=read('assets/site-shell.js'),style=read('assets/home-map.css'),shared=read('assets/club-map.css');
const pages=['index.html','match.html','leagues.html','club-map.html','team.html','mypage.html','column.html'];
test('homepage leads with the atlas without removing existing match and editorial areas',()=>{
 const a=home.indexOf('id="clubAtlas"'),b=home.indexOf('id="today"'),c=home.indexOf('id="homeFixtures"');
 assert.ok(a>0&&b>a&&c>b);
 assert.ok(!home.includes('class="home-hero"'));
 for(const id of ['clubMapCanvas','clubMapList','clubMapSearch','clubMapDetail','clubMapFollow','clubMapTotal','clubMapDisclaimer','homeFixtures','predictionList','matchList','colList']){
  assert.ok(home.includes('id="'+id+'"'),id);
 }
 for(const file of ['club-map.css','home-map.css','club-map.js'])assert.ok(home.includes('assets/'+file+'?v='));
 assert.ok(home.includes('ninetymin:home:visible'));
});
test('map link navigates to the home atlas, with dedicated expanded map remaining available',()=>{
 for(const p of pages)assert.match(read(p),/data-nav-key="map" href="index\.html#clubAtlas"/);
 assert.match(shell,/href: "index\.html#clubAtlas"/);
 assert.match(shell,/page === "clubAtlas" \? "map"/);
 assert.match(home,/id==="clubAtlas"/);
 assert.match(home,/href="club-map\.html">전체 화면으로 보기/);
 assert.match(map,/class="club-map-route"/);
});
test('hidden hash routes do not create Leaflet maps with zero viewport dimensions',()=>{
 assert.match(js,/function startWhenVisible\(\)/);
 assert.match(js,/closest\("\.view\.hidden"\)/);
 assert.match(js,/document\.addEventListener\("ninetymin:home:visible"/);
 assert.match(js,/state\.map\.invalidateSize/);
 assert.match(js,/function appendCountryCounts\(\)/);
 assert.match(js,/root\.L\.latLngBounds/);
});
test('map is accessible, responsive and does not duplicate any DOM IDs',()=>{
 assert.match(shared,/\.map-search \.sr-only\{position:absolute!important/);
 assert.match(shared,/body\.club-map-route/);
 assert.match(shared,/\.map-tab-count/);
 assert.match(style,/#clubAtlas\{scroll-margin-top/);
 assert.match(style,/@media\(max-width:790px\)/);
 const ids=[...home.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);
 assert.equal(ids.length,new Set(ids).size);
});
