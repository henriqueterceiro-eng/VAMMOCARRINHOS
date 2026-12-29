// Aparelho que fez o registro de carrinho (29/12/2026).
// O ícone do check-in no launcher do Headwind abre um arquivo gravado no próprio celular com o
// IMEI e o número do aparelho; o app manda os dois em cada registro. O líder usa isso para ver
// quem está com cada celular. O IMEI não muda; o número e o responsável mudam.
// Colunas novas no FIM da aba Registros: K = Aparelho_IMEI, L = Aparelho_Num.

var NC_DEVICE_COL = 11;

function ncDeviceOf_(data) {
  var d = data || {}, ap = d.aparelho || {};
  var imei = String(d.aparelho_imei || ap.imei || '').replace(/\D/g, '');
  var numero = String(d.aparelho_num || ap.numero || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 40);
  if (imei.length < 14 || imei.length > 17) imei = '';
  // Arquivo que o Headwind não processou chega com o marcador literal.
  if (numero === 'DEVICE_NUMBER') numero = '';
  return { imei: imei, numero: numero };
}

// Apóstrofo = texto: o IMEI não vira número (nem notação científica) e um número começando com "="
// não vira fórmula. O apóstrofo não volta na leitura.
function ncDeviceCells_(ap) {
  return [ap && ap.imei ? "'" + ap.imei : '', ap && ap.numero ? "'" + ap.numero : ''];
}

function ncDeviceHeader_(sh) {
  if (sh.getLastColumn() < NC_DEVICE_COL + 1) sh.getRange(1, NC_DEVICE_COL, 1, 2).setValues([['Aparelho_IMEI', 'Aparelho_Num']]);
}

// Colunas K:L das linhas de dados, ou null quando ainda não existem (nenhum registro com aparelho).
function ncDeviceColumns_(sh) {
  var n = sh.getLastRow() - 1;
  if (n < 1 || sh.getLastColumn() < NC_DEVICE_COL + 1) return null;
  return sh.getRange(2, NC_DEVICE_COL, n, 2).getValues();
}
