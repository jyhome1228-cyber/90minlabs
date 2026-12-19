'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('atlas frame timing calculates measured frame intervals, not a fixed FPS',()=>{
 const window={location:{search:''},document:{readyState:'complete',getElementById:()=>null,addEventListener:()=>{}},L:{}};
 const ctx=vm.createContext({window,document:window.document,URLSearchParams});
 vm.runInContext(read('assets/club-map.js').replace('})(window);','root.testFrameStats=frameStats;})(window);'),ctx);
 const stats=window.testFrameStats([16,17,50,17],100);
 assert.equal(stats.estimatedFps,40);assert.equal(stats.over32ms,1);assert.equal(stats.p95Ms,50);
});
test('camera movement postpones destination markers and skips hidden roster creation',()=>{
 const js=read('assets/club-map.js');
 assert.match(js,/if\(isTraveling\(\)\)\{pendingMarkers=filtered;clearAtlasMarkers\(\);return;\}/);
 assert.match(js,/if\(pendingMarkers\)\{const filtered=pendingMarkers;pendingMarkers=null;updateMarkers\(filtered\);\}/);
 assert.match(js,/if\(!rosterOpen&&state.map&&workspace\(\).dataset.mapReady!=="fallback"\)return/);
 assert.match(js,/state.map.on\("moveend resize",scheduleViewportLayout\)/);
 assert.match(js,/renderer:root.L.canvas/);
});
test('stadium photo attribution remains linked outside the image area',()=>{
 const html=read('team.html');
 const hero=html.slice(html.indexOf('<div class="hero club-hero">'),html.indexOf('<div class="layout">',html.indexOf('<div class="hero club-hero">')));
 assert.doesNotMatch(hero,/stadiumHeroCredit|stadium-hero-caption/);
 assert.match(html,/<details id="stadiumPhotoAttribution"/);
});
