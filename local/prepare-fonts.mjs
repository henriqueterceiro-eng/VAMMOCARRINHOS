import fs from 'node:fs/promises';
import crypto from 'node:crypto';
const target='assets/fonts';
const response=await fetch('https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700&family=Barlow+Condensed:wght@400;600;700;800;900&display=swap',{headers:{'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'}});
if(!response.ok)throw new Error('Não foi possível ler as fontes oficiais.');
const source=await response.text(),blocks=[...source.matchAll(/\/\* latin \*\/\s*(@font-face\s*\{[^}]+\})/g)].map(m=>m[1]);
if(blocks.length!==9||blocks.some(b=>!b.includes('woff2')))throw new Error('A resposta de fontes não corresponde aos nove pesos WOFF2 esperados.');
await fs.mkdir(target,{recursive:true});let css='/* Barlow · Google Fonts · SIL Open Font License; Latin includes Portuguese. */\n',bytes=0;
for(let block of blocks){const url=block.match(/url\((https:[^)]+)\)/)?.[1];if(!url?.startsWith('https://fonts.gstatic.com/'))throw new Error('Origem de fonte inesperada.');const data=await fetch(url);if(!data.ok)throw new Error('Falha no download da fonte.');const buffer=Buffer.from(await data.arrayBuffer());if(buffer.toString('ascii',0,4)!=='wOF2')throw new Error('Arquivo não é WOFF2.');const name=crypto.createHash('sha256').update(buffer).digest('hex').slice(0,16)+'.woff2';await fs.writeFile(target+'/'+name,buffer);bytes+=buffer.length;css+=block.replace(url,name)+'\n';}
for(const name of ['barlow-OFL.txt','barlowcondensed-OFL.txt'])await fs.writeFile(target+'/'+name,(await fs.readFile('assets/vendor/demo-fonts/'+name,'utf8')).replace(/[ \t]+(?=\r?$)/gm,''));
await fs.writeFile(target+'/fonts.css',css);
console.log(JSON.stringify({weights:blocks.length,bytes,localFonts:true,licenses:true}));
