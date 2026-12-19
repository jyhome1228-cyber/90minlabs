const {test}=require("node:test");
const assert=require("node:assert/strict");
require("../assets/club-map-profile.js");
const {model}=globalThis.AtlasClubProfile;
const club={id:"GB:example",legacyKey:"epl:Example",name:"Example FC",league:"epl"};
test("profile matches use selected club perspective, ignore incomplete/unrelated games and sort newest first",()=>{
 const data=[{clubs:{"epl:Example":{manager:"Coach",foundedYear:1886}}},{teams:{"epl:Example":{matchName:"Example",matches:[
 {date:"2026-10-01",home:"Example",away:"A",homeScore:2,awayScore:0},
 {date:"2026-12-01",home:"B",away:"Example",homeScore:3,awayScore:1},
 {date:"2026-12-02",home:"C",away:"D",homeScore:1,awayScore:1},
 {date:"2026-12-03",home:"Example",away:"A",homeScore:null,awayScore:null},
 {date:"2026-11-01",home:"C",away:"Example FC",homeScore:1,awayScore:1}
 ]}}},{leagues:{epl:{standings:{rows:[{team:"Example FC",rank:2,points:20}]},scorers:{rows:[{team:"Example FC",player:"Player",goals:5},{team:"Other",player:"Not on team",goals:9},{player:"Unknown",goals:9}]}}}},{clubs:{"epl:Example":{overviewKo:"History"}}}];
 const p=model(club,data);
 assert.deepEqual(p.matches.map(x=>[x.opponent,x.own,x.other,x.result]),[["B",1,3,"패"],["C",1,1,"무"],["A",2,0,"승"]]);
 assert.equal(p.p.manager,"Coach");assert.equal(p.standing.rank,2);assert.equal(p.players.length,1);assert.equal(p.founded,1886);assert.equal(p.history,"History");
});
test("unregistered second-division club doesn't inherit first-division data",()=>{
 const p=model({name:"Example",league:"championship",division:2},[{clubs:{}},{teams:{}},{leagues:{}},{clubs:{}}]);
 assert.equal(p.p.manager,undefined);assert.equal(p.standing,undefined);assert.deepEqual(p.matches,[]);assert.deepEqual(p.players,[]);
});
