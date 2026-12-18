'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const manifest=JSON.parse(read('data/club-crest-manifest.json'));
const catalog=JSON.parse(read('data/club-map.json'));
const script=read('assets/club-logos.js');

test('all 162 mapped clubs have real, same-origin local SVG files identical to their source blob',()=>{
 assert.equal(manifest.version,1);
 assert.equal(manifest.clubs.length,162);
 assert.equal(catalog.clubs.length,162);
 const byID=new Map(manifest.clubs.map(c=>[c.clubId,c]));
 assert.equal(byID.size,162);
 const seen=new Set();
 let size=0;
 for(const club of catalog.clubs){
  const item=byID.get(club.id);
  assert.ok(item,'missing icon for '+club.id);
  assert.equal(item.legacyKey,club.legacyKey);
  assert.equal(item.name,club.name);
  assert.match(item.localPath,/^assets\/club-crests\/[a-z0-9-]+\.svg$/);
  assert.ok(!seen.has(item.localPath),'duplicate local asset: '+item.localPath);
  seen.add(item.localPath);
  const bytes=fs.readFileSync(path.join(root,item.localPath));
  size+=bytes.length;
  const svg=bytes.toString('utf8');
  assert.match(svg,/^<svg\b/);
  assert.match(svg,/<\/svg>\s*$/);
  assert.doesNotMatch(svg,/<script\b|<foreignObject\b|javascript:/i);
  const hash=crypto.createHash('sha1').update(Buffer.from('blob '+bytes.length+'\0')).update(bytes).digest('hex');
  assert.equal(hash,item.sourceSha,'original SVG must be unchanged: '+club.id);
 }
 assert.ok(size<8_000_000,'avoid unreasonably oversized SVG downloads');
});
test('synchronous local source resolution starts 162 logo URLs without a remote lookup or observer',()=>{
 const seen=[];
 class FakeImage{
  set src(value){seen.push(value);this._src=value;if(this.onload)this.onload();}
  get src(){return this._src;}
 }
 const rootObj={innerHeight:1000};
 const store={getItem:()=>null,setItem:()=>{}};
 new Function('window','sessionStorage','Image',script)(rootObj,store,FakeImage);
 const logo=rootObj.ClubLogos;
 assert.ok(logo);
 assert.equal(logo.localCount,162);
 for(const club of catalog.clubs){
  const original=manifest.clubs.find(c=>c.clubId===club.id).localPath;
  const expected=original.replace('assets/club-crests/','assets/club-crests-96/').replace('.svg','.webp');
  assert.equal(logo.localUrl(club.name),original,club.name);
  assert.equal(logo.fastUrl(club.name),expected,club.name);
  let node=null;
  const box={
   dataset:{},textContent:'FC',isConnected:true,
   getBoundingClientRect:()=>({top:0,bottom:40}),
   replaceChildren(img){node=img;}
  };
  const n=seen.length;
  logo.badge(box,{name:club.name,crestId:club.crestId||null,eager:true});
  assert.equal(seen.length,n+1,'exactly one direct local icon request for '+club.name);
  assert.equal(seen[n],expected,club.name);
  assert.equal(node?.src,expected);
 }
 assert.equal(logo.localUrl('unregistered imaginary football club'),null);
 assert.equal(logo.fastUrl('unregistered imaginary football club'),null);
});
test('club icon module is enabled on the map, team, league, match and my teams pages',()=>{
 for(const page of ['index.html','club-map.html','team.html','leagues.html','match.html','mypage.html']){
  const html=read(page);
  assert.match(html,/assets\/club-logos\.js\?v=20261219-webp162/,page);
 }
 assert.match(read('team.html'),/window\.ClubLogos\?\.fastUrl\?\.\(local\.name\)/);
 assert.match(script,/if\(local\)\{begin\(\);return;\}/);
 assert.match(script,/img\.loading=fast\?"eager":\(opts\.eager\|\|near\?"eager":"lazy"\)/);
});

test('all 162 optimized WebP logos exist, decode as WebP and total less than 1.5MB',()=>{
 const seen=new Set();let total=0;
 for(const club of manifest.clubs){
  const name=club.localPath.replace('assets/club-crests/','assets/club-crests-96/').replace('.svg','.webp');
  assert.ok(!seen.has(name));seen.add(name);
  const bytes=fs.readFileSync(path.join(root,name));total+=bytes.length;
  assert.equal(bytes.toString('ascii',0,4),'RIFF',club.clubId);
  assert.equal(bytes.toString('ascii',8,12),'WEBP',club.clubId);
  assert.ok(bytes.length>100&&bytes.length<30_000,'optimized WebP size '+club.clubId);
 }
 assert.equal(seen.size,162);
 assert.ok(total<1_500_000,'fast logos total bytes: '+total);
});
