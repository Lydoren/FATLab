// 交付包 v1 只在浏览器中处理。清单记录所选文件的原路径、兼容路径和原始字节校验值。
// 多个来源共享同一套路径规则，预览与提交必须按相同的文件顺序调用。
const parcelLimit=64*1024*1024, parcelFormat='FAT-Lab-Parcel/1';
function parcelAssert(ok,why){if(!ok)throw Error(why)}
function parcelTitle(s){
 parcelAssert(typeof s==='string'&&s.length<=256,'请填写 1 至 80 个字的交付标题。');
 const t=s.trim();
 parcelAssert(t&&Array.from(t).length<=80&&!/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069\ud800-\udfff]/u.test(t),'标题限 1 至 80 个字，不能包含换行或控制字符。');
 return t;
}
function parcelPaths(rows){
 parcelAssert(Array.isArray(rows)&&rows.length>=1&&rows.length<=512,'每个交付包请选择 1 至 512 个文件。');
 const enc=new TextEncoder();
 const sources=rows.map((r,i)=>{
  const p=r?.path;
  parcelAssert(typeof p==='string'&&p.length&&p.length<=4096&&enc.encode(p).length<=4096&&
   !/^[a-z]:|[\\\u0000-\u001f\u007f\ud800-\udfff]/iu.test(p)&&
   p.split('/').every(s=>s&&s!=='.'&&s!=='..'),'第 '+(i+1)+' 项的原路径不合法或超过 4 096 字节。');
  return p;
 });
 // 将分隔符映射到比合法字符都小的哨兵，相邻比较即可识别文件与其后代同在的冲突。
 const ordered=sources.map(p=>p.replaceAll('/','\x01')).sort();
 for(let i=1;i<ordered.length;i++){
  const prev=ordered[i-1],name=prev.replaceAll('\x01','/').slice(0,120);
  parcelAssert(ordered[i]!==prev,'原路径重复，请只保留一份。'+name);
  parcelAssert(!ordered[i].startsWith(prev+'\x01'),'原路径同时指向文件和目录。'+name);
 }
 const device=/^(?:con|prn|aux|nul|clock\$|conin\$|conout\$|(?:com|lpt)[0-9¹²³]) *(?:\.|$)/i;
 const folder=base=>({base,dirs:new Map(),used:new Set()});
 const root=folder('files/');
 function allocate(d,raw,isDir){
  let s=raw.replace(/[:*?"<>|？＊\u202a-\u202e\u2066-\u2069]/g,'_').replace(/^ +|[. ]+$/g,'')||'_';
  if(device.test(s))s='_'+s;
  const dot=s.lastIndexOf('.');
  const ext=!isDir&&dot>0&&s.length-dot<=20?s.slice(dot):'',stem=s.slice(0,s.length-ext.length);
  // 留一个字符和一个字节以便截断后恰好得到保留名称时仍能加前缀。
  const budget=(isDir?158:200)-d.base.length;
  for(let n=1;;n++){
   const tail=(n===1?'':' ('+n+')')+ext;
   let head='',left=254-enc.encode(tail).length;
   for(const c of stem){
    left-=enc.encode(c).length;
    if(left<0||head.length+c.length+tail.length>=budget)break;
    head+=c;
   }
   const base=(!tail?head.replace(/[. ]+$/,''):head)||'_';
   let part=base+tail;
   if(device.test(part))part='_'+part;
   const key=part.normalize('NFC').toUpperCase();
   if(!d.used.has(key)){d.used.add(key);return d.base+part}
  }
 }
 return sources.map(p=>{
  const names=p.split('/'),leaf=names.pop();
  let parent=root;
  for(const name of names){
   // 超过目录预算时保留已经生成的上层路径，余下目录由清单记录，文件在该层统一避重。
   if(parent.base.length>144)break;
   if(!parent.dirs.has(name))parent.dirs.set(name,folder(allocate(parent,name,true)+'/'));
   parent=parent.dirs.get(name);
  }
  return allocate(parent,leaf,false);
 });
}
function parcelCRC(a){return crc32(a).toString(16).toUpperCase().padStart(8,'0')}
function parcelManifest(title,files){
 const total=files.reduce((sum,file)=>sum+file.bytes,0);
 parcelAssert(total<=parcelLimit,'交付的文件正文合计不能超过 64 MiB。');
 return {format:parcelFormat,title:parcelTitle(title),bytes:total,files};
}
function parcelJSON(m){return JSON.stringify(m,null,2)+'\n'}
// 索引由清单确定性生成。动态文字只放入转义后的文本节点，链接只指向 files/ 内编码后的路径。
function parcelIndex(m){
 const text=s=>s.replace(/[\u202a-\u202e\u2066-\u2069]/g,c=>'\\u'+c.charCodeAt(0).toString(16))
  .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
 const title=text(m.title),changed=m.files.filter(f=>f.packed!=='files/'+f.path).length;
 const size=n=>n>=1048576?(n/1048576).toFixed(2)+' MiB':n>=1024?(n/1024).toFixed(1)+' KiB':n+' B';
 const count=m.files.length;
 const items=m.files.map((f,i)=>{
  const adjusted=f.packed!=='files/'+f.path;
  const name=f.packed.slice(f.packed.lastIndexOf('/')+1),dir=f.packed.slice(0,f.packed.lastIndexOf('/')+1);
  const href=f.packed.split('/').map(s=>encodeURIComponent(s).replaceAll("'",'%27')).join('/');
  const open=/\.(?:pdf|txt|png|jpe?g|gif|webp|bmp|csv|log|md|docx?|xlsx?|pptx?|mp3|mp4|webm|wav)$/i.test(name);
  return '<tr><td class="num">'+String(i+1).padStart(2,'0')+'</td><td class="file"><a href="'+href+'" '+
   (open?'target="_blank" rel="noopener noreferrer"':'download')+'>'+text(name)+'</a><small>'+text(dir)+'</small>'+
   (adjusted?'<small class="origin">原路径　'+text(f.path)+'</small>':'')+'</td>'+
   '<td class="size" title="'+f.bytes+' B">'+size(f.bytes)+'</td><td class="code">'+f.crc32+'</td></tr>';
 }).join('\n');
 const html=[
 '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">',
 '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">',
 '<title>'+title+' · 文件索引</title><style>',
 '*{box-sizing:border-box}body{margin:0;background:#f2f6f8;color:#183449;font:15px/1.6 "Segoe UI","Microsoft YaHei UI",sans-serif}',
 'main{max-width:1040px;padding:42px 28px;margin:auto}header,.bar,footer{display:flex;align-items:center;gap:13px;flex-wrap:wrap;justify-content:space-between}',
 'header{font-size:14px;color:#587184}header b{display:flex;align-items:center;gap:10px;font-size:19px;color:#163449}svg{width:29px;height:30px}',
 'section{margin-top:20px;overflow:hidden;border:1px solid #dce5eb;border-radius:16px;background:#fff;box-shadow:0 6px 22px #14344806}',
 '.hero{background:#14354a;color:#fff;padding:29px 32px}.hero small{color:#80e6ce;font-size:14px}h1{margin:5px 0 10px;font-size:clamp(23px,4vw,31px);line-height:1.35;overflow-wrap:anywhere}',
 '.hero p{color:#d6e4ec;margin:0}.bar{padding:21px 30px}.bar b{font-size:17px}#count{font-size:13px;color:#527185;margin-left:10px}',
 'input{padding:9px 14px;width:275px;max-width:100%;font:inherit;font-size:14px;border-radius:8px;border:1px solid #cad8df;color:inherit}',
 'a{color:#00756b;font-weight:600;text-decoration:underline;text-underline-offset:4px;text-decoration-color:#b5dbd6}a:hover{color:#005245}input:focus,a:focus-visible{outline:3px solid #17bca4;outline-offset:2px}',
 'table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{text-align:left;padding:15px 8px;border-top:1px solid #e3ebf0}th{font-weight:500;color:#536b7d;font-size:13px;background:#f7fafb;padding-block:10px}',
 '.num{width:76px;padding-left:30px;color:#607b90}.file{overflow-wrap:anywhere}.file small{display:block;color:#60798d;margin-top:4px}.file .origin{color:#93600e}',
 '.size{width:120px;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.code{width:168px;padding-right:31px;text-align:right}td.code,td.num{font:14px Consolas,monospace}',
 '#empty{padding:18px;text-align:center;color:#527185}footer{margin:17px 4px;font-size:13px;color:#51697a}footer span{max-width:745px}',
 '@media(max-width:620px){main{padding:17px 10px}.hero,.bar{padding:19px}input{width:100%}.num,thead{display:none}tr:not([hidden]){display:flex;flex-wrap:wrap;border-top:1px solid #e3ebf0;padding:13px 19px;gap:6px 20px}td{border:none;padding:0}.file{width:100%}.size,.code,td.code{font-size:13px;width:auto;text-align:left;color:#51697a}footer{padding:0 8px}}',
 '@media print{body{background:white}main{padding:0}.hero{background:white;color:#183449}.hero p,.hero small{color:#183449}input{display:none}tr{break-inside:avoid}section{box-shadow:none}}',
 '</style></head><body><main><header><b><svg aria-hidden="true" viewBox="0 0 32 34"><path fill="#19374c" d="M1 20l15 8 15-8v5l-15 8-15-8z"/><path fill="#009687" d="M1 12l15 8 15-8v5l-15 8-15-8z"/><path fill="#0b7d76" d="M1 9l15-8 15 8-15 8z"/><path fill="#40cbaa" d="M1 9l15-8v16z"/></svg>FAT Lab</b>离线文件索引</header>',
 '<section><div class="hero"><small>交付文件</small><h1>'+title+'</h1><p>'+count+' 个文件　·　'+size(m.bytes)+(changed?'　·　'+changed+' 项路径已调整':'')+'</p></div>',
 '<div class="bar"><div><b>文件清单</b><span id="count" role="status">共 '+count+' 项</span></div><input id="q" type="search" placeholder="按文件名、路径或 CRC32 搜索" aria-label="搜索文件"></div>',
 '<table><thead><tr><th class="num">序号</th><th>文件与路径</th><th class="size">大小</th><th class="code">CRC32</th></tr></thead><tbody>'+items+'</tbody></table>',
 '<div id="empty" hidden>没有匹配的文件，请换一个关键词。</div></section>',
 '<footer><span>完整解压后点击文件名打开或下载。若浏览器限制本地链接，请在 files 文件夹中查看。<br>可用 FAT Lab 复核原 ZIP。CRC32 用于发现意外改动，无法验证文件来源。</span><a href="manifest.json" download>下载校验清单</a></footer>',
 '</main><script>',
 'const q=document.getElementById("q"),rows=document.querySelectorAll("tbody tr");',
 'const searchable=Array.from(rows,r=>[r,[r.querySelector("small").textContent+r.querySelector("a").textContent,r.querySelector(".origin")?.textContent||"",r.querySelector(".code").textContent].join(" ").toLowerCase()]);',
 'q.addEventListener("input",()=>{const term=q.value.trim().toLowerCase();let n=0;for(const [r,key] of searchable){r.hidden=!key.includes(term);if(!r.hidden)n++}',
 'document.getElementById("empty").hidden=n!==0;document.getElementById("count").textContent="显示 "+n+" / "+rows.length+" 项"});',
 '<\/script></body></html>'
 ];
 return html.join('\n');
}
async function checkParcel(data){
 parcelAssert(data instanceof Uint8Array&&data.length<=72*1048576,'请选择 72 MiB 以内的 ZIP 交付包。');
 const rows=await readZip(data,true),all=new Map(rows.map(r=>[r.path,r]));
 parcelAssert(all.size===rows.length,'ZIP 中存在重复路径。');
 const raw=all.get('manifest.json')?.a;
 parcelAssert(raw&&raw.length<=6*1048576,'缺少 manifest.json 或清单过大，请选择完整交付包。');
 let m;
 try{m=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw))}catch{throw Error('manifest.json 不是有效的 UTF-8 清单。')}
 parcelAssert(m?.format===parcelFormat,'无法识别交付清单版本，请使用 FAT Lab 生成的 ZIP。');
 const names=parcelPaths(m.files),issues=[],dirs=new Set(['files']);
 const files=m.files.map((r,i)=>{
  parcelAssert(r.packed===names[i],'第 '+(i+1)+' 项的包内路径与清单规则不符。');
  parcelAssert(Number.isSafeInteger(r.bytes)&&r.bytes>=0&&r.bytes<=parcelLimit&&typeof r.crc32==='string'&&/^[0-9A-F]{8}$/.test(r.crc32),'第 '+(i+1)+' 项缺少合法的长度或校验值。');
  return {path:r.path,packed:r.packed,bytes:r.bytes,crc32:r.crc32};
 });
 const manifest=parcelManifest(m.title,files),enc=new TextEncoder();
 const equal=(a,b)=>a&&a.length===b.length&&a.every((x,i)=>x===b[i]);
 if(!equal(raw,enc.encode(parcelJSON(manifest))))issues.push('清单总量或格式有变，请核对 manifest.json。');
 const html=all.get('index.html')?.a;
 if(!html)issues.push('缺少离线索引 index.html。');
 else if(!equal(html,enc.encode(parcelIndex(manifest))))issues.push('离线索引与清单不一致。');
 all.delete('manifest.json');all.delete('index.html');
 for(const f of files){
  for(let i=f.packed.indexOf('/');i>=0;i=f.packed.indexOf('/',i+1))dirs.add(f.packed.slice(0,i));
  const actual=all.get(f.packed);
  if(!actual||actual.dir)issues.push('缺少文件　'+f.packed);
  else if(f.bytes!==actual.a.length)issues.push('长度不符　'+f.packed);
  else if(f.crc32!==parcelCRC(actual.a))issues.push('内容校验不符　'+f.packed);
  all.delete(f.packed);
 }
 for(const r of all.values())if(!r.dir||!dirs.has(r.path))issues.push('清单外条目　'+r.path.slice(0,240));
 return {ok:issues.length===0,manifest,issues,members:rows};
}
