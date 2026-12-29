import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

// A new file body gets a new browser cache key, including on GitHub Pages.
export async function versionAssets({write=false,root=process.cwd()}={}) {
  const hashes=new Map(),changes=[];
  let references=0;
  for(const role of ['gestor','checkin','encarregado']) {
    const file='vammo_cart_'+role+'.html',source=await fs.readFile(path.join(root,file),'utf8');
    const matches=[...source.matchAll(/<(?:script|link)\b[^>]*(?:src|href)="(assets\/[^"?#]+\.(?:js|css))(?:\?[^"#]*)?"/gi)];
    let next=source;
    for(const match of matches) {
      const asset=match[1];
      // Hash of the body GitHub Pages serves: the Git blob, with LF. A Windows checkout (core.autocrlf) has CRLF on disk.
      if(!hashes.has(asset))hashes.set(asset,crypto.createHash('sha256').update((await fs.readFile(path.join(root,asset),'utf8')).replace(/\r\n/g,'\n')).digest('hex').slice(0,12));
      const expected=asset+'?v='+hashes.get(asset);
      const updated=match[0].replace(/((?:src|href)=")[^"]+"$/i,'$1'+expected+'"');
      next=next.replace(match[0],updated);references++;
    }
    if(next!==source) {
      changes.push(file);
      if(write)await fs.writeFile(path.join(root,file),next);
    }
  }
  if(changes.length&&!write)throw new Error('Referências de arquivos desatualizadas em '+changes.join(', ')+'. Execute node local/version-assets.mjs --write antes de publicar.');
  return {references,assets:hashes.size,updated:changes,write};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(JSON.stringify(await versionAssets({write:process.argv.includes('--write')})));
