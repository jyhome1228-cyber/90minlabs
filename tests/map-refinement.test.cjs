'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8');

test('club detail is docked within sidebar in both maps, never overlaid on geographic canvas',()=>{
 for(const page of ['index.html','club-map.html']){
  const html=read(page);
  const workspace=html.indexOf('<section class="map-workspace"');
  const sidebar=html.indexOf('class="map-sidebar"',workspace);
  const detail=html.indexOf('id="clubMapDetail"',sidebar);
  const list=html.indexOf('id="clubMapList"',sidebar);
  const stage=html.indexOf('class="map-stage"',sidebar);
  assert.ok(workspace>0&&sidebar>workspace&&detail>sidebar&&list>detail&&stage>list,page+' detail should be in sidebar before list and map');
  assert.equal([...html.matchAll(/id="clubMapDetail"/g)].length,1,page);
  assert.match(html,/id="clubMapDetail" class="map-detail" hidden/);
 }
});
test('map UX visually separates league groups and keeps existing favorite storage behavior',()=>{
 const script=read('assets/club-map.js');
 assert.match(script,/grouped=new Map\(\)/);
 assert.match(script,/className="map-list-group"/);
 assert.match(script,/classList\.add\("has-selection"\)/);
 assert.match(script,/classList\.remove\("has-selection"\)/);
 assert.match(script,/FAVORITES_KEY="90minlabs\.myteams\.v1"/);
 assert.match(script,/profileUrl\(club\)/);
 assert.match(script,/state\.markerLayer\.clearLayers\(\)/);
 assert.match(script,/root\.L\.markerClusterGroup/);
});
test('the map uses a no-key basemap with attribution and styled, unobscured selection',()=>{
 const script=read('assets/club-map.js');
 const css=read('assets/club-map.css');
 const home=read('assets/home-map.css');
 assert.match(script,/https:\/\/tile\.openstreetmap\.org\/\{z\}\/\{x\}\/\{y\}\.png/);
 assert.match(script,/openstreetmap\.org\/copyright/);
 assert.match(css,/\.map-sidebar \.map-detail\{/);
 assert.match(css,/position:relative;z-index:2;inset:auto/);
 assert.match(css,/\.map-sidebar \.map-detail-meta\{/);
 assert.match(css,/\.map-list-group\{/);
 assert.match(css,/\.map-stage \.leaflet-tile-pane\{filter:grayscale\(1\)/);
 assert.match(home,/\.home-map-section \.map-sidebar\.has-selection\{height:/);
});
