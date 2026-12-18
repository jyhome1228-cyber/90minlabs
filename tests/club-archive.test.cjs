'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');
const profiles=JSON.parse(read('data/team-profiles.json'));
const history=JSON.parse(read('data/club-heritage.json'));
const leagues={epl:20,laliga:20,seriea:20,bundesliga:18};

test('club archive covers the four requested domestic leagues without changing canonical identifiers',()=>{
 assert.equal(history.version,1);
 assert.deepEqual(history.scope,Object.keys(leagues));
 assert.equal(Object.keys(history.clubs).length,78);
 for(const [league,count] of Object.entries(leagues)){
  const list=Object.entries(history.clubs).filter(([key,c])=>c.league===league);
  assert.equal(list.length,count,league);
  for(const [key,club] of list){
   const parent=profiles.clubs[key];
   assert.ok(parent,'missing source profile: '+key);
   assert.equal(club.id,key);
   assert.equal(club.name,parent.name);
   assert.equal(club.displayNameKo,parent.wikiKo||parent.name);
   assert.equal(club.stadium,parent.stadium||null);
   assert.ok(Array.isArray(club.timeline));
   assert.ok(Array.isArray(club.honours));
   assert.ok(Array.isArray(club.rivalries));
   assert.ok(Array.isArray(club.legends));
   assert.ok(['draft','metadata-only'].includes(club.editorialStatus));
   assert.ok(club.sources.some(s=>s.url.startsWith('https://')));
   for(const event of club.timeline){
    assert.ok(event.year&&event.title&&event.detail);
   }
   for(const rival of club.rivalries){
    assert.ok(history.clubs[rival.clubKey],'unknown rivalry '+rival.clubKey);
   }
  }
 }
});
test('editorial historical records distinguish curated examples from incomplete lists',()=>{
 const curated=Object.values(history.clubs).filter(c=>c.timeline.length>0);
 assert.ok(curated.length>=30);
 assert.ok(curated.every(c=>c.editorialStatus==='draft'));
 assert.match(history.note,/not exhaustive/i);
 assert.ok(Object.values(history.clubs).some(c=>c.editorialStatus==='metadata-only'));
});
test('MY CLUB offers a four-league chooser and links to persistent club profiles',()=>{
 const html=read('mypage.html'),js=read('assets/my-teams.js'),css=read('assets/my-teams.css'),team=read('team.html');
 for(const league of Object.keys(leagues))assert.match(html,new RegExp('data-myteam-league="'+league+'"'));
 for(const id of ['myTeamBrowse','myTeamBrowseCount','myTeamSearch','myTeamSelected'])assert.ok(html.includes('id="'+id+'"'));
 assert.match(js,/const clubUrl=team=>/);
 assert.match(js,/function refreshBrowse\(\)/);
 assert.match(js,/function toggleBrowseClub\(team\)/);
 assert.match(js,/const KEY="90minlabs\.myteams\.v1"/);
 assert.match(team,/MYCLUB_KEY="90minlabs\.myteams\.v1"/);
 assert.match(team,/function renderClubArchive\(record,allClubs\)/);
 assert.match(team,/data\/club-heritage\.json/);
 for(const id of ['clubFollow','clubArchive','clubArchiveBody','clubArchiveSources'])assert.ok(team.includes('id="'+id+'"'));
 assert.match(css,/\.myteam-browse\{/);
 assert.match(html,/assets\/my-teams\.js\?v=20261218-map1/);
});
