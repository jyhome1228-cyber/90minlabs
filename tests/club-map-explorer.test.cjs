'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8');
const atlas=JSON.parse(read('data/club-map.json'));
const world=JSON.parse(read('data/europe-base.geojson'));
const script=read('assets/club-map.js');
const pages=['index.html','club-map.html'];
const countries={GB:44,ES:42,IT:40,DE:36};

function extract(name,argument){
 const re=new RegExp('function '+name+'\\('+argument+'\\)\\{[\\s\\S]*?\\n\\}');
 const match=script.match(re);
 assert.ok(match,'function '+name+' source is available');
 return match[0];
}
const keySrc=extract('cityKeyFor','club');
const groupsSrc=extract('cityGroups','clubs');
const stepSrc=extract('currentStep','');

function setupCityGroups(){
 const state={leagues:new Map(atlas.leagueMeta.map(x=>[x.id,x]))};
 const scopeCountry=c=>state.leagues.get(c.league)?.country||c.countryCode;
 const simplify=v=>String(v||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
 const teamCollator=new Intl.Collator('ko',{numeric:true,sensitivity:'base'});
 const fn=new Function('scopeCountry','simplify','teamCollator',keySrc+'\n'+groupsSrc+'\nreturn cityGroups;');
 return fn(scopeCountry,simplify,teamCollator);
}
test('initial view is Europe with four interactive country choices and no 162 club markers',()=>{
 for(const page of pages){
  const html=read(page);
  for(const country of Object.keys(countries)){
   assert.match(html,new RegExp('data-map-entry-country="'+country+'"'),page);
  }
  const chooser=html.indexOf('id="clubMapCountryChooser"');
  assert.ok(chooser>0);
  assert.match(html,/class="map-filter-row" hidden/);
  assert.match(html,/class="map-results-bar" hidden/);
  assert.match(html,/id="clubMapList" class="map-club-list" hidden/);
  assert.match(html,/id="clubMapCityList" hidden/);
  for(const id of ['clubMapProgress','clubMapGuide','clubMapCityList','clubMapBreadcrumb','clubMapBack','clubMapSidebar']){
   assert.equal([...html.matchAll(new RegExp('id="'+id+'"','g'))].length,1,page+': '+id);
  }
 }
 assert.match(script,/if\(step==="country"\)return;/);
 assert.match(script,/if\(step==="city"\)\{/);
 assert.match(script,/function updateCountryHotspots\(\)/);
});
test('country hover and click choose the nation, then city markers appear',()=>{
 assert.match(script,/function scheduleCountryHover\(country,allowSwitch=false\)/);
 assert.match(script,/setTimeout\(\(\)=>selectCountry\(country\),170\)/);
 assert.match(script,/data\.features\.filter\(feature=>Boolean\(nationCodes\[feature\.properties\?\.name\]\)\)/);
 assert.match(script,/geo\.on\("mouseover"/);
 assert.match(script,/geo\.on\("click"/);
 assert.match(script,/marker\.on\("click",\(\)=>selectCity\(city\.key\)\)/);
 assert.match(script,/btn\.addEventListener\("mouseenter",\(\)=>scheduleCountryHover\(country,true\)\)/);
 assert.match(script,/btn\.addEventListener\("click",\(\)=>selectCountry\(country\)\)/);
 const names=new Set(world.features.map(f=>f.properties?.name));
 for(const name of ['United Kingdom','Spain','Italy','Germany'])assert.ok(names.has(name));
});
test('all cities in each nation account for every participating club exactly once',()=>{
 const cityGroups=setupCityGroups();
 for(const [country,count] of Object.entries(countries)){
  const participants=atlas.clubs.filter(c=>atlas.leagueMeta.find(x=>x.id===c.league)?.country===country);
  const cities=cityGroups(participants);
  assert.equal(participants.length,count,country);
  assert.ok(cities.length>10,country+' has cities');
  assert.equal(cities.reduce((sum,city)=>sum+city.clubs.length,0),count);
  assert.equal(new Set(cities.map(city=>city.key)).size,cities.length);
  for(const city of cities){
   assert.ok(Number.isFinite(city.lat)&&Number.isFinite(city.lng));
   assert.ok(city.clubs.every(club=>participants.includes(club)));
  }
 }
 const london=cityGroups(atlas.clubs.filter(c=>['epl','championship'].includes(c.league))).find(c=>c.nameEn==='London');
 assert.ok(london&&london.clubs.length>=7,'London clubs are grouped in a single city');
});
test('navigation state advances from country to cities to clubs, search retains direct access',()=>{
 const fn=new Function('state',stepSrc+'\nreturn currentStep;');
 for(const [state,expected] of [
  [{country:'all',cityKey:null,query:'',favoritesOnly:false},'country'],
  [{country:'GB',cityKey:null,query:'',favoritesOnly:false},'city'],
  [{country:'GB',cityKey:'GB:london',query:'',favoritesOnly:false},'club'],
  [{country:'GB',cityKey:null,query:'arsenal',favoritesOnly:false},'club'],
  [{country:'GB',cityKey:null,query:'',favoritesOnly:true},'club'],
 ]){
  assert.equal(fn(state)(),expected);
 }
 assert.match(script,/function backExplore\(\)/);
 assert.match(script,/if\(state\.cityKey\)\{state\.cityKey=null;clearSelection\(\);\}/);
 assert.match(script,/if\(chosen\)\{[\s\S]*?state\.cityKey=cityKeyFor\(chosen\)/);
});
test('country, city and club steps each have accessible non-decorative controls',()=>{
 const css=read('assets/club-map.css');
 assert.match(css,/\.atlas-country-chooser\[hidden\]/);
 assert.match(css,/\.atlas-city-row\{display:flex/);
 assert.match(css,/\.atlas-nation-label\{display:flex/);
 assert.match(css,/\.atlas-city-marker\{display:flex/);
 assert.match(css,/@media\(max-width:520px\)/);
 assert.match(script,/button\.setAttribute\("aria-label",city\.name/);
 assert.match(script,/button\.addEventListener\("click",\(\)=>selectCity\(city\.key\)\)/);
});
