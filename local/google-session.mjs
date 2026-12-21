import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
// Refresh the already authorized session in memory. Never write or log tokens.
export async function googleAccessToken(){
  const credentials=JSON.parse(await fs.readFile(path.join(os.homedir(),'.clasprc.json'),'utf8')),saved=credentials.tokens?.default;
  if(!saved)throw new Error('Renove o login com clasp.cmd login.');
  if(saved.access_token&&saved.expiry_date>Date.now()+60000)return saved.access_token;
  const response=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:saved.client_id,client_secret:saved.client_secret,refresh_token:saved.refresh_token,grant_type:'refresh_token'})});
  const data=await response.json();if(!response.ok||!data.access_token)throw new Error('Sessão Google: '+String(data.error||response.status)+(data.error_subtype?' ('+data.error_subtype+')':''));return data.access_token;
}
