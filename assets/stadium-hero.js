/* Stadium imagery: curated Commons photos, then exact article + geographic match + license check. */
(function(root){"use strict";
const curated={"Etihad Stadium":{"url":"https://upload.wikimedia.org/wikipedia/commons/thumb/2/2f/Etihad_Man._City_Stadium.jpg/1280px-Etihad_Man._City_Stadium.jpg","file":"https://commons.wikimedia.org/wiki/File:Etihad_Man._City_Stadium.jpg","author":"Vojta.zurek","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/"},"Emirates Stadium":{"url":"https://upload.wikimedia.org/wikipedia/commons/thumb/b/bc/Emirates_Stadium_aerial_2020-07.jpg/1280px-Emirates_Stadium_aerial_2020-07.jpg","file":"https://commons.wikimedia.org/wiki/File:Emirates_Stadium_aerial_2020-07.jpg","author":"Ed g2s","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/"},"Tottenham Hotspur Stadium":{"url":"https://upload.wikimedia.org/wikipedia/commons/thumb/e/e9/Outside_Tottenham_Stadium_%2849070797756%29.jpg/1280px-Outside_Tottenham_Stadium_%2849070797756%29.jpg","file":"https://commons.wikimedia.org/wiki/File:Outside_Tottenham_Stadium_%2849070797756%29.jpg","author":"Daniel","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/"},"Old Trafford":{"url":"https://upload.wikimedia.org/wikipedia/commons/thumb/e/ed/Manchester_United_Old_Trafford.jpg/1280px-Manchester_United_Old_Trafford.jpg","file":"https://commons.wikimedia.org/wiki/File:Manchester_United_Old_Trafford.jpg","author":"Arne Müseler / arne-mueseler.com","license":"CC BY-SA 3.0/de","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/de/"},"Coventry Building Society Arena":{"url":"https://upload.wikimedia.org/wikipedia/commons/c/c8/The_Ricoh_Arena_in_Coventry_-_geograph.org.uk_-_5167797.jpg","file":"https://commons.wikimedia.org/wiki/File:The_Ricoh_Arena_in_Coventry_-_geograph.org.uk_-_5167797.jpg","author":"Steve Daniels","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0/"},"MKM Stadium":{"url":"https://upload.wikimedia.org/wikipedia/commons/thumb/6/68/MKM_Stadium_Eastern_Outside_View_L%2C_Kingston_upon_Hull_Mar26.jpg/1280px-MKM_Stadium_Eastern_Outside_View_L%2C_Kingston_upon_Hull_Mar26.jpg","file":"https://commons.wikimedia.org/wiki/File:MKM_Stadium_Eastern_Outside_View_L%2C_Kingston_upon_Hull_Mar26.jpg","author":"Hullian111","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/"},"Anfield":{"url":"https://upload.wikimedia.org/wikipedia/commons/thumb/5/5f/Anfield_Football_Stadium_-_geograph.org.uk_-_6297562.jpg/1280px-Anfield_Football_Stadium_-_geograph.org.uk_-_6297562.jpg","file":"https://commons.wikimedia.org/wiki/File:Anfield_Football_Stadium_-_geograph.org.uk_-_6297562.jpg","author":"Christine Matthews","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0/"}};
const norm=x=>String(x||"").normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g,"");
const titleAliases={"MKM Stadium":"MKM Stadium","Etihad Stadium":"City of Manchester Stadium","Coventry Building Society Arena":"Coventry Building Society Arena","Spotify Camp Nou":"Camp Nou","Santiago Bernabéu Stadium":"Santiago Bernabéu Stadium"};
function nearby(a,b){
 if(!a||!b||![a.lat,a.lng,b.lat,b.lon].every(Number.isFinite))return false;
 const d=Math.hypot((a.lat-b.lat)*111,(a.lng-b.lon)*111*Math.cos(a.lat*Math.PI/180));return d<35;
}
async function query(base,params){
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),7000);
 try{const r=await root.fetch(base+"?"+new URLSearchParams({...params,format:"json",origin:"*"}),{signal:abort.signal});if(!r.ok)throw Error("HTTP "+r.status);return await r.json();}finally{clearTimeout(timer);}
}
function plain(x){return new DOMParser().parseFromString(String(x||""),"text/html").body.textContent.trim();}
async function resolve(profile,catalog){
 const stadium=profile.stadium;if(!stadium)return null;
 if(curated[stadium])return curated[stadium];
 const club=catalog?.clubs?.find(c=>c.league===profile.league&&norm(c.name)===norm(profile.name));
 if(!club)return null;
 const title=titleAliases[stadium]||stadium;
 const w=await query("https://en.wikipedia.org/w/api.php",{action:"query",titles:title,redirects:"1",prop:"pageimages|coordinates|pageprops|extracts",exintro:"1",explaintext:"1",piprop:"name",pilicense:"free"});
 const page=Object.values(w.query?.pages||{}).find(p=>!p.missing);
 if(!page||page.pageprops?.disambiguation!==undefined||!page.pageimage||!nearby(club,page.coordinates?.[0])||!/(stadium|football ground|sports venue|arena)/i.test(page.extract||""))return null;
 if(!/\.(jpe?g|png|webp)$/i.test(page.pageimage))return null;
 const d=await query("https://commons.wikimedia.org/w/api.php",{action:"query",titles:"File:"+page.pageimage,prop:"imageinfo",iiprop:"url|extmetadata|size|mime",iiurlwidth:"1280"});
 const image=Object.values(d.query?.pages||{})[0]?.imageinfo?.[0],meta=image?.extmetadata||{};
 const license=plain(meta.LicenseShortName?.value),author=plain(meta.Artist?.value),licenseUrl=plain(meta.LicenseUrl?.value);
 const url=image?.thumburl||image?.url,file=image?.descriptionurl;
 if(!url||!file||!/^https:\/\/upload\.wikimedia\.org\//.test(url)||!/^https:\/\/commons\.wikimedia\.org\//.test(file)||!/^image\/(jpeg|png|webp)$/.test(image.mime)||!author||!/^CC (BY(?:-SA)? [1-4]\.0|0)\b/i.test(license)&&!/public domain/i.test(license))return null;
 if(image.width<1200||image.height<600||image.width/image.height<1.15)return null;
 return {url,file,author,license,licenseUrl:/^https:\/\//.test(licenseUrl)?licenseUrl:null};
}
function quality(width,height,boxWidth=0,boxHeight=0){
 return [width,height,boxWidth,boxHeight].every(Number.isFinite)&&width>=1200&&height>=600&&width/height>=1.15&&width>=boxWidth*1.1&&height>=boxHeight*1.1;
}
async function render(profile){
 const hero=root.document.querySelector(".hero"),pic=root.document.getElementById("stadiumHeroImage"),credit=root.document.getElementById("stadiumHeroCredit"),name=root.document.getElementById("stadiumHeroName");if(!hero||!pic||!credit||!name)return;
 name.textContent=profile.stadium||"";
 let photo=curated[profile.stadium];
 if(!photo){try{const c=await (root.NinetyMinData?.get("data/club-map.json")||root.fetch("./data/club-map.json").then(r=>r.json()));photo=await resolve(profile,c);}catch{}}
 if(!photo)return;
 const frame=pic.parentElement;
 const conceal=()=>{pic.hidden=true;credit.hidden=true;hero.classList.remove("has-stadium-photo");};
 const assess=()=>{const bounds=frame.getBoundingClientRect();if(!quality(pic.naturalWidth,pic.naturalHeight,bounds.width,bounds.height)){conceal();return false;}hero.classList.add("has-stadium-photo");pic.hidden=false;credit.hidden=false;return true;};
 pic.onload=()=>{if(!assess())return;const file=root.document.createElement("a");file.href=photo.file;file.target="_blank";file.rel="noopener noreferrer";file.textContent=photo.author+" · Wikimedia Commons";const lic=root.document.createElement(photo.licenseUrl?"a":"span");if(photo.licenseUrl){lic.href=photo.licenseUrl;lic.target="_blank";lic.rel="noopener noreferrer";}lic.textContent=photo.license;credit.replaceChildren(file,root.document.createTextNode(" · "),lic,root.document.createTextNode(" · 화면에 맞게 표시"));};
 pic.onerror=conceal;
 root.addEventListener("resize",()=>{if(!pic.hidden)assess();},{passive:true});
 pic.alt=profile.stadium;pic.src=photo.url;
}
root.StadiumHero=Object.freeze({render,nearby,resolve,quality});
})(typeof window!=="undefined"?window:globalThis);
