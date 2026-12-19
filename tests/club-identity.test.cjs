const {test}=require("node:test");const assert=require("node:assert/strict");
require("../assets/club-identity.js");require("../assets/stadium-hero.js");
const fs=require("node:fs"),path=require("node:path");
const clubs=JSON.parse(fs.readFileSync(path.join(__dirname,"../data/club-map.json"),"utf8")).clubs;
const {get,contrast,count}=globalThis.ClubIdentity;
test("all 162 atlas clubs have a usable representative palette",()=>{
 assert.ok(count>=162);
 for(const club of clubs){const c=get(club);
  assert.notEqual(c.primary,"#263b50",club.name);
  assert.ok(contrast(c.primary,c.ink)>=4.5,club.name+" title contrast");
  assert.ok(contrast(c.strong,"#FFFFFF")>=4.5,club.name+" button contrast");
 }
});
test("Manchester City has sky blue identity; white-kit clubs maintain dark text",()=>{
 assert.equal(get({name:"Manchester City",league:"epl"}).primary,"#6CABDD");
 assert.equal(get({name:"Real Madrid",league:"laliga"}).primary,"#FFFFFF");
 assert.equal(get({name:"Real Madrid",league:"laliga"}).ink,"#132133");
});
test("stadium photography rejects tiny files and oversized display regions",()=>{
 const {quality}=globalThis.StadiumHero;
 assert.equal(quality(1024,576,600,330),false);
 assert.equal(quality(1280,960,720,330),true);
 assert.equal(quality(1280,720,1500,330),false);
 assert.equal(quality(1600,400,720,330),false);
});
