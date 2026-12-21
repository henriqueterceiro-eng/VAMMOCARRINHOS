async (page) => {
  // Read-only smoke: no login, no inference, no record/permission changes.
  await page.route('https://script.google.com/**',route=>route.abort());
  await page.goto('https://henriqueterceiro-eng.github.io/VAMMOCARRINHOS/vammo_cart_gestor.html?verificar-fotos=20261221');
  const since=new Date(Date.now()-90*86400000).toISOString();
  const response=await page.request.get('https://script.google.com/macros/s/AKfycbx9npOLbFbx0rqiimfhMO35MHf9GMp7sgQX5D4SpDf_wm4jl88vi1CsI_7q0ZXNujeBBg/exec?action=sync&slim=1&desde='+encodeURIComponent(since));
  const data=await response.json();
  if(!Array.isArray(data.records))throw new Error('A origem não retornou histórico.');
  const records=data.records.filter(record=>String(record.carrinho).replace(/\s/g,'').toUpperCase()==='OC16').sort((a,b)=>Date.parse(b.ts)-Date.parse(a.ts));
  const withPhotos=records.filter(record=>['sup','inf','elv'].some(slot=>typeof record.fotos?.[slot]==='string'&&record.fotos[slot].startsWith('https://drive.google.com/')));
  const latest=withPhotos[0];if(!latest)throw new Error('Sem links publicados no período consultado.');
  const photos=[];
  for(const slot of ['sup','inf','elv']) {
    const value=latest.fotos[slot],id=String(value||'').match(/[?&]id=([A-Za-z0-9_-]+)/)?.[1]||String(value||'').match(/\/file\/d\/([A-Za-z0-9_-]+)/)?.[1];
    if(!id){photos.push({slot,linked:false});continue}
    const result=await page.evaluate(url=>new Promise(resolve=>{
      const img=document.createElement('img');img.referrerPolicy='no-referrer';img.alt='Conferência de carregamento';
      const timer=setTimeout(()=>finish({loaded:false,timeout:true}),20000);
      function finish(result){clearTimeout(timer);img.onload=null;img.onerror=null;img.remove();resolve(result)}
      img.onload=()=>finish({loaded:true,width:img.naturalWidth,height:img.naturalHeight});img.onerror=()=>finish({loaded:false});
      document.body.appendChild(img);img.src=url;
    }),'https://drive.google.com/thumbnail?id='+id+'&sz=w640');
    photos.push({slot,linked:true,...result});
  }
  // Return counts only: no image URLs, file IDs, employee data or image contents.
  return {cart:'OC 16',records:records.length,recordsWithPhotos:withPhotos.length,recordsWithoutPhotos:records.length-withPhotos.length,latestPhotoAt:latest.ts,photos,productionTestWrites:0};
}
