import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

// Read-only fallback for clasp installations which try to refresh a usable
// access token immediately. No credentials are written into the repository.
const id = '1C_QQpi4ZyhS7PkfQhCCD9hC6z5J6WTy0t7F8jBzgzTfYLimPDiMo3BJ7';
const credentials = JSON.parse(await fs.readFile(path.join(os.homedir(), '.clasprc.json'), 'utf8'));
const access = credentials.tokens?.default?.access_token;
if (!access) throw new Error('Login do clasp sem token de acesso.');
const response = await fetch('https://script.googleapis.com/v1/projects/' + id + '/content', { headers: { Authorization: 'Bearer ' + access } });
if (!response.ok) throw new Error('Leitura do Apps Script recusada: HTTP ' + response.status);
const data = await response.json();
const target = path.resolve('local/presence-remote');
await fs.mkdir(target, { recursive: true });
const hashes = {};
for (const file of data.files || []) {
  if (!/^[\w .-]+$/.test(file.name)) throw new Error('Nome inesperado no projeto.');
  const suffix = file.type === 'SERVER_JS' ? '.gs' : file.type === 'HTML' ? '.html' : '.json';
  await fs.writeFile(path.join(target, file.name + suffix), file.source);
  hashes[file.name + suffix] = crypto.createHash('sha256').update(file.source).digest('hex');
}
await fs.writeFile(path.join(target, 'source-hashes.json'), JSON.stringify(hashes, null, 2));
console.log(JSON.stringify({ files: Object.keys(hashes), sourceRead: true }));
