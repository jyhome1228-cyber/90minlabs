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
test('map uses local country outlines without requesting raster tiles',()=>{
 const js=read('assets/club-map.js');
 assert.match(js,/fetch\("\.\/data\/europe-base\.geojson\?v=20261219-worldfull"/);
 assert.match(js,/function loadLocalGeoOutline\(/);
 assert.doesNotMatch(js,/tile\.openstreetmap\.org|L\.tileLayer/);
 assert.match(js,/addAttribution\("Natural Earth"\)/);
 assert.match(js,/dataset\.mapReady="fallback"/);
});
test('close-zoom markers show club badges, not only generic circles',()=>{
 const js=read('assets/club-map.js'),css=read('assets/club-map.css');
 assert.match(js,/const crestUrl=root\.ClubLogos\?\.fastUrl/);
 assert.match(js,/zoom>=9/);
 assert.match(js,/classes\.push\("has-crest"\)/);
 assert.match(js,/function revealCityClubs\(\)/);
 assert.match(js,/parent\.spiderfy/);
 assert.match(css,/\.map-pin\.has-crest img\{/);
 assert.match(css,/\.atlas-city-target\{/);
});

test('country selection renders the full crest gallery without requiring a city click',()=>{
 const js=read('assets/club-map.js'),css=read('assets/club-map.css');
 assert.match(js,/\$\("clubMapList"\)\.hidden=step==="country"/);
 assert.match(js,/if\(currentStep\(\)==="country"\)return;\s*const teams/);
 assert.match(js,/grid\.className="atlas-crest-grid"/);
 assert.match(js,/if\(fromCountry\|\|state\.country==="all"/);
 assert.match(css,/\.atlas-crest-grid\{display:grid/);
});
test('all catalog club crests use local URLs and country marker clusters preview real crests',()=>{
 const vm=require('node:vm');
 const window={location:{search:''},document:{readyState:'complete',getElementById:()=>null,addEventListener:()=>{}},L:{divIcon:opts=>opts}};
 const ctx=vm.createContext({window,document:window.document,URLSearchParams});
 vm.runInContext(read('assets/club-logos.js'),ctx);
 vm.runInContext(read('assets/club-map.js').replace('})(window);','root.testAtlas={localCrest,crestPreviewIcon,clusterIcon,cityIcon};})(window);'),ctx);
 const clubs=JSON.parse(read('data/club-map.json')).clubs;
 const a=window.testAtlas;
 assert.equal(clubs.length,162);
 assert.ok(clubs.every(club=>a.localCrest(club)),clubs.filter(club=>!a.localCrest(club)).map(club=>club.name).join(', '));
 const icon=a.cityIcon({name:"테스트 도시",lat:51,lng:0,clubs:clubs.slice(0,5)});
 assert.equal((icon.html.match(/<img /g)||[]).length,2);
 assert.match(icon.html,/atlas-point-count">5/);
 assert.match(icon.html,/테스트 도시/);
 const cluster=a.clusterIcon({getAllChildMarkers:()=>[{atlasClubs:clubs.slice(0,2)},{atlasClubs:clubs.slice(2,5)}]});
 assert.equal((cluster.html.match(/<img /g)||[]).length,3);
 assert.match(a.cityIcon({name:"런던",lat:51,lng:0,clubs:[clubs[0]]}).html,/<img /);
});

test('map keeps the roster optional and has motion with reduced motion support',()=>{
 const js=read('assets/club-map.js'),css=read('assets/club-map.css');
 assert.match(js,/function syncDrawer\(\)/);
 assert.match(js,/function beginTravel\(\)/);
 assert.match(js,/if\(reducedMotion\(\)\)/);
 assert.match(css,/data-drawer="open"/);
 assert.match(css,/@keyframes atlasTokenIn/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 for(const page of ['index.html','club-map.html']){
  const html=read(page);
  for(const id of ['clubMapRoster','clubMapWorld','clubMapDrawerClose'])assert.match(html,new RegExp('id="'+id+'"'));
 }
});
test('city tokens include clear text and an expanded click target',()=>{
 const js=read('assets/club-map.js'),css=read('assets/club-map.css');
 assert.match(js,/atlas-marker-name/);
 assert.match(js,/escapeHtml\(label\)/);
 assert.match(css,/\.atlas-marker-name\{/);
 assert.match(css,/\.map-workspace \.map-pin\.has-crest\{width:52px/);
});

test('more detailed 50m geography preserves coastlines and country outlines',()=>{
 assert.match(countries.source,/1:50m/);
 for(const name of ['United Kingdom','Spain','Italy','Germany']){
  const f=countries.features.find(x=>x.properties.name===name);
  const polygons=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;
  const vertices=polygons.flat().reduce((n,ring)=>n+ring.length,0);
  assert.ok(vertices>200,name+' geometry too coarse');
 }
});
test('map is chrome-free on entry and reveals crests at camera completion',()=>{
 const js=read('assets/club-map.js'),css=read('assets/club-map.css');
 for(const p of ['index.html','club-map.html']){
  const html=read(p);
  for(const id of ['clubMapStageName','clubMapStageMeta','clubMapMapFit'])assert.doesNotMatch(html,new RegExp('id="'+id+'"'));
  assert.doesNotMatch(html,/전체 화면으로 보기/);
  assert.match(html,/atlas-icon-back/);
 }
 assert.match(js,/state\.map\.once\("moveend",complete\)/);
 assert.match(js,/--atlas-delay/);
 assert.match(css,/@keyframes atlasArrival/);
});

test('world geography has no artificial cropped eastern edge; real regional lines exist for all four leagues',()=>{
 assert.ok(countries.features.length>200);
 const russia=countries.features.find(f=>f.properties.name==="Russia");
 const points=russia.geometry.coordinates.flat(Infinity);
 assert.ok(points.some(v=>v>150));
 const regions=JSON.parse(read('data/club-regions.geojson'));
 assert.deepEqual(regions.features.map(f=>f.properties.country).sort(),['DE','ES','GB','IT']);
 assert.ok(regions.features.every(f=>f.geometry.type==='MultiLineString'&&f.geometry.coordinates.length>100));
});
test('independent city point layout separates dense club cities in realistic desktop and mobile views',()=>{
 const vm=require('node:vm');
 const window={location:{search:''},document:{readyState:'complete',getElementById:()=>null,addEventListener:()=>{}},L:{}};
 const ctx=vm.createContext({window,document:window.document,URLSearchParams});
 vm.runInContext(read('assets/club-map.js').replace('})(window);','root.testAtlas={layoutNodePositions,cityGroups};})(window);'),ctx);
 const clubs=JSON.parse(read('data/club-map.json')).clubs;
 for(const country of ['GB','ES','IT','DE']){
  const cities=window.testAtlas.cityGroups(clubs.filter(c=>c.countryCode===country&&!(country==='ES'&&c.lat<33)));
  for(const [width,height,w,h] of [[1440,820,92,64],[390,760,74,54]]){
   const proj=cities.map(c=>({x:c.lng*Math.PI/180,y:-Math.log(Math.tan(Math.PI/4+c.lat*Math.PI/360))}));
   const xx=proj.map(p=>p.x),yy=proj.map(p=>p.y),minX=Math.min(...xx),maxX=Math.max(...xx),minY=Math.min(...yy),maxY=Math.max(...yy);
   const scale=Math.min((width-100)/(maxX-minX),(height-110)/(maxY-minY));
   const inputs=proj.map(p=>({x:width/2+(p.x-(minX+maxX)/2)*scale,y:height/2+(p.y-(minY+maxY)/2)*scale}));
   const output=window.testAtlas.layoutNodePositions(inputs,width,height,w,h);
   assert.equal(output.length,cities.length);
   for(let i=0;i<output.length;i++){
    const a=output[i];assert.ok(a.x>=0&&a.x<=width&&a.y>=0&&a.y<=height);
    for(let j=0;j<i;j++){const b=output[j];assert.ok(Math.abs(a.x-b.x)>=w||Math.abs(a.y-b.y)>=h,country+' '+width+' overlapping '+i+' / '+j);}
   }
  }
 }
});
