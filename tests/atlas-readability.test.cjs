'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8');

test('first-visit nation chooser lives inside sidebar, not as a map-obscuring overlay',()=>{
 for(const path of ['index.html','club-map.html']){
  const html=read(path);
  const sidebar=html.indexOf('<aside class="map-sidebar"');
  const chooser=html.indexOf('id="clubMapCountryChooser"');
  const stage=html.indexOf('class="map-stage"');
  const canvas=html.indexOf('id="clubMapCanvas"');
  assert.ok(sidebar>0&&chooser>sidebar&&chooser<stage&&canvas>stage,path);
  assert.equal([...html.matchAll(/id="clubMapCountryChooser"/g)].length,1,path);
  assert.match(html,/class="atlas-chooser-heading"/);
  assert.match(html,/국가를 선택하면 연고 도시를 볼 수 있어요/);
  for(const code of ['GB','ES','IT','DE'])assert.match(html,new RegExp('data-map-entry-country="'+code+'"'));
  for(const league of ['프리미어리그 · 챔피언십','라리가 · 라리가 2','세리에 A · 세리에 B','분데스리가 · 2. 분데스리가'])
   assert.ok(html.includes(league),'name of 1st and 2nd division: '+league);
 }
});

test('league choice, city choice, and club details have readable desktop and mobile typography',()=>{
 const css=read('assets/club-map.css');
 const home=read('assets/home-map.css');
 const js=read('assets/club-map.js');
 assert.match(css,/\.map-sidebar \.atlas-country-chooser\{/);
 assert.match(css,/position:relative!important;inset:auto!important/);
 assert.match(css,/\.map-sidebar \.atlas-country-grid button strong\{/);
 assert.match(css,/font-size:17px!important/);
 assert.match(css,/\.atlas-city-label strong\{font-size:15\.5px/);
 assert.match(css,/\.map-club-label strong\{font-size:14\.5px!important/);
 assert.match(css,/\.atlas-nation-label strong\{font-size:18px!important/);
 assert.match(home,/\.home-map-section \.map-sidebar\[data-stage="country"\]/);
 assert.match(js,/sidebar\.dataset\.stage=step/);
 assert.match(js,/iconSize:\[136,44\],iconAnchor:\[68,22\]/);
 assert.match(js,/const size=compact\?\[106,58\]:\[148,72\]/);
 assert.match(js,/maxClusterRadius:zoom=>currentStep\(\)==="city"/);
});
