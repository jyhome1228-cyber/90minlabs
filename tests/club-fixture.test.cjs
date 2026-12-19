const {test}=require("node:test");const assert=require("node:assert/strict");require("../assets/club-fixture.js");require("../assets/stadium-hero.js");
const {next}=globalThis.ClubFixture;
test("next match chooses earliest FUTURE scheduled match, KST, correct away stadium",()=>{
 const club={name:"Manchester City",league:"epl",stadium:"Etihad Stadium"};
 const catalog={clubs:[{name:"Hull City",league:"epl",stadium:"MKM Stadium",cityKo:"헐"}]};
 const match={date:"2026-12-20",time:"00:00",status:"scheduled",league:"epl",home:"Hull",homeTeam:"Hull City",homeTeamLeague:"epl",away:"Man City",awayTeam:"Manchester City",awayTeamLeague:"epl"};
 const result=next(club,{matches:[{...match,date:"2026-12-21"},{...match,date:"2026-12-18"},{...match,time:"00:01",status:"finished"},match]},catalog,{},Date.parse("2026-12-19T15:00:00+09:00"));
 assert.equal(result.home,false);assert.equal(result.stadium,"MKM Stadium");assert.equal(result.venueConfirmed,false);assert.equal(result.date,"2026-12-20");
 assert.equal(next(club,{matches:[match]},catalog,{},Date.parse("2026-12-20T00:01:00+09:00")),null);
});
test("wrong-location stadium image is rejected",()=>{
 const near=globalThis.StadiumHero.nearby;
 assert.equal(near({lat:53.48,lng:-2.2},{lat:53.49,lon:-2.21}),true);
 assert.equal(near({lat:53.48,lng:-2.2},{lat:-37.8,lon:144.95}),false);
});
