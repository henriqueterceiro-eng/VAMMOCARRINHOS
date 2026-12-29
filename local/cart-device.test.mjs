// Aparelho no registro de carrinho (29/12/2026): roda o código REAL do servidor (cópia do que está no ar,
// local/carrinhos-remote/content.json) com o remendo do bundle, numa planilha simulada.
// Dois sentidos: com o remendo o IMEI é gravado e volta na leitura por período; o mesmo roteiro no código
// sem o remendo não devolve IMEI (prova que o teste enxerga a falta).
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs/promises';
import {carrinhosBundle, CART_DEVICE_ANCHORS} from './carrinhos-bundle.mjs';

// A base é o que está no ar. Depois da 1ª publicação (v54, 29/12/2026) ela já traz o remendo: o teste
// parte do código sem ele, desfazendo exatamente o que o bundle insere (cada trecho aparece uma vez no ar).
const live = JSON.parse(await fs.readFile('local/carrinhos-remote/content.json', 'utf8'));
const unpatch = source => [...CART_DEVICE_ANCHORS].reverse().reduce((src, [from, to]) => {
  assert.equal(src.split(to).length, 2, 'o remendo no ar é o do bundle: ' + from.slice(0, 60));
  return src.split(to).join(from);
}, source);
const remote = {...live, files: live.files.map(f => f.name === 'Código' && f.source.includes('ncDeviceOf_(') ? {...f, source: unpatch(f.source)} : f)};
assert.ok(!remote.files.find(f => f.name === 'Código').source.includes('ncDeviceOf_('), 'o ponto de partida não tem o remendo');
const files = await carrinhosBundle(remote);
const patched = files.find(f => f.name === 'Código').source;
const original = remote.files.find(f => f.name === 'Código').source;
const liveMain = live.files.find(f => f.name === 'Código').source;
if (liveMain.includes('ncDeviceOf_(')) assert.equal(patched, liveMain, 'desfeito e refeito, o remendo dá exatamente o código que está no ar');
const device = files.find(f => f.name === 'CartDevice');
assert.ok(device, 'o bundle leva CartDevice');
assert.equal((patched.match(/ncDeviceOf_\(/g) || []).length, 2, 'linha da aba e JSON usam o aparelho');
assert.ok(patched.includes("aparelho_imei:p.aparelho_imei||''"), 'o envio sem foto (GET) leva o aparelho');
assert.ok(patched.includes('var devRR = ncDeviceColumns_(shRR);'), 'a leitura por período lê K:L');
assert.equal((await carrinhosBundle({files})).find(f => f.name === 'Código').source, patched, 'publicar de novo não remenda duas vezes');
await assert.rejects(carrinhosBundle({files: remote.files.map(f => f.name === 'Código' ? {...f, source: f.source.replace('shRR.getLastRow() - 1, 7).getValues();', 'shRR.getLastRow() - 1, 8).getValues();')} : f)}), /aparelho/, 'âncora sumida recusa a publicação');

// Planilha simulada: apóstrofo inicial = texto (como o Sheets), sem o apóstrofo na leitura.
function fakeSheet(header) {
  const rows = [header.slice()];
  const cell = v => typeof v === 'string' && v.startsWith("'") ? v.slice(1) : v;
  return {
    rows,
    appendRow: values => rows.push(values.map(cell)),
    getLastRow: () => rows.length,
    getLastColumn: () => Math.max(...rows.map(r => { let n = r.length; while (n && (r[n - 1] === '' || r[n - 1] == null)) n--; return n; })),
    getRange: (r, c, nr = 1, nc = 1) => ({
      getValues: () => Array.from({length: nr}, (_, i) => Array.from({length: nc}, (_, j) => (rows[r - 1 + i] || [])[c - 1 + j] ?? '')),
      getValue: () => (rows[r - 1] || [])[c - 1] ?? '',
      setValues: vals => vals.forEach((line, i) => line.forEach((v, j) => { const row = rows[r - 1 + i] || (rows[r - 1 + i] = []); row[c - 1 + j] = cell(v); })),
      setValue: v => { const row = rows[r - 1] || (rows[r - 1] = []); row[c - 1] = cell(v); }
    })
  };
}
const HEADER = ['ID','Tipo','Carrinho','Turno','Mecanico','NC_Count','Timestamp','Foto_Sup','Foto_Inf','Foto_Elv'];

function harness(mainSource) {
  const sheets = {Registros: fakeSheet(HEADER), JSON_Completo: fakeSheet(['ID','JSON'])};
  const ctx = vm.createContext({console, JSON, Date, Math, String, Number, Object, Array, RegExp, Error, parseInt});
  vm.runInContext(mainSource, ctx, {filename: 'Código.gs'});
  vm.runInContext(device.source, ctx, {filename: 'CartDevice.gs'});
  Object.assign(ctx, {
    out: obj => obj,
    getSheet: () => ({getSheetByName: name => sheets[name] || null}),
    aba: name => sheets[name],
    linhaDoId_: (sh, id) => { const i = sh.rows.findIndex((r, k) => k > 0 && String(r[0]) === String(id)); return i > 0 ? i + 1 : 0; },
    salvarFoto: () => '',
    criaNCs_: () => {},
    ncFlowChecklistFields_: data => data.ferramentas || {},
    LockService: {getScriptLock: () => ({waitLock() {}, releaseLock() {}})},
    SpreadsheetApp: {flush() {}}
  });
  return {ctx, sheets};
}

function scenario(mainSource) {
  const {ctx, sheets} = harness(mainSource);
  const ts = '2026-12-29T19:30:00.000Z';
  // 1) envio completo (POST) com aparelho
  ctx.ncLegacyDoPost_({postData: {contents: JSON.stringify({id: 'VMO-A1', ts, tipo: 'checkin', carrinho: 'SB 04', turno: '', mecanico: 'pessoa.um@vammo.com', nc_count: 0, fotos: {}, aparelho_imei: '490154203237518', aparelho_num: 'SB04'})}});
  // 2) envio sem foto (GET) com aparelho
  ctx.ncLegacyDoGet_({parameter: {action: 'post', id: 'VMO-A2', ts, tipo: 'checkout', carrinho: 'SB 04', turno: '', mecanico: 'pessoa.um@vammo.com', nc_count: '0', aparelho_imei: '490154203237518', aparelho_num: '0007'}});
  // 3) app antigo: sem aparelho
  ctx.ncLegacyDoPost_({postData: {contents: JSON.stringify({id: 'VMO-A3', ts, tipo: 'checkin', carrinho: 'OC 03', turno: '', mecanico: 'pessoa.dois@vammo.com', nc_count: 0, fotos: {}})}});
  // 4) arquivo não processado pelo Headwind: marcadores literais não viram aparelho
  ctx.ncLegacyDoPost_({postData: {contents: JSON.stringify({id: 'VMO-A4', ts, tipo: 'checkin', carrinho: 'OC 04', turno: '', mecanico: 'pessoa.tres@vammo.com', nc_count: 0, fotos: {}, aparelho_imei: 'IMEI', aparelho_num: 'DEVICE_NUMBER'})}});
  const range = ctx.ncLegacyDoGet_({parameter: {action: 'registrosRange', ini: '2026-12-29', fim: '2026-12-29'}});
  return {sheets, range};
}

const withPatch = scenario(patched);
// Valores criados dentro do vm têm outro protótipo: compara pelo conteúdo.
const plain = value => JSON.parse(JSON.stringify(value));
const reg = withPatch.sheets.Registros.rows.map(row => [...row]);
assert.deepEqual(reg[0].slice(10), ['Aparelho_IMEI', 'Aparelho_Num'], 'cabeçalho K:L no fim, logo depois de Foto_Elv');
assert.deepEqual(reg[0].slice(0, 10), HEADER, 'colunas antigas intactas');
assert.deepEqual(reg[1].slice(10), ['490154203237518', 'SB04']);
assert.equal(typeof reg[1][10], 'string', 'IMEI gravado como texto');
assert.deepEqual(reg[2].slice(10), ['490154203237518', '0007'], 'GET sem foto leva o aparelho; número com zero à esquerda preservado');
assert.deepEqual(reg[3].slice(10), ['', ''], 'registro sem aparelho deixa K:L vazias');
assert.deepEqual(reg[4].slice(10), ['', ''], 'marcador literal não é aparelho');
const json = withPatch.sheets.JSON_Completo.rows.slice(1).map(r => JSON.parse(r[1]));
assert.deepEqual(json[0].aparelho, {imei: '490154203237518', numero: 'SB04'});
assert.equal(json[2].aparelho, undefined, 'JSON sem aparelho não ganha campo vazio');
const regs = plain(withPatch.range.regs);
assert.equal(regs.length, 4);
assert.deepEqual(regs.filter(r => r.imei).map(r => [r.tipo, r.imei, r.aparelho]), [['checkin', '490154203237518', 'SB04'], ['checkout', '490154203237518', '0007']]);
assert.ok(regs.filter(r => !r.imei).every(r => !('aparelho' in r)), 'leitura não engorda registros sem aparelho');

const withoutPatch = scenario(original);
assert.ok(!withoutPatch.range.regs.some(r => r.imei), 'sem o remendo o IMEI não volta (o teste enxerga a falta)');
assert.equal(withoutPatch.sheets.Registros.rows[1].length, 10, 'sem o remendo a linha tem 10 colunas');

console.log('Aparelho no registro: K:L no fim, texto, GET/POST, sem aparelho, marcador literal, leitura por período e sentido inverso passaram.');
