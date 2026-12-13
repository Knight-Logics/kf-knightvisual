'use strict';
const $=id=>document.getElementById(id), enc=new TextEncoder(), dec=new TextDecoder(), refs=[];
let state=[], source='', busy=false;
const mimeExt={jpeg:'jpg',png:'png',webp:'webp'};
const hash=async bytes=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
function parse(s) {
  const a=[];let r=[],v='',q=false,closed=false;
  for(let i=0;i<s.length;i++){const c=s[i];
    if(q){if(c==='"'&&s[i+1]==='"'){v+='"';i++;} else if(c==='"'){q=false;closed=true;}else v+=c;continue;}
    if(c===','||c==='\n'||c==='\r'){r.push(v.trim());v='';closed=false;if(c!==','){if(c==='\r'&&s[i+1]==='\n')i++;if(r.some(Boolean))a.push(r);r=[];}continue;}
    if(closed)throw Error('Invalid text after CSV quote');
    if(c==='"'){if(v)throw Error('Unexpected CSV quote');q=true;}else v+=c;
  }
  if(q)throw Error('Unclosed CSV quote');r.push(v.trim());if(r.some(Boolean))a.push(r);
  const h=a.shift()?.map(x=>x.toLowerCase())||[];
  if(!h.includes('sku')||!h.includes('filename')||new Set(h).size!==h.length)throw Error('CSV requires unique sku and filename headers.');
  if(!a.length||a.length>100)throw Error('Use 1–100 CSV rows.');
  return a.map(row=>{if(row.length!==h.length)throw Error('CSV row has a different number of fields than the header.');return Object.fromEntries(h.map((x,i)=>[x,row[i]]));});
}
function kind(b){return b[0]===255&&b[1]===216&&b[2]===255?'jpeg':b[0]===137&&dec.decode(b.slice(1,4))==='PNG'?'png':dec.decode(b.slice(0,4))==='RIFF'&&dec.decode(b.slice(8,12))==='WEBP'?'webp':null;}
async function inspect(f){
  if(f.size>16*1024*1024)throw Error('Over 16 MiB input limit.');
  const bytes=new Uint8Array(await f.arrayBuffer()),fmt=kind(bytes);
  if(!fmt)throw Error('Unsupported image bytes.');
  const blob=new Blob([bytes],{type:'image/'+fmt}), bm=await createImageBitmap(blob);
  const w=bm.width,h=bm.height;bm.close();
  const url=URL.createObjectURL(blob);refs.push(url);
  return {bytes,fmt,w,h,url,sha256:await hash(bytes)};
}
function ready(r){return r.confirm&&r.image&&!r.hold.length&&(!r.fix.length||$('normalize').checked);}
function update(){
  $('export').disabled=busy||!state.some(ready);
  $('report').disabled=busy||!state.length;
  $('scan').disabled=busy;$('demo').disabled=busy;
}
function render(){
  const tbody=$('rows');tbody.replaceChildren();
  const td=(tr,x,cl)=>{let c=tr.insertCell();c.className=cl||'';c.dataset.label=['SKU','Image','Dimensions','Checks','Confirm identity'][c.cellIndex];c.textContent=x;return c;};
  state.forEach(r=>{const tr=tbody.insertRow();td(tr,r.sku+(r.variant?' · '+r.variant:'')); const c=td(tr,r.filename);
    if(r.image){const im=new Image();im.src=r.image.url;im.alt='';c.prepend(im);}
    td(tr,(r.width&&r.height?r.width+'×'+r.height:'not declared')+' → '+(r.image?r.image.w+'×'+r.image.h:'—'));
    td(tr,[...r.hold,...r.fix,...r.review].join(' · ')||'Ready for identity check',r.hold.length||r.fix.length?'hold':r.review.length?'review':'ready');
    const box=document.createElement('input');box.type='checkbox';box.className='ac';box.disabled=!!r.hold.length;box.setAttribute('aria-label','Confirm '+r.sku);
    box.onchange=()=>{r.confirm=box.checked;update();};td(tr,'').append(box);
  });$('audit').hidden=!state.length;
}
async function run(f,images){
  if(busy)return;busy=true;state=[];source='';refs.splice(0).forEach(URL.revokeObjectURL);render();update();
  $('status').textContent='Checking original image bytes and SKU mapping…';$('normalize').checked=false;
  try{
    if(!f||!images.length)throw Error('Choose one CSV and its original image files.');
    if(f.size>1024*1024||images.length>100||images.reduce((s,x)=>s+x.size,0)>100*1024*1024)throw Error('Input limit: 1 MiB CSV, 100 images and 100 MiB total.');
    source=await f.text();const data=parse(source), files=new Map(), seen=new Map(), cache=new Map();
    for(const x of images){let k=x.name.toLowerCase();files.set(k,files.has(k)?null:x);}
    for(const r of data){let k=(r.sku||'').toLowerCase();seen.set(k,(seen.get(k)||0)+1);}
    for(const r of data){let {sku='',filename='',width='',height='',variant=''}=r;const entry={sku,filename,width,height,variant,hold:[],fix:[],review:[],confirm:false};
      const key=filename.toLowerCase(), f=files.get(key);
      if(!sku||seen.get(sku.toLowerCase())!==1)entry.hold.push('Missing or duplicate SKU');
      if(!f)entry.hold.push(files.has(key)?'Ambiguous source filename':'Source image missing');
      else try {
        if(!cache.has(key))cache.set(key,inspect(f));const im=entry.image=await cache.get(key);
        const ext=filename.split('.').pop().toLowerCase();if(!(im.fmt==='jpeg'?['jpg','jpeg'].includes(ext):ext===mimeExt[im.fmt]))entry.fix.push('Extension does not match '+im.fmt.toUpperCase());
        if((width||height)&&(Number(width)!==im.w||Number(height)!==im.h))entry.fix.push('Declared size mismatch');
        if(Math.min(im.w,im.h)<500||im.w*im.h>64000000)entry.hold.push('Outside 500px minimum / 64MP maximum');
        else if(Math.min(im.w,im.h)<1500)entry.review.push('Below 1500px recommendation');
      }catch(e){entry.hold.push(e.message||'Unreadable image');}
      state.push(entry);
    }
    const counts=new Map();for(const r of state)if(r.image)counts.set(r.image.sha256,(counts.get(r.image.sha256)||0)+1);
    for(const r of state)if(r.image&&counts.get(r.image.sha256)>1)r.review.push('Same image bytes on multiple SKUs; confirm identity');
    $('status').textContent=state.length+(state.length===1?' row checked':' rows checked')+' · '+state.filter(r=>r.hold.length).length+' blocked · '+state.filter(r=>r.fix.length).length+' need corrections · '+state.filter(r=>r.review.length).length+' advisories.';
  }catch(e){state=[];$('status').textContent=e.message||'Could not read files.';}
  busy=false;render();update();
}
function save(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),10000);}
function record(r){return {sku:r.sku,filename:r.filename,variant:r.variant,declared:[r.width,r.height],observed:r.image?{width:r.image.w,height:r.image.h,format:r.image.fmt,sha256:r.image.sha256}:null,blocked:r.hold,corrections:r.fix,review:r.review,identity_confirmed:r.confirm};}
function quote(v){v=String(v);if(/^[=+\-@\t\r]/.test(v))v="'"+v;return '"'+v.replaceAll('"','""')+'"';}
const csv=rows=>rows.map(row=>row.map(quote).join(',')).join('\r\n')+'\r\n';
function zip(entries){
  const local=[],central=[];let offset=0,sz=0;
  const head=(n,values)=>{const b=new Uint8Array(n),v=new DataView(b.buffer);for(const [off,len,num] of values)len===4?v.setUint32(off,num,true):v.setUint16(off,num,true);return b;};
  const table=Uint32Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=(n>>>1)^((n&1)?0xedb88320:0);return n;});
  for(const [name,data] of entries){const f=enc.encode(name),b=typeof data==='string'?enc.encode(data):data;let c=-1;for(const k of b)c=(c>>>8)^table[(c^k)&255];c=(c^-1)>>>0;
    const lc=head(30,[[0,4,0x04034b50],[4,2,20],[14,4,c],[18,4,b.length],[22,4,b.length],[26,2,f.length]]);
    const cd=head(46,[[0,4,0x02014b50],[4,2,20],[6,2,20],[16,4,c],[20,4,b.length],[24,4,b.length],[28,2,f.length],[42,4,offset]]);
    local.push(lc,f,b);central.push(cd,f);offset+=lc.length+f.length+b.length;sz+=cd.length+f.length;
  }
  const end=head(22,[[0,4,0x06054b50],[8,2,entries.length],[10,2,entries.length],[12,4,sz],[16,4,offset]]);
  return new Blob([...local,...central,end],{type:'application/zip'});
}
$('scan').onclick=()=>run($('mapping').files[0],[...$('images').files]);
$('normalize').onchange=update;
$('report').onclick=()=>save(new Blob([JSON.stringify(state.map(record),null,2)],{type:'application/json'}),'catalog-audit.json');
$('export').onclick=async()=>{
  const chosen=state.filter(ready);if(!chosen.length||busy)return;busy=true;update();
  try{
    const files=[],mapping=[['sku','filename','width','height','variant','sha256']],manifest=[];
    for(let i=0;i<chosen.length;i++){const r=chosen[i],im=r.image,name='images/'+String(i+1).padStart(3,'0')+'.'+mimeExt[im.fmt];
      if(await hash(im.bytes)!==im.sha256)throw Error('Image bytes changed before export.');
      files.push([name,im.bytes]);mapping.push([r.sku,name,im.w,im.h,r.variant,im.sha256]);manifest.push({...record(r),exported_file:name,exported_sha256:im.sha256});
    }
    save(zip([...files,['release.csv',csv(mapping)],['original-mapping.csv',source],['manifest.json',JSON.stringify({mode:'byte-preserving copy',records:manifest},null,2)]]),'catalog-release.zip');
    $('status').textContent='Exported '+chosen.length+' confirmed rows. Image bytes copied unchanged.';
  }catch(e){$('status').textContent='Export stopped: '+e.message;}
  busy=false;update();
};
$('demo').onclick=async()=>{
  if(busy)return;
  function file(n,w,h,color,type){return new Promise(resolve=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.fillStyle='#10212c';x.fillRect(0,0,w,h);x.fillStyle=color;x.fillRect(w*.24,h*.24,w*.52,h*.52);x.fillStyle='#10212c';x.font=Math.floor(w/10)+'px sans-serif';x.textAlign='center';x.fillText('DEMO',w/2,h*.54);c.toBlob(b=>resolve(new File([b],n,{type:b.type})),type);});}
  const f=await Promise.all([file('copper.jpg',1500,1500,'#c87753','image/webp'),file('silver.png',1500,1500,'#c4d2d9','image/png'),file('mini.png',320,320,'#77e3ba','image/png')]);
  const m=new File(['sku,filename,width,height,variant\nLAB-A,copper.jpg,600,600,Copper\nLAB-B,silver.png,1500,1500,Silver 10\nLAB-C,silver.png,1500,1500,Silver 14\nLAB-D,mini.png,320,320,Mini\nLAB-E,absent.jpg,,,Absent\n'],'sample.csv');
  run(m,f);
};
