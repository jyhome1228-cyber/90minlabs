'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const countries=JSON.parse(read('data/europe-base.geojson'));

test('local Natural Earth fallback provides recognizable European geography',()=>{
 assert.equal(countries.type,'FeatureCollection');
 assert.ok(countries.features.length>=35);
 const names=new Set(countries.features.map(f=>f.properties.name));
 for(const country of ['United Kingdom','Spain','Germany','Italy','France','Portugal','Poland','Switzerland']){
  assert.ok(names.has(country),country);
 }
 assert.match(countries.source,/Natural Earth/);
 for(const f of countries.features){
  assert.ok(['Polygon','MultiPolygon'].includes(f.geometry.type));
 }
});
test('map renders local outlines if tiles fail and preserves OpenStreetMap attribution',()=>{
 const js=read('assets/club-map.js');
 assert.match(js,/fetch\("\.\/data\/europe-base\.geojson"/);
 assert.match(js,/function loadLocalGeoOutline\(\)/);
 assert.match(js,/function setGeoDetail\(tilesReady\)/);
 assert.match(js,/state\.tileLayer\.on\("tileerror"/);
 assert.match(js,/setGeoDetail\(false\)/);
 assert.match(js,/state\.tileLayer\.on\("tileload"/);
 assert.match(js,/tile\.openstreetmap\.org/);
 assert.match(js,/OpenStreetMap contributors/);
 assert.match(js,/Natural Earth \(Public Domain\)/);
});
test('close-zoom markers show club badges, not only generic circles',()=>{
 const js=read('assets/club-map.js'),css=read('assets/club-map.css');
 assert.match(js,/const crestUrl=root\.ClubLogos\?\.fastUrl/);
 assert.match(js,/zoom>=9/);
 assert.match(js,/classes\.push\("has-crest"\)/);
 assert.match(css,/\.map-pin\.has-crest img\{/);
 assert.match(css,/brightness\(\.995\)/);
 const finalTileRule=css.slice(css.lastIndexOf(".map-stage .leaflet-tile-pane{"));
 assert.match(finalTileRule,/contrast\(1\.07\) brightness\(\.995\)/);
});
