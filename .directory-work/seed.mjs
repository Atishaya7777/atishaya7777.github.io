import fs from 'node:fs/promises';
import {parse} from 'parse5';
const registry=JSON.parse(await fs.readFile('directory/registry.json','utf8'));
const kids=n=>n.childNodes||[];
const attr=(n,k)=>(n.attrs||[]).find(a=>a.name===k)?.value||'';
const cls=(n,c)=>attr(n,'class').split(/\s+/).includes(c);
const text=n=>n.nodeName==='#text'?n.value:['script','style'].includes(n.tagName)?'':kids(n).map(text).join(' ').replace(/\s+/g,' ').trim();
const all=(n,f)=>[...(f(n)?[n]:[]),...kids(n).flatMap(c=>all(c,f))];
const first=(n,f)=>all(n,f)[0];
const norm=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const slug=s=>norm(s).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const counts={}; const extracted=[];
for (const u of registry) {
 const professors=[];
 for(const r of u.rosters) {
  let html;try{html=await fs.readFile(`/tmp/grad-${u.id}-${r.discipline}.html`,'utf8')}catch{continue}
  if(u.id==='mcgill'&&r.discipline==='cs') html=html.slice(html.indexOf('<h2 id=professors>'),html.indexOf('<h2 id=faculty-lecturers>')>0?html.indexOf('<h2 id=faculty-lecturers>'):undefined);
  const d=parse(html);let rows=[];
  if(u.id==='manitoba') rows=all(d,n=>n.tagName==='li'&&cls(n,'grid__item')).map(n=>({n,name:text(first(n,x=>x.tagName==='strong')||{}),url:attr(first(n,x=>x.tagName==='a')||{},'href'),role:text(n),interests:[]}));
  if(u.id==='ubc'&&r.discipline==='cs') rows=all(d,n=>n.tagName==='tr').map(n=>{const a=first(n,x=>x.tagName==='a'&&cls(x,'contact-content-name'));const area=first(n,x=>attr(x,'class').includes('research-areas'));return {n,name:a?text(a):'',url:attr(a||{},'href'),role:text(first(n,x=>cls(x,'contact-content-job-title'))||{}),interests:area?all(area,x=>x.tagName==='a').map(text):[]}});
  if(u.id==='toronto'&&r.discipline==='cs')rows=all(d,n=>n.tagName==='tr').map(n=>{const td=kids(n).filter(x=>x.tagName==='td');const a=td[0]&&first(td[0],x=>x.tagName==='a');return{n,name:a?text(a):'',url:attr(a||{},'href'),role:td[0]?text(td[0]):'',interests:td[2]?[text(td[2]).replace(/^Research Areas:\s*/,'')]:[]}});
  if(u.id==='waterloo')rows=all(d,n=>cls(n,'uw-contact')).map(n=>{const h=first(n,x=>cls(x,'uw-contact__h2'));const a=h&&first(h,x=>x.tagName==='a');return{n,name:h?text(h):'',url:attr(a||{},'href'),role:text(first(n,x=>cls(x,'uw-contact__position'))||{}),interests:[]}});
  if(u.id==='mcgill'&&r.discipline==='cs')rows=all(d,n=>n.tagName==='div'&&attr(n,'id')&&cls(n,'list-group')).map(n=>{const h=first(n,x=>x.tagName==='h4');const a=first(n,x=>x.tagName==='a'&&text(x)==='Website');return{n,name:h?text(h):'',url:attr(a||{},'href'),role:'Professor',interests:all(n,x=>x.tagName==='p').map(text)}});
  if(u.id==='mcgill'&&r.discipline==='math')rows=all(d,n=>n.tagName==='tr').map(n=>{const td=kids(n).filter(x=>x.tagName==='td');const a=td[0]&&first(td[0],x=>x.tagName==='a');const raw=td[0]?text(td[0]):'';const [last,...rest]=raw.split(',');return{n,name:rest.length?`${rest.join(',').trim()} ${last.trim()}`:'',raw,url:attr(a||{},'href'),role:'Professor',interests:[]}});
  if(u.id==='alberta')rows=all(d,n=>n.tagName==='tr').map(n=>{const td=kids(n).filter(x=>x.tagName==='td');const a=td[0]&&first(td[0],x=>x.tagName==='a');const raw=a?text(a):'';const [last,...rest]=raw.split(',');return {n,name:rest.length?`${rest.join(',').trim()} ${last.trim()}`:'',raw,url:attr(a||{},'href'),role:td[1]&&td[2]&&text(td[2]).includes(r.discipline==='cs'?'Computing Science':'Mathematics & Statistical Sciences')?text(td[1]):'',interests:[]}});
  let picked=0;const limit=(u.id==='ubc'?20:u.id==='toronto'?18:12);
  for(const row of rows) {
   if(!row.name||!/(Professor|^Faculty$)/i.test(row.role)||/emerit|adjunct|teach|lecturer|instructor|visiting|retire/i.test(row.role))continue;
   if(u.id==='waterloo'&&r.discipline==='math'&&row.role!=='Faculty')continue;
   const id=`${u.id}-${slug(row.name)}`;if(professors.some(p=>p.id===id))continue;
   if(row.name.length>70)continue;
   const url=row.url?new URL(row.url,r.url).href:r.url;
   const raw=row.raw||row.name;
   const p={id,name:row.name,sortName:row.raw||row.name.split(/\s+/).at(-1)+', '+row.name,universityId:u.id,department:r.department,disciplines:[r.discipline],interests:row.interests.filter(Boolean),links:[{kind:'university',url:r.url,label:'Institutional faculty roster'},...(url!==r.url?[{kind:new URL(url).hostname.endsWith(u.id==='manitoba'?'umanitoba.ca':u.id==='waterloo'?'uwaterloo.ca':u.id==='mcgill'?'mcgill.ca':u.id==='ubc'?'ubc.ca':u.id==='alberta'?'ualberta.ca':'utoronto.ca')?'university':'personal',url,label:'Original profile'}]:[])],identityEvidence:{url:r.url,quote:raw,checkedAt:new Date().toISOString(),sourceDate:null},recruitment:[],funding:[],applicationInstructions:null,conflicts:[],portrait:null};
   professors.push(p);extracted.push({id,name:p.name,discipline:r.discipline,url,role:row.role});picked++;if(picked>=limit)break;
  }
  counts[`${u.id}-${r.discipline}`]=picked;
 }
 const coverage='Partial pilot: selected research faculty from the '+[...new Set(professors.map(p=>p.department))].join(' and ')+'. Identity and affiliation are sourced from institutional rosters; graduate recruitment and funding remain unknown unless separately supported. Individual supervision eligibility and departmental completeness have not been established.';
 await fs.mkdir('src/data/grad-directory',{recursive:true});
 await fs.writeFile(`src/data/grad-directory/${u.id}.json`,JSON.stringify({schemaVersion:1,university:{id:u.id,name:u.name,province:u.province},coverage,professors},null,2)+'\n');
}
console.log(counts);console.log('Total',extracted.length);
