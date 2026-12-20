import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
const site='https://henriqueterceiro-eng.github.io/VAMMOCARRINHOS/';
const manifest=JSON.parse(await fs.readFile('output/site/release-manifest.json','utf8'));
const commit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),hash=buffer=>crypto.createHash('sha256').update(buffer).digest('hex');
const queue=manifest.files.map(f=>f.path),results=[];
await Promise.all(Array.from({length:4},async()=>{while(queue.length){const file=queue.shift(),response=await fetch(new URL(file,site)),body=Buffer.from(await response.arrayBuffer());const expected=execFileSync('git',['show',commit+':'+file],{maxBuffer:20000000});results.push({file,http:response.status,match:response.ok&&hash(body)===hash(expected)});}}));
const excluded=[];for(const file of ['local/demo/runtime.js','backend/presence/Code.gs','hmdm_connector.gs']){const response=await fetch(new URL(file,site));excluded.push({file,http:response.status,excluded:response.status===404});await response.arrayBuffer();}
const report={site,commit,checkedAt:new Date().toISOString(),files:results.sort((a,b)=>a.file.localeCompare(b.file)),excluded,ok:results.every(r=>r.match)&&excluded.every(r=>r.excluded),productionTestWrites:0};
await fs.writeFile('output/release-verification.json',JSON.stringify(report,null,2));
console.log(JSON.stringify({site,commit,files:results.length,matched:results.filter(r=>r.match).length,excluded,ok:report.ok,failures:results.filter(r=>!r.match),productionTestWrites:0}));
if(!report.ok)process.exitCode=1;
