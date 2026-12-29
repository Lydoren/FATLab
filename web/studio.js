const $=s=>document.querySelector(s), app=$('#app'), modal=$('#modal'), form=$('#form');
const icons={
 organize:'M3 6l2 2 4-5m3 3h9M3 17l2 2 4-5m3 3h9M12 11.5h9',
treeIn:'M3 18V5h7l2 3h9v10h-5M3 18h5m4 3v-9m-4 4 4-4 4 4',
upload:'M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6',
download:'M12 3v13m-5-5 5 5 5-5M4 15v6h16v-6',
move:'M4 16V5h6l2 3h9v12H9M2 16h11m-4-4 4 4-4 4',
archive:'M3 4h18v5H3zM5 9v11h14V9M10 13h4',
drive:'M2 13l3-9h14l3 9v6H2z M2 13h20 M6 16h1m3 0h1',
files:'M3 5h7l2 3h9v12H3z M3 11h18',
analyze:'M4 4v16h17M8 16v-5m5 5V5m5 11V8',
lab:'M9 3h6M10 3v7L3 20c0 1 1 1 2 1h14q3 0 2-2l-7-9V3M7 15h10',
down:'m6 9 6 6 6-6',right:'m9 6 6 6-6 6',up:'M12 20V4m-7 7 7-7 7 7',
help:'M10 9q1-4 4-2t-1 5q-1 0-1 2M12 17h.01M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
power:'M12 2v10m-6-7a9 9 0 1 0 12 0',
undo:'M9 4 3 10l6 6M3 10h11q7 0 7 7v2',redo:'m15 4 6 6-6 6M21 10H10q-7 0-7 7v2',
plus:'M12 5v14M5 12h14',mkdir:'M3 5h7l2 3h9v12H3z M9 14h6m-3-3v6',
search:'M17.5 10.5a7 7 0 1 0-14 0 7 7 0 1 0 14 0M16 16l5 5',
more:'M5 12h.5m6 0h.5m6 0h.5',edit:'M14 5l5 5M4 20l1-5L17 3q1-1 3 1t1 3L9 19Z',
copy:'M9 9h12v12H9z M15 6V3H3v12h3',ren:'M13 3h6m-3 0v18m-3 0h6M12 7H3v10h9m7-10h2v10h-2',
del:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
terminal:'m4 5 7 7-7 7m9 0h7',check:'M12 2l9 4v6q0 6-9 10-9-4-9-10V6zM8 12l3 3 5-6',
close:'M5 5l14 14M5 19 19 5',enter:'M20 5v10H4m5-5-5 5 5 5',clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',link:'M9 15l6-6M7 10l-3 3a5 5 0 0 0 7 7l3-3M10 7l3-3a5 5 0 0 1 7 7l-3 3'
};
const I=(k,w=18)=>k?'<svg aria-hidden="true" style="width:'+w+'px;height:'+w+'px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(k==='more'?3.5:1.75)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>':'';
const folder='<svg class="folder" viewBox="0 0 28 24" fill="none"><path d="M1 20V5q0-3 3-3h6l3.5 3H24q3 0 3 3v12Z" fill="#3f5fdd"/><rect x="4" y="7" width="20" height="11" fill="#e0eaff" rx="1.5"/><path d="M.5 11q-.25-2 2-2h23q2 0 2 2L26 20q-.4 2-2.5 2h-19Q2 22 2 20Z" fill="#7f9ffd"/><path d="m2 19 24-6-1 7q-.2 1.5-2 1.5H4q-1.7 0-2-2Z" fill="#6c8ff4"/></svg>';
function pic(f){
 if(f.dir)return folder;
 let ext=f.name.split('.').pop().toUpperCase(), color=({PDF:'#d95352',MD:'#3d6fca',DOCX:'#3d6fca',CSV:'#128166',TXT:'#546bbb',PNG:'#955cca',JPG:'#955cca',JSON:'#be7922',CPP:'#5277d8',LOG:'#647e97',IMG:'#8a66b9',ZIP:'#c17a25'})[ext]||'#58819f';
 return '<span class="doc"><svg viewBox="0 0 26 30" fill="'+color+'"><path d="M4 1h12l7 7v19q0 2-2 2H4q-2 0-2-2V3q0-2 2-2Z" opacity=".14"/><path d="M16 1v7h7"/><rect x="0" y="13" width="25" height="11" rx="2"/><text x="12.5" y="21" fill="white" font-size="8" font-weight="700" font-family="Arial" text-anchor="middle">'+esc(ext.length<=4&&ext!==f.name.toUpperCase()?ext:'TXT')+'</text></svg></span>';
}
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const btn=(act,txt,ico='',cls='',disabled=false,title='')=>'<button type="button" class="'+cls+'" data-act="'+esc(act)+'" '+(disabled?'disabled':'')+' title="'+esc(title||txt)+'" aria-label="'+esc(title||txt)+'">'+I(ico)+(txt?'<span>'+esc(txt)+'</span>':'')+'</button>';
const B=(act,ico,title,disabled=false)=>btn(act,'',ico,'square',disabled,title);
const bytes=s=>new TextEncoder().encode(s).length, quote=s=>'"'+s.replaceAll('"','""')+'"';
const groups=arr=>arr.reduce((r,v)=>{if(!r.length||r.at(-1)[1]+1!==v)r.push([v,v]);else r.at(-1)[1]=v;return r},[]);
const range=arr=>groups(arr).map(([a,b])=>a===b?String(a):a+'–'+b);
function chain(arr,light=false){
 return '<div class="chain '+(light?'light':'')+'">'+(arr.length?range(arr).map(s=>'<span class="chip">'+s+'</span>').join(' → ')+' → ':'')+'<small>EOF</small></div>'
}
const colors=['#5d82bc','#548fb0','#657eac','#859ac6','#5284a4','#708cc4','#739cad','#578ab8'];
let st,view='files',tab='map',query='',selected=null,files,folders,owner,idx,free,changed=[],busy=false,pending=null,timer,showLog=false,history=[],histPos=0,preset=10;
const sel=()=>idx.get(selected);
// 真实文件仅通过浏览器的选择框和下载接口交换，程序无须接收宿主机路径。
const sizeOf=f=>f.bytes??bytes(f.text);
const bs=()=>st.blockSize||64;
const units=n=>n>=1048576?(n/1048576).toFixed(n%1048576?2:0)+' MiB':n>=1024?(n/1024).toFixed(n%1024?1:0)+' KiB':n+' B';
const hexTab=Array.from({length:256},(_,n)=>n.toString(16).padStart(2,'0'));
function asHex(a){let s='';for(let i=0;i<a.length;i+=8192)s+=Array.from(a.subarray(i,i+8192),x=>hexTab[x]).join('');return s}
function rawBytes(f){
 if(!f.binary)return new TextEncoder().encode(f.text);
 const a=new Uint8Array(f.hex.length/2);
 for(let i=0;i<a.length;i++)a[i]=parseInt(f.hex.slice(i*2,i*2+2),16);
 return a;
}
function download(data,name){
 const url=URL.createObjectURL(new Blob([data],{type:'application/octet-stream'}));
 const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function binaryView(f){
 const image=/\.(png|webp|jpe?g|gif|bmp)$/i.test(f.name);
 dialog(f.name,'<p><span class="tag bin">二进制</span>　'+sizeOf(f)+' B · '+f.blocks.length+' 块 · 只读</p>'+
 (image?'<div class="preview"><img id="raster" alt="图片预览"></div>':'')+
 '<div class="note">保留原始字节。可逐块查看，或导出后使用对应应用打开。</div><div class="tips">'+btn('chain','逐块查看','link','btn')+btn('download','导出文件','download','primary')+'</div>','',null,true);
 if(image){
  const el=$('#raster'),url=URL.createObjectURL(new Blob([rawBytes(f)]));
  el.onload=()=>URL.revokeObjectURL(url);
  el.onerror=()=>{URL.revokeObjectURL(url);el.replaceWith('此图片无法预览，仍可导出原文件。')};
  el.src=url;
 }
}
function dropPicker(title,desc,multi){
 return '<div id="pick">'+I(multi?'upload':'archive',32)+'<b>'+title+'</b><small>'+desc+'</small><input type="file" id="choose" aria-label="选择文件" '+(multi?'multiple':'accept=".vfs,.dat"')+'></div>';
}
function connectPicker(cb){
 const box=$('#pick');
 $('#choose').onchange=e=>{if(e.target.files.length)cb([...e.target.files])};
 box.ondragover=e=>{e.preventDefault();box.classList.add('hover')};
 box.ondragleave=()=>box.classList.remove('hover');
 box.ondrop=e=>{e.preventDefault();e.stopPropagation();box.classList.remove('hover');if(cb===loadFiles)importDrop(e.dataTransfer);else cb([...e.dataTransfer.files])};
}
function showImport(){
 dialog('导入到 '+st.path,dropPicker('选择文件，或拖入文件和目录','普通文件每批最多 32 份，导入前可改名',true)+directoryInputs()+'<div class="tips"><small>可分配 '+free.length+' 块，共 '+units(free.length*bs())+'。'+(st.mode==='sandbox'?'当前为沙盒，退出前请下载备份。':'成功后自动写入本地盘。')+'</small></div>');
 connectPicker(loadFiles);connectDirectory();
}
function isBinary(a){
 try{return /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(a))}
 catch{return true}
}
function suggested(name,used){
 if(!used.has(name))return name;
 let i=name.lastIndexOf('.');if(i<=0)i=name.length;
 const ext=bytes(name.slice(i))<=48?name.slice(i):'',base=Array.from(name.slice(0,name.length-ext.length));
 for(let j=2;;j++){
  const tail=' ('+j+')'+ext;
  while(bytes(base.join('')+tail)>255)base.pop();
  const n=base.join('')+tail;if(!used.has(n))return n;
 }
}
let job=0;
async function loadFiles(batch){
 if(!batch.length||batch.length>32){showImport();$('.msg').textContent='请选择 1 至 32 个普通文件。';return}
 const total=batch.reduce((s,f)=>s+f.size,0);
 if(total>1048576){showImport();$('.msg').textContent='所选文件共 '+total+' 字节，超过整盘上限 1 MiB。请减少文件数量或缩小文件。';return}
 dialog('准备导入','<p id="loading">正在读取 '+batch.length+' 个文件…</p>');
 const mark=$('#loading'),id=++job;
 try{
  const used=new Set(st.entries.filter(f=>f.parent===st.cwd).map(f=>f.name)),arr=[];
  for(let f of batch){
   const raw=new Uint8Array(await f.arrayBuffer()),name=suggested(f.name,used),bin=isBinary(raw);
   used.add(name);arr.push({name,original:f.name,binary:bin,locked:bin,data:asHex(raw),n:raw.length});
  }
  if(id===job&&modal.open&&mark.isConnected)batchBox(arr);
 }catch{if(mark.isConnected)mark.textContent='未能读取文件，请选择本机的普通文件。'}
}
function batchBox(rows){
 if(!rows.length)return modal.close();
 const recovering=!!rows[0].restore,verb=recovering?'取回':'导入';
 let body='<p>目标目录　<b>'+esc(st.path)+'</b>　'+(st.mode==='live'?'本地磁盘':'实验沙盒')+'</p>'+
 '<div class="inlist">'+rows.map((r,i)=>'<div class="imp"><input aria-label="文件名 '+(i+1)+'" value="'+esc(r.name)+'"><select aria-label="类型 '+(i+1)+'" '+(r.locked?'disabled':'')+'><option value="0">文本</option><option value="1" '+(r.binary?'selected':'')+'>二进制</option></select><span class="mono" title="'+r.n+' B">'+units(r.n)+'</span><button type="button" class="square" data-remove="'+i+'" aria-label="移除文件">'+I('close')+'</button><em hidden></em></div>').join('')+'</div>'+
 '<div id="impHelp"></div><small>同名文件自动加序号。文本按 UTF-8 识别，二进制保留全部字节。整批提交，任何一项失败都不会写入本批文件。</small>';
 dialog(verb+' '+rows.length+' 个文件',body,'确认'+verb,async()=>{
  if(!check())return;
  const fields={count:rows.length};
  rows.forEach((r,i)=>{fields['name'+i]=r.name;fields['binary'+i]=Number(r.binary);fields['hex'+i]=r.data});
  if(await act('import','',{fields,focus:rows[0].name,message:'已'+verb+' '+rows.length+' 个文件，可整批撤销'})){
   if(view!=='files'){view='files';render()}
   if(rows[0].lesson&&st.practice)gradePractice();
  }
 },true);
 const items=[...form.querySelectorAll('.imp')];
 function check(){
  const used=new Set(st.entries.filter(f=>f.parent===st.cwd).map(f=>f.name));let bad=false;
  items.forEach((el,i)=>{
   const n=rows[i].name=el.querySelector('input').value;
   rows[i].binary=el.querySelector('select').value==='1';
   const invalid=!n||n==='.'||n==='..'||/^[ ]|[ ]$|[\\/:*?"<>|？＊\x00-\x1f\x7f]/.test(n)||bytes(n)>255;
   const e=el.querySelector('em'),issue=invalid?'名称无效或超过 255 字节':used.has(n)?'名称重复':'';
   used.add(n);if(issue)bad=true;
   el.classList.toggle('bad',!!issue);e.textContent=issue||(rows[i].original!==n?'原文件名　'+rows[i].original:'');e.hidden=!e.textContent;
  });
  const need=b=>rows.reduce((s,r)=>s+Math.ceil(r.n/b),0),blocks=need(bs()),total=rows.reduce((s,r)=>s+r.n,0),extra=blocks-free.length;
  let help='请移除部分文件，或先腾出空间。';
  if(extra<=spare())help='已有文件预留了 '+spare()+' 个整块。<button type="button" id="reclaim">查看可释放空间</button>';
  else if(bs()===64&&need(4096)<=free.length+spare(4096))help='扩容后需 '+need(4096)+' 块'+(need(4096)>free.length?'，还要释放部分预留块':'')+'。<button type="button" id="grow">先扩容到 1 MiB</button>';
  $('#impHelp').innerHTML='<b>'+units(total)+' · 需 '+blocks+' 块</b>　可用 '+free.length+' 块'+(extra>0?'<p class="error">还差 '+extra+' 块。'+help+'</p>':'　导入后余 '+(free.length-blocks)+' 块');
  if($('#grow'))$('#grow').onclick=()=>growDisk(rows);
  if($('#reclaim'))$('#reclaim').onclick=()=>trimBox(rows);
  $('#submit').disabled=bad||extra>0;return !$('#submit').disabled;
 }
 items.forEach((el,i)=>{el.oninput=check;el.querySelector('button').onclick=()=>{rows.splice(i,1);batchBox(rows)}});
 check();
}
const spare=(b=bs())=>files.reduce((n,f)=>n+f.blocks.length-Math.ceil(sizeOf(f)/b),0);
function trimBox(rows){
 const freed=spare(),affected=files.filter(f=>f.blocks.length>Math.ceil(sizeOf(f)/bs()));
 dialog('释放预留整块','<p>这将缩短 '+affected.length+' 条文件链，归还 '+freed+' 块（'+units(freed*bs())+'）。文件内容和路径保持不变。</p>'+
 '<div class="scroll" style="max-height:34vh;margin-top:12px"><table class="matrix"><thead><tr><th>文件路径</th><th>有效字节</th><th>占块变化</th></tr></thead><tbody>'+
 affected.map(f=>'<tr><td>'+esc(path(f.id))+'</td><td>'+sizeOf(f)+'</td><td>'+f.blocks.length+' → '+Math.ceil(sizeOf(f)/bs())+'</td></tr>').join('')+
 '</tbody></table></div><div class="note amber">将取消全盘预分配，包括空文件预留的块。后续追加需重新申请空间。当前会话可撤销。</div>',
 '释放 '+freed+' 块',async()=>{if(await run('TRIM',{message:'已释放 '+freed+' 个预留块'})&&rows)batchBox(rows)},true);
}
function growDisk(rows){
 dialog('扩容到 1 MiB','<p>块大小将从 64 B 增至 4 KiB，原来的文件、块号和分配块数保持不变。现有 '+free.length+' 个空闲块可容纳 '+units(free.length*4096)+'。</p>'+
 '<div class="note amber">短文件也会占一整块。当前会话可撤销，退出后无法直接缩容。建议先下载备份。</div><div class="tips">'+btn('backup','下载当前卷','download','btn')+'</div>','确认扩容',async()=>{
  if(await run('EXPAND',{message:'已扩容至 1 MiB'})&&rows)batchBox(rows);
 });
}
function moveBox(f){
 const src=path(f.id),valid=[{id:0},...folders].filter(g=>g.id!==st.cwd&&g.id!==f.id&&(!f.dir||!path(g.id).startsWith(src+'/')));
 const conflict=new Set(st.entries.filter(g=>g.name===f.name).map(g=>g.parent));
 let dest=null;
 dialog('移动 '+f.name,'<p>选择目标目录。移动保留原块链，当前目录和子树已排除。</p><div class="places">'+valid.map(g=>'<button type="button" data-dest="'+g.id+'" '+(conflict.has(g.id)?'disabled':'')+'>'+folder+'<span class="cut">'+esc(path(g.id))+'</span>'+(conflict.has(g.id)?'<small>同名冲突</small>':'')+'</button>').join('')+'</div>'+(!valid.some(g=>!conflict.has(g.id))?'<div class="note">暂无可选目标，请先创建其他目录或处理重名。</div>':''),'移到此处',async()=>{
  if(dest===null)return;
  await run('MOVE '+quote(f.name)+' '+quote(path(dest)),{message:'已移至 '+path(dest)});
 });
 $('#submit').disabled=true;
 for(const button of form.querySelectorAll('[data-dest]'))button.onclick=()=>{form.querySelector('.chosen')?.classList.remove('chosen');button.classList.add('chosen');dest=Number(button.dataset.dest);$('#submit').disabled=false};
}
function searchAll(){
 dialog('全盘搜索','<div class="qwide"><input id="allq" type="search" autocomplete="off" aria-label="搜索文件名或正文" placeholder="输入名称或正文中的关键字"><select id="scope" aria-label="检索范围"><option value="all">名称与正文</option><option value="name">仅名称</option><option value="body">仅正文</option></select></div><p id="matches" class="tiny" style="margin:12px 0"></p><div class="results"></div>','',null,true);
 function scan(){
  const q=$('#allq').value.trim(),kind=$('#scope').value;
  let count=0,html='';
  const hit=(s,p)=>esc(s.slice(0,p))+'<mark>'+esc(s.slice(p,p+q.length))+'</mark>'+esc(s.slice(p+q.length));
  if(q)for(const e of st.entries){
   const name=kind==='body'?-1:e.name.indexOf(q),body=kind==='name'||e.binary||e.dir?-1:e.text.indexOf(q);
   if(name<0&&body<0)continue;
   if(++count>70)continue;
   let from=Math.max(0,body-14);
   html+='<button type="button" data-act="hit:'+e.id+'">'+pic(e)+'<span class="fill"><b class="cut">'+(name<0?esc(e.name):hit(e.name,name))+'</b><small class="cut">'+esc(path(e.parent))+(body>=0?'　·　'+hit(e.text.slice(from,body+q.length+35),body-from):'')+'</small></span>'+I('right')+'</button>';
  }
  $('#matches').textContent=q?'找到 '+count+' 项'+(count>70?'，显示前 70 项':'')+' · 单击定位':'搜索所有目录，区分大小写。二进制文件仅检索名称。';
  $('.results').innerHTML=html;
 }
 $('#allq').oninput=$('#scope').onchange=scan;scan();
 $('#allq').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();$('.results button')?.click()}};
}
function sameContent(){
 // 按字节长度先分组，仅对非空、等长的候选文件比较完整内容。
 const lengths=new Map(),sets=[];
 for(const f of files){const n=sizeOf(f);if(n){if(!lengths.has(n))lengths.set(n,[]);lengths.get(n).push(f)}}
 for(const group of lengths.values()){
  if(group.length<2)continue;
  const bins=new Map();
  for(const f of group){
   const key=f.binary?f.hex.toLowerCase():asHex(rawBytes(f));
   if(!bins.has(key))bins.set(key,[]);bins.get(key).push(f);
  }
  for(const items of bins.values())if(items.length>1)sets.push(items);
 }
 return sets;
}
function storage(){
 const allocated=(256-free.length)*bs(),used=files.reduce((k,f)=>k+sizeOf(f),0),cap=bs()*256;
 const dup=sameContent(),live=st.mode==='live';
 let max=0;for(let group of dup)max+=group.reduce((n,f)=>n+f.blocks.length,0)-Math.min(...group.map(f=>f.blocks.length));
 return '<div class="studioarea"><section class="card volbox"><div class="spread"><h2>'+(live?esc(st.project||'本地磁盘'):'实验沙盒')+'</h2><span class="tag">'+(bs()===64?'教学盘':'扩容盘')+' · '+(st.best?'BEST':'FIRST')+'</span></div><div class="big">'+units(free.length*bs())+' <span>/ '+units(cap)+' 可分配</span></div><p>'+free.length+' 个空闲块　每块 '+units(bs())+'</p>'+
 '<div class="capbar"><i style="background:#61dfbf;width:'+100*used/cap+'%"></i><i style="background:#85a6e1;width:'+100*(allocated-used)/cap+'%"></i></div>'+
 '<div class="legend">'+[['有效内容','#61dfbf',used],['块内余量','#85a6e1',allocated-used],['可分配','#486880',cap-allocated]].map(([name,c,n])=>'<div>'+key(name,c)+'<b class="mono">'+n.toLocaleString('en-US')+' B</b></div>').join('')+'</div>'+
 '<div class="spread volfoot wrap"><small>其中有 '+spare()+' 个完整预留块可回收</small><div class="row wrap">'+btn('trim','释放预留','grid','btn',!spare())+(bs()===64?btn('expand','扩容至 1 MiB','plus','btn'):btn('check','检查磁盘','check','btn'))+'</div></div></section>'+
 '<section class="card more safe"><h2>备份与恢复</h2><p>'+(live?'本地修改自动保存。定期下载副本，便于跨设备迁移。':'退出后沙盒将清空。下载备份，下次可恢复当前进度。')+'</p>'+
 (live?item('timeline','clock','历史版本 · '+(st.historyError?'历史索引异常':st.protection?'已开启自动保护':'未开启自动保护'),'保存快照，找回误删或改写前的文件。'):'')+
 item('backup','archive','下载整盘备份','保留文件、目录、块链、策略和校验值。')+
 item('restorePick','undo','从备份恢复','比较差异，单独取回文件或恢复整盘。')+
 item('zipDisk','download','导出全部文件为 ZIP','保留目录层次，可在电脑上直接解压。')+
 '<div class="tips">'+btn('undo','撤销','undo','btn',!st.canUndo)+btn('redo','重做','redo','btn',!st.canRedo)+'<small>仅保留当前会话最近 20 次修改</small></div></section>'+
 '<section class="card more dups"><div class="spread wrap"><div><h2>重复文件</h2><p>逐字节比较所有非空文件，包括跨目录副本。单击路径定位原文件。</p></div>'+(dup.length?'<span class="tag">'+dup.length+' 组 · 最多可回收 '+max+' 块</span>':'')+'</div>'+
 (dup.length?dup.map(group=>'<div class="dupGroup"><div><b>'+group.length+' 个相同文件</b><br><small>每份 '+sizeOf(group[0])+' B</small></div><div>'+group.map(f=>'<button class="path" data-act="locate:'+f.id+'">'+pic(f)+esc(path(f.id))+' <small>'+f.blocks.length+' 块</small></button>').join('')+'</div></div>').join('')+'<small>估算按每组保留占块最少的一份计算。请核对用途再手动删除。</small>':'<div class="clean">'+I('check',24)+'暂无内容相同的非空文件</div>')+'</section></div>';
}
function alertIO(err){if(modal.open&&$('.msg'))$('.msg').textContent=err.message;else notify(err.message,true)}
async function backup(){
 try{
  const r=await request({op:'backup'});if(!r.ok)throw Error(r.output);
  download(r.image,'FAT-Lab-'+new Date().toISOString().replace(/[:.]/g,'-')+'.vfs');
  if(modal.open&&$('.msg'))$('.msg').textContent='已请求下载，请在浏览器中确认文件已保存。';
  else notify('已请求下载整盘备份，请检查浏览器下载列表。');
 }catch(err){alertIO(err)}
}
function recoveryHome(){
 $('#rail8').innerHTML=sign8;$('#head').innerHTML=btn('quit','退出','power','btn');
 $('#io').innerHTML='';$('#status').innerHTML='';
 app.innerHTML='<div class="card more" style="max-width:680px;margin:8vh auto"><div class="row">'+I('archive',24)+'<h2>本地存档无法载入</h2></div><p>'+esc(st.recoveryError)+'</p><div class="note amber">已暂停普通读写。原文件 vdisk.dat 保持不变。可浏览历史快照或打开 .vfs 备份，单独下载文件或恢复整盘。</div><p style="margin-block:16px">如果没有备份，请先退出，另存原件后再排查。系统不会自动重建空盘。</p><div class="tips">'+btn('timeline','历史版本','clock','btn')+btn('restorePick','选择备份','archive','primary')+btn('quit','保留原件并退出','','btn')+'</div></div>';
}
function restorePick(){
 const recovery=!!st.recoveryError;
 dialog('从备份恢复',dropPicker('选择 .vfs 备份，或拖放到这里','支持带校验值的 VFS2 与 VFS3 镜像，最大 4 MiB',false)+'<div class="note">预检期间当前卷保持不变。'+(recovery?'确认恢复前不会写入任何文件。':'校验通过后可选择单个文件，也可恢复整盘。')+'</div>');
 connectPicker(async input=>{
  const pick=$('#pick'),id=++job;
  try{
   if(input.length!==1||input[0].size>4*1024*1024)throw Error('请只选择一个不超过 4 MiB 的镜像文件。');
   const image=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await input[0].arrayBuffer());
   const r=await request({op:'inspect',image});
   if(!pick.isConnected||!modal.open||id!==job)return;
   if(!r.ok)throw Error('预检未通过。'+r.output);
   reviewImage(image,input[0].name,r);
  }catch(err){if(pick.isConnected)alertIO(err)}
 });
}
document.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();if(!modal.open)$('.browser')?.classList.add('dropping')}});
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('.browser')?.classList.remove('dropping')});
document.addEventListener('drop',e=>{
 e.preventDefault();$('.browser')?.classList.remove('dropping');
 if(!modal.open&&view==='files'&&st&&!st.recoveryError&&!busy&&e.dataTransfer.files.length)importDrop(e.dataTransfer);
});

function derive(){
 idx=new Map(st.entries.map(f=>[f.id,f]));files=st.entries.filter(f=>!f.dir);folders=st.entries.filter(f=>f.dir);
 owner=Array(256).fill(null);files.forEach((f,i)=>{f.color=colors[i%colors.length];f.blocks.forEach(b=>owner[b]=f)});
 free=owner.reduce((a,o,i)=>o?a:a.concat(i),[]);
}
function path(id){let names=[];while(id){let f=idx.get(id);names.unshift(f.name);id=f.parent}return '/'+names.join('/')}
function notify(s,bad=false){
 let t=$('#toast');t.textContent=s;t.className='toast'+(bad?' error':'');t.hidden=false;clearTimeout(timer);timer=setTimeout(()=>t.hidden=true,bad?4200:2350);
}
async function request(data){
 let r=await fetch(data?'/api/action':'/api/state',data?{method:'POST',headers:{'X-VFS':'1'},body:new URLSearchParams({...data,...(st?.rev?{rev:st.rev}:{})})}:{cache:'no-store'});
 if(!r.ok)throw Error('请求失败 '+r.status);return await r.json();
}
async function act(op,line='',opt={}){
 if(busy)return false;busy=true;
 try{
  const old=st,res=await request(op?{op,line,...opt.fields}:null);
  if(op==='quit'&&res.ok){Pair9.cancel();modal.close();document.body.innerHTML='<div style="padding:15vh;text-align:center"><h2>实验已结束</h2><p>本地服务已关闭，可以关闭此页面。</p></div>';return true}
  if(line){history.push({path:old.path,line:line.length>8192?line.slice(0,50)+'…':line,out:(res.output||'已执行').slice(0,12000)});if(history.length>60)history.shift();histPos=history.length}
  if(!res.ok){if(res.rev&&res.rev!==old?.rev)throw Error('会话已被其他页面更新，本次操作未提交。请保留未保存内容并刷新页面。');throw Error(res.output||'操作未完成')}
  let prev=owner?.map(f=>f?.id);st=res;derive();
  const switched=!old||['example','live','empty','restore','repair','practice','newProject','openProject'].includes(op);
  afterState(old,switched,opt);
  if(switched||old.rev!==st.rev)resetHand(switched);
  if(switched){pendingCount=0;history=[];histPos=0;view='files';selected=files.find(f=>f.name==='存储布局.md')?.id;tab='map';showLog=false}
  if(switched||old.cwd!==st.cwd||opt.focus!=null)query='';
  changed=switched?[]:owner.flatMap((f,i)=>f?.id!==prev[i]?[i]:[]);
  if(opt.focus!=null)selected=typeof opt.focus==='string'?st.entries.find(f=>f.parent===st.cwd&&f.name===opt.focus)?.id:opt.focus;
  if(sel()?.parent!==st.cwd)selected=null;
  if(opt.terminal)showLog=true;
  if(switched&&$('#cmd'))$('#cmd').value='';
  render();if(modal.open)modal.close();if(switched){pendingCount=0;pendingProjects()}
  if(!opt.silent&&!opt.terminal)notify(opt.message||res.output.trim().slice(0,120)||'操作完成');
  return true;
 }catch(e){
  let msg=e.message==='Failed to fetch'?'本地服务已断开，请重新启动实验台。':e.message;
  if(modal.open&&$('.msg'))$('.msg').textContent=msg;else notify(msg,true);
  if(!st)app.textContent=msg;
  if(opt.terminal){showLog=true;dock()}
  return false;
 }finally{busy=false}
}
const run=(line,opt)=>act('cmd',line,opt);
function visible(){
 let a=st.entries.filter(f=>f.parent===st.cwd).sort((a,b)=>Number(b.dir)-Number(a.dir));
 if(!query)return a;
 let q=query.replaceAll('？','?').replaceAll('＊','*');
 if(!/[?*]/.test(q))return a.filter(f=>f.name.includes(q));
 // 动态规划做整名匹配，避免把用户输入当作正则表达式。
 return a.filter(f=>{
  const chars=[...f.name],d=Array(chars.length+1).fill(false);d[0]=true;
  for(const c of q){if(c==='*'){for(let j=1;j<d.length;j++)d[j]||=d[j-1]}
  else{for(let j=chars.length;j>0;j--)d[j]=d[j-1]&&(c==='?'||chars[j-1]===c);d[0]=false}}
  return d.at(-1);
 });
}
function list(){lister8()}
function grid(pick,numbered=false){
 const hit=new Set(pick);
 return '<div class="blkgrid">'+owner.map((f,i)=>'<button type="button" class="bit '+(pick[0]===i?'begin ':'')+(numbered&&changed.includes(i)?'change':'')+'" style="--c:'+(hit.has(i)?'#6ae5c6':f?f.color:'#30475d')+'" data-block="'+i+'" '+(numbered&&f?'data-file="'+f.id+'" data-act="locate:'+f.id+'"':'disabled')+' title="'+esc('块 '+i+' · '+(f?path(f.id):'空闲'))+'" aria-label="块 '+i+'"></button>').join('')+'</div>'
}
const stats=arr=>'<div class="stats">'+arr.map(([k,v])=>'<div class="stat"><small>'+k+'</small><strong>'+v+'</strong></div>').join('')+'</div>';
const jumps=f=>Math.max(0,groups(f.blocks).length-1);
const longest=blocks=>Math.max(0,...groups(blocks).map(([a,b])=>b-a+1));
function analysis(){
 let n=files.filter(jumps).length,sum=files.reduce((s,f)=>s+jumps(f),0);
 return '<div class="card more"><div class="spread wrap"><div><h2>磁盘分析</h2><p>按物理块号查看全盘布局，单击文件名可定位到所属目录。</p></div><div class="row">'+btn('check','一致性检查','check','btn')+btn('defrag','整理预览','grid','primary',!files.length)+'</div></div>'+
 stats([['跨段文件 / 全部文件',n+' / '+files.length],['非连续跳转',sum+' 次'],['最大连续空闲区',longest(free)+' 块']])+
 '<div class="linear">'+owner.map((f,i)=>'<i title="'+esc(i+' · '+(f?f.name:'空闲'))+'" style="--c:'+(f?f.color:'#e3ebf1')+'"></i>').join('')+'</div><div class="spread muted"><span>0</span><span>已用 '+(256-free.length)+' 块　空闲 '+free.length+' 块</span><span>255</span></div>'+
 '<div class="scroll" style="margin-top:20px"><table class="matrix"><thead><tr><th>文件位置</th><th>大小</th><th>占用块</th><th>物理块区间（按 FAT 顺序）</th><th>跳转数</th></tr></thead><tbody>'+
 files.slice().sort((a,b)=>jumps(b)-jumps(a)).map(f=>'<tr><td style="max-width:290px"><button class="path" style="white-space:normal;text-align:left" data-act="locate:'+f.id+'">'+key('',f.color)+esc(path(f.id))+'</button></td><td>'+sizeOf(f)+' B</td><td>'+f.blocks.length+'</td><td class="mono" style="max-width:300px">'+(range(f.blocks).join(' → ')||'空链')+'</td><td style="color:'+(jumps(f)?'#a34e24':'#047970')+'">'+jumps(f)+'</td></tr>').join('')+'</tbody></table></div>'+(files.length?'':'<div class="empty">磁盘中还没有文件。'+btn('example','载入示例','','btn')+'</div>')+'</div>';
}
let seq=0;
function lab(){
 return '<div class="card more"><div class="spread"><div><h2>分配策略对照</h2><p>从同一份磁盘状态试分配。绿色标记新块，原有文件保持不变。</p></div><div class="row wrap"><small>空闲 '+free.length+' 块</small><input id="size" aria-label="试分配块数" type="number" value="'+preset+'" min="1" max="256" style="width:94px">'+btn('preview','试分配','lab','primary')+'</div></div><div id="result"></div></div>';
}
async function preview(){
 let id=++seq;
 const n=Number($('#size').value),res=$('#result');
 if(!Number.isInteger(n)||n<1||n>free.length){res.innerHTML='<p class="note">'+(free.length?'请在 1 到 '+free.length+' 之间输入整数。':'磁盘已满，无法试分配。')+'</p>';return}
 preset=n;res.textContent='正在计算…';
 try{
 const r=await request({op:'preview',size:n});
 if(id!==seq)return;
 if(!r.ok)throw Error(r.output);
 const tile=(b,a)=>'<div class="panel card"><div class="spread"><h2>'+(b?'最短适配区间':'低号优先')+'　<span class="mono">'+(b?'BEST':'FIRST')+'</span></h2><span class="metric">'+groups(a).length+' 段</span></div><p class="darknote">'+(b?'选择能完整容纳请求的最短空闲段，否则回退到低号优先。':'从低块号向高块号扫描，按顺序取用空闲块。')+'</p>'+grid(a)+chain(a)+'<div class="spread" style="margin-top:14px"><small>剩余最大空闲段 '+longest(free.filter(x=>!a.includes(x)))+' 块</small>'+btn('policy:'+(b?'BEST':'FIRST'),st.best===b?'当前策略':'设为当前策略','',st.best===b?'':'primary',st.best===b)+'</div></div>';
 const delta=groups(r.first).length-groups(r.best).length;
 res.innerHTML='<div class="dual">'+tile(false,r.first)+tile(true,r.best)+'</div><div class="note">本次申请 '+n+' 块。'+(delta?'BEST 比 FIRST 少 '+delta+' 次非连续跳转。':'两种布局的非连续跳转次数相同。')+'两者都将剩余 '+(free.length-n)+' 块。试分配不会写盘，设置策略只影响后续分配。</div>';
 }catch(e){res.textContent=e.message}
}
function dock(){
 const io=$('#io'),v=$('#cmd')?.value||'';
 io.innerHTML='<div class="card dock">'+(showLog?'<div class="docklog"><div class="spread"><h3>命令记录</h3>'+B('log','close','收起')+'</div><div id="records">'+(history.map(h=>'<b>'+esc(h.path)+'&gt; '+esc(h.line)+'</b><pre>'+esc(h.out)+'</pre>').join('')||'输入 HELP 查看命令。')+'</div></div>':'')+
 '<div class="row">'+I('terminal',19)+'<span class="prompt">'+esc(st.path)+'&gt;</span><input id="cmd" autocomplete="off" aria-label="执行命令" placeholder="输入命令，例如 DIR *.pdf 或 HELP" value="'+esc(v)+'">'+btn('send','执行','enter','btn')+'<div class="divider"></div>'+btn('log','记录','clock')+btn('check','检查','check')+'</div></div>';
 if(showLog)$('#records').scrollTop=$('#records').scrollHeight;
}
function render(){
 if(st.recoveryError)return recoveryHome();
 frame8();
 const live=st.mode==='live';
 if(view==='files'){
  app.innerHTML='<div class="desk8 '+(ui8.detail?'':'noscope')+'">'+browser()+'<aside id="inspect" class="scope8 card column"></aside></div>'+extra8();
  list();$('.crumb').scrollLeft=$('.crumb').scrollWidth;
 }else if(view==='pair'){Pair9.mount(app);$('#io').innerHTML='';$('#status').innerHTML='';return}
 else if(view==='bin')binPage();
 else if(view==='handoff')handPage();
  else if(view==='projects')projectPage();
  else if(view==='storage')app.innerHTML=storage();
 else if(view==='analysis')app.innerHTML=analysis();
 else{app.innerHTML=lab();preview()}
 dock();
 $('#status').innerHTML=I('drive',15)+(live?st.historyError?'历史索引异常 · 请先备份当前盘':'已连接 '+esc(projectLabel())+' · 自动保存'+(st.protection?' · 版本保护已开启':''):'内存沙盒 · 退出后不保存')+'<span class="fill"></span><span>'+files.length+' 个文件　'+folders.length+' 个目录</span><span class="divider"></span><span>'+(st.best?'最短适配 BEST':'低号优先 FIRST')+'</span>';
}
function dialog(title,body,button='',task=null,wide=false,warn=false){
 pending=task;modal.className=wide?'wide':'';
 form.innerHTML='<div class="spread"><h2 class="cut">'+esc(title)+'</h2>'+B('close','close','关闭')+'</div><div class="fields">'+body+'</div><div role="alert" class="msg"></div>'+(button?'<div class="row" style="justify-content:flex-end">'+btn('close','取消','','btn')+'<button id="submit" type="submit" class="primary '+(warn?'warn':'')+'">'+button+'</button></div>':'');
 if(!modal.open)modal.showModal();modal.scrollTop=0;form.querySelector('input:not([type=file]),textarea')?.focus();
}
function item(op,ico,title,desc){return '<button class="item" type="button" data-act="'+op+'">'+I(ico,23)+'<span><b>'+esc(title)+'</b><small>'+esc(desc)+'</small></span></button>'}

// 项目选择只读取各盘摘要。跨盘取回使用经校验的镜像快照，不改变来源卷。
const projectLabel=()=>st.mode==='sandbox'?'实验沙盒':st.project||'默认盘';
const openHere=p=>st.mode==='live'&&(st.project||'')===p.name;
function newVolume(copy){
 const desc=copy?'将“'+esc(projectLabel())+'”的当前目录树、文件、块链和分配策略保存为独立项目。原盘保持不变，历史版本与草稿不随盘复制。':'选择一个起始容量。每个项目独立管理自己的空间、历史和草稿。';
 const change=st.mode==='sandbox'&&!copy?'将丢弃当前沙盒数据，并清空撤销记录。需要保留时请先另存项目。':'成功后进入新项目根目录，会话撤销记录清空。';
 dialog(copy?'另存为项目':'新建项目盘','<p>'+desc+'</p><label>项目名称<input id="pname" maxlength="24" autocomplete="off" placeholder="如  操作系统实验" required></label><small>最多 24 个字，可用汉字、英文字母、数字、括号、连字符、下划线及中间空格。</small>'+
 (copy?'<p class="pmeta">'+files.length+' 个文件　'+folders.length+' 个目录　总容量 '+units(bs()*256)+'</p>':'<label>磁盘容量<select id="psize"><option value="4096">1 MiB　·　资料盘，每块 4 KiB</option><option value="64">16 KiB　·　教学盘，每块 64 B</option></select></label>')+
 '<div class="note '+(st.mode==='sandbox'&&!copy?'amber':'')+'">'+change+'</div>','创建并打开',()=>act('newProject','',{fields:{name:$('#pname').value,size:copy?bs():$('#psize').value,clone:Number(copy)}}));
}
function changeProject(p){
 if(openHere(p)){view='files';render();return}
 dialog('打开'+(p.name?'项目盘':'默认盘'),' <h3 class="pmeta">'+esc(p.name||'默认盘')+'</h3><p>'+(p.exists?p.files+' 个文件　'+p.dirs+' 个目录　可用 '+units((256-p.used)*p.blockSize):'尚未创建，首次打开时创建默认盘。')+'</p>'+
 (p.hasDraft?'<div class="note">这个盘有一份待处理的草稿。打开后可在文件工作台查看。</div>':'')+
 '<div class="note '+(st.mode==='sandbox'?'amber':'')+'">'+(st.mode==='sandbox'?'切换会丢弃当前沙盒数据。可先将沙盒另存为项目。':'当前盘的写入已经保存。')+'切换后将清空撤销和重做记录。</div>','确认打开',()=>act('openProject','',{fields:{name:p.name}}));
}
async function projectPage(refresh=false){
 app.innerHTML='<div class="card pcontainer"><section class="projectHero"><div><div class="row pbrand">'+I('drive',18)+' 当前工作盘</div><h2>'+esc(projectLabel())+'</h2><div class="row wrap">'+files.length+' 个文件　 /　'+folders.length+' 个目录　 /　'+units(free.length*bs())+' 可用</div></div>'+
 '<div class="row wrap">'+btn('files','回到文件','files')+btn('saveProject','另存为项目','copy','outline')+'</div></section>'+
 '<div class="spread wrap pbar"><h2>本地项目 <small id="pcount"></small></h2><button class="prefresh" type="button" id="refreshVolumes" title="重新读取全部镜像并校验">重新校验</button><div class="fill"></div><div class="row wrap"><input type="search" id="pquery" aria-label="查找项目" placeholder="按名称查找">'+btn('newProject','新建项目盘','plus','primary')+'</div></div>'+
 '<div id="pitems">正在读取本地项目…</div><div class="pnote">'+I('treeIn')+'<span>从其他盘取回文件或合并目录树，目标为 <b>'+esc(projectLabel())+'　'+esc(st.path)+'</b>。来源盘保持不变。'+(st.mode==='sandbox'?'当前沙盒退出后会清空，请及时另存为项目。':'')+'</span></div></div>';
 const mark=$('#pitems');$('#refreshVolumes').disabled=true;
 try{
  const {projects,reused}=await readOnly({op:'projects',refresh:refresh?1:0});
  if(!mark.isConnected)return;
  $('#refreshVolumes').disabled=false;$('#refreshVolumes').onclick=()=>projectPage(true);
  if(refresh)notify('已重新扫描 '+projects.length+' 个盘位，异常 '+projects.filter(p=>p.error).length+' 个');
  projects.sort((a,b)=>Number(openHere(b))-Number(openHere(a))||Number(b.hasDraft)-Number(a.hasDraft)||a.name.localeCompare(b.name,'zh-CN'));
  function show(){
   const q=$('#pquery').value.trim().toLowerCase(),list=projects.filter(p=>(p.name||'默认盘').toLowerCase().includes(q));
   $('#pcount').textContent=q?'找到 '+list.length+' 项':(projects.length-1)+' / 24 个命名盘';
   mark.innerHTML=list.map((p,i)=>{
    const here=openHere(p),name=p.name||'默认盘',used=p.used||0,cap=(p.blockSize||64)*256;
    const info=p.error?'无法读取 · '+p.error:p.exists?p.files+' 个文件　'+p.dirs+' 个目录':'首次打开时创建';
    const badge=(label,cls)=>'<span class="pbadge '+cls+'">'+label+'</span>';
    return '<div class="pentry'+(here?' current':'')+'"><div class="row"><span class="psign">'+I(p.name?'files':'drive',22)+'</span><div class="fill"><div class="row wrap"><b class="pname">'+esc(name)+'</b>'+(here?badge('当前','ph'):!p.name?badge('命令行共享','pc'):'')+(p.hasDraft?badge('有草稿','pd'):'')+'</div><small>'+esc(info)+'</small></div></div>'+
    '<div class="pmeter">'+(p.error?'':'<div class="spread"><small>已用 '+units(used*cap/256)+'</small><small>'+units(cap)+'</small></div><div><i style="width:'+100*used/256+'%;background:'+(used>=230?'#c77822':'#009584')+'"></i></div>')+'</div>'+
    '<div class="row">'+(here?(p.hasDraft?btn('draft','查看草稿','edit','draftBtn'):'')+(btn('files','进入文件','right','btn')):p.error?'':(p.exists?'<button type="button" class="pread" data-read="'+i+'">'+I('treeIn',16)+'对比取回</button>':'')+'<button type="button" class="btn" data-switch="'+i+'">打开</button>')+'</div></div>';
   }).join('')||'<div class="clean">没有找到该项目</div>';
   mark.onclick=async e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.hasAttribute('data-switch'))return changeProject(list[+b.dataset.switch]);
    if(!b.hasAttribute('data-read'))return;
    const p=list[+b.dataset.read],name=p.name||'默认盘';
    dialog('读取项目盘','<div id="preading">正在校验 '+esc(name)+'…</div>');
    const watch=$('#preading');
    try{
     const r=await readOnly({op:'projectImage',name:p.name});
     if(!modal.open||!watch.isConnected)return;
     await browseImage(r.image,name+'　→　'+projectLabel()+' '+st.path,()=>modal.close(),name,false,true);
    }catch(err){if(watch.isConnected&&modal.open)alertIO(err)}
   };
  }
  $('#pquery').oninput=show;show();
 }catch(e){if(mark.isConnected)mark.textContent=e.message}
}


// 重启默认盘后只检查其他命名盘的草稿文件是否存在，不预读其他卷或草稿内容。
let pendingCount=0;
async function pendingProjects(){
 if(!st||st.mode!=='live'||st.project||st.recoveryError)return;
 const before=st.rev;
 try{
  const {count}=await readOnly({op:'pendingDrafts'});
  if(st.rev!==before)return;
  pendingCount=count;
  if($('#draftSlot'))$('#draftSlot').innerHTML=draftBanner();
 }catch{} // 项目目录不可读时仍允许使用默认盘，错误显示在项目列表
}


// 草稿与正式写入分离。同一编辑器串行写草稿，只有最新一版成功落盘后才取消离开提示。
function draftBanner(){
 if(st.mode!=='live')return '';
 if(!st.hasDraft)return !st.project&&pendingCount?'<div class="row draftBand">'+I('edit',17)+'<b class="fill">'+pendingCount+' 个项目有草稿待处理</b>'+btn('projects','查看项目','right')+'</div>':'';
 return '<div class="row draftBand">'+I('edit',17)+'<b class="fill">'+(st.draftError?'本盘草稿异常':'本盘有一份待处理的草稿')+'</b>'+btn('draft','查看草稿','right')+'</div>';
}
function renewDraft(has){
 st.hasDraft=has;st.draftError='';st.draftClearToken='';
 if(view==='files'&&$('#draftSlot'))$('#draftSlot').innerHTML=draftBanner();
 else if(view==='projects')projectPage();
}
async function clearNote(token){
 await readOnly({op:'draftClear',token});
 renewDraft(false);
}
function confirmDrop(token){
 dialog('丢弃本盘草稿','<p>只删除当前盘的草稿文件。正式文件与历史版本均会保留。此操作无法撤销。</p>','丢弃草稿',async()=>{
  try{await clearNote(token);modal.close();notify('草稿已丢弃')}catch(err){alertIO(err)}
 },false,true);
}
async function inspectNote(){
 dialog('本地草稿','<p id="draftWait">正在核对原文件…</p>');
 const mark=$('#draftWait');
 try{
  if(st.draftError){
   dialog('草稿暂时无法读取','<p>'+esc(st.draftError)+'</p><div class="note amber">请先保留本项目目录中的 vdisk.draft 副本。正式文件不受影响。</div>'+(st.draftClearToken?'<button type="button" id="dropBad" class="warn">丢弃损坏的草稿</button>':''));
   if($('#dropBad'))$('#dropBad').onclick=()=>confirmDrop(st.draftClearToken);return;
  }
  const d=await readOnly({op:'draft'});
  if(!mark.isConnected||!modal.open)return;
  const name=d.path.split('/').at(-1),now=st.entries.find(f=>path(f.id)===d.path);
  const safe=now&&now.id===d.id&&!now.dir&&!now.binary&&now.text===d.original;
  const why=safe?'原文件与暂存时一致。继续编辑后按 Ctrl + S 才会写入正式文件。':!now?'原路径已不存在。可将草稿另存到当前目录。':'原文件已经变化。为保留两份内容，请将草稿另存或下载。';
  const n=bytes(d.text),a=new TextEncoder().encode(d.text),have=now&&!now.dir&&!now.binary;
  const base=have?now.text:d.original,b=new TextEncoder().encode(base);
  let off=0;while(off<Math.min(a.length,b.length)&&a[off]===b[off])off++;
  if(off===a.length&&a.length===b.length)off=-1;
  const block=(label,text,len)=>'<div><div class="spread"><b>'+label+'</b><small>'+units(len)+'</small></div><pre>'+snippet({text,bytes:len},off)+'</pre></div>';
  dialog('恢复本地草稿','<div class="row wrap"><span class="tag">'+esc(projectLabel())+'</span><b class="dpath">'+esc(d.path)+'</b></div><p class="dtime">暂存于 '+esc(d.time)+'</p>'+
   '<div class="dcompare">'+block(have?'当前正式文件':'暂存前的原文',base,b.length)+block('未提交草稿',d.text,n)+'</div><small>'+(off<0?'两份正文内容相同。':'首个差异位于字节偏移 '+off+'，上方展示附近内容。')+'</small>'+
   '<div class="note '+(safe?'':'amber')+'">'+why+'</div><div class="spread wrap dbuttons"><button type="button" class="warn" id="dropDraft">丢弃草稿</button><div class="row wrap"><button type="button" id="draftFile">'+I('download',16)+'下载</button><button type="button" class="'+(safe?'btn':'primary')+'" id="draftCopy">另存副本</button>'+(safe?'<button type="button" class="primary" id="draftResume">继续编辑</button>':'')+'</div></div><small>另存至 '+esc(st.path)+' 时保留草稿，核对副本后可手动丢弃。</small>',null,null,true);
  $('#dropDraft').onclick=()=>confirmDrop(d.token);
  $('#draftFile').onclick=()=>download(a,'草稿-'+name+'.txt');
  $('#draftCopy').onclick=()=>{
   const used=new Set(st.entries.filter(f=>f.parent===st.cwd).map(f=>f.name));
   batchBox([{name:suggested(name,used),original:d.path,binary:false,locked:true,n,data:asHex(a),restore:true}]);
  };
  if(safe)$('#draftResume').onclick=async()=>{
   if(now.parent!==st.cwd&&!await run('CD '+quote(path(now.parent)),{silent:true,focus:now.id}))return;
   view='files';selected=now.id;query='';render();edit(sel(),false,d);
  };
 }catch(e){if(mark.isConnected)alertIO(e)}
}
function edit(f,append=false,d=null){
 const live=st.mode==='live',prior=st.hasDraft&&!d,base=append?'':f.text,source=d?d.text:base;
 const normalized=t=>t.replace(/\r\n?/g,'\n'),initial=normalized(source);
 const crlf=f.text.includes('\r\n')&&!f.text.replaceAll('\r\n','').includes('\n');
 let token=d?.token||'',enabled=!!d,delay,pushing=null,submitting=false,last=d?d.text:null;
 const bar=live?'<div class="row draftControls"><button type="button" id="armDraft" aria-pressed="'+enabled+'" '+(prior?'disabled':'')+'>'+I('edit',15)+'<span>'+(enabled?'暂存已开启':'开启暂存')+'</span></button><small id="draftHint" role="status">'+(prior?'已有一份草稿，请先在文件工作台处理。':enabled?'已载入本地草稿':'仅本次编辑启用。停笔 0.8 秒后，以明文保存到本盘 vdisk.draft。')+'</small></div>':'';
 const body='<div class="spread wrap"><div class="modes">'+btn('write','覆盖写入','',append?'':'chosen')+btn('append','追加正文','',append?'chosen':'')+'</div><button id="exportEdit" type="button">'+I('download',16)+'下载当前文字</button></div>'+
 (append?'<small>已有正文</small><pre style="white-space:pre-wrap;max-height:90px;overflow:auto;overflow-wrap:anywhere">'+esc(f.text||'（空）')+'</pre>':'')+
 '<label>'+(append?'追加文字':'UTF-8 正文')+'<textarea id="content" rows="9" aria-label="正文"></textarea></label><div class="spread wrap editInfo"><span id="budget"></span><small id="editorStats"></small></div>'+bar+'<small>Ctrl + S 保存正文并回收多余预留块。'+(live?'每盘只保留一份草稿。':'沙盒退出后清空。')+'</small>';
 dialog(f.name,body,'保存',commit,true);
 const el=$('#content'),hint=$('#draftHint'),arm=$('#armDraft'),save=$('#submit');
 el.value=source;el.dataset.initial=normalized(base);
 const value=()=>el.value===initial?source:crlf?el.value.replaceAll('\n','\r\n'):el.value;
 const whole=()=>append?f.text+value():value();
 const alive=()=>el.isConnected&&modal.open;
 function message(s,bad=false){if(hint){hint.textContent=s;hint.classList.toggle('warn',bad)}}
 function onDisk(){return last!==null&&last===whole()&&!pushing}
 function sync(){
  const t=whole(),n=bytes(t),k=Math.ceil(n/bs()),max=free.length+f.blocks.length;
  $('#budget').textContent=k>max?'还差 '+(k-max)+' 块，可先下载当前文字。':'保存需 '+k+' 块，可用 '+max+' 块（含原文件）';
  $('#budget').classList.toggle('warn',k>max);save.disabled=k>max||submitting;
  $('#editorStats').textContent=(t.match(/\n/g)||[]).length+1+' 行　'+n.toLocaleString('en-US')+' B';
  el.dataset.synced=onDisk()?'1':'0';clearTimeout(delay);
  if(!enabled||submitting)return;
  if(onDisk()){message('草稿已暂存到本盘，可关闭编辑器。');return}
  if(!token&&t===f.text&&!pushing){message('已开启，修改正文后自动暂存。');return}
  if(n>1048576){message('超过 1 MiB，无法暂存，请下载当前文字。',true);return}
  message('等待暂存…');delay=setTimeout(push,800);
 }
 async function push(){
  if(!enabled||submitting||!alive())return;
  if(pushing){await pushing;if(alive()&&enabled&&!submitting&&!onDisk())sync();return}
  const text=whole(),rev=st.rev;
  if(text===last||bytes(text)>1048576)return;
  message('正在写入本地草稿…');
  pushing=(async()=>{
   try{
    const r=await readOnly({op:'draftSave',id:f.id,text,token});
    token=r.token;last=text;
    if(st.rev===rev)renewDraft(true);
    if(alive()&&whole()===text){el.dataset.synced='1';message('已暂存于 '+r.time+'，可关闭编辑器。')}
   }catch(e){if(alive()){enabled=false;el.dataset.synced='0';arm.setAttribute('aria-pressed','false');arm.querySelector('span').textContent='重试暂存';message(e.message,true)}}
   finally{pushing=null}
  })();
  await pushing;
 }
 async function commit(){
  if(submitting||save.disabled)return;
  submitting=true;clearTimeout(delay);save.disabled=true;el.readOnly=true;
  if(pushing)await pushing;
  if(!alive())return;
  const done=await run((append?'APPEND ':'WRITE ')+quote(f.name)+' '+quote(value()));
  if(done&&token){
   try{await clearNote(token)}catch{notify('正文已保存，草稿未能清除。请刷新后检查。',true)}
  }else if(!done&&alive()){el.readOnly=false;submitting=false;sync()}
 }
 if(arm)arm.onclick=()=>{if(enabled)return;enabled=true;arm.setAttribute('aria-pressed','true');arm.querySelector('span').textContent='暂存已开启';sync()};
 $('#exportEdit').onclick=()=>download(new TextEncoder().encode(whole()),'编辑中-'+f.name+'.txt');
 el.oninput=sync;sync();
 el.onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();if(!save.disabled)form.requestSubmit()}};
}


function nameBox(op,f){
 const label={mkdir:'新建目录',mk:'新建文件',ren:'重命名',copy:'复制文件'}[op];
 dialog(label,'<label>名称<input id="name" required autocomplete="off" value="'+esc(op==='ren'?f.name:op==='copy'?'副本_'+f.name:'')+'"></label>'+(op==='mk'?'<label>预分配块数<input id="count" type="number" min="0" max="'+free.length+'" step="1" required value="0"></label><small>空闲 '+free.length+' 块。新文件正文为空，写入时按需调整空间。</small>':'<small>名称可包含中文和空格，不能包含路径分隔符或通配符。</small>'),'确定',()=>{
  let name=$('#name').value;
  return run(({mkdir:'MD ',mk:'MK ',copy:'COPY ',ren:'REN '})[op]+(['copy','ren'].includes(op)?quote(f.name)+' ':'')+quote(name)+(op==='mk'?' '+$('#count').value:''),{focus:name});
 });
}
// 从核心返回的文本中按字节偏移定位数据，不单独解码截断的 UTF-8 字符。
function inspectBlock(f,k){
 const a=f.blocks, payload=rawBytes(f);
 if(!a.length)return dialog('空文件','<p>当前文件未分配数据块。写入正文后即可查看 FAT 和字节内容。</p>');
 let h='<p>第 '+(k+1)+' / '+a.length+' 个逻辑块，物理块 '+a[k]+'，FAT['+a[k]+'] = '+(a[k+1]??'EOF')+'。</p>';
 h+='<div class="chain light" id="steps">'+a.map((v,i)=>'<button type="button" data-act="block:'+i+'" class="chip" style="'+(i===k?'background:#067c6e;color:white':i&&a[i-1]+1!==v?'background:#ffedce;color:#975407':'')+'">'+v+'</button> → ').join('')+'EOF</div>';
 h+='<div class="spread wrap" style="margin:20px 0 8px"><h3>文件字节视图</h3><small>偏移量为十六进制，空位用 · 表示</small></div><div class="hex">';
 for(let j=0;j<bs()/16;j++){
  const start=k*bs()+j*16;
  h+='<div><b>'+start.toString(16).padStart(bs()===64?4:6,'0').toUpperCase()+'</b>　'+Array.from({length:16},(_,x)=>start+x<payload.length?payload[start+x].toString(16).toUpperCase().padStart(2,'0'):' ·').join(' ')+'</div>';
 }
 h+='</div><div class="spread" style="margin-top:16px">'+btn('block:'+(k-1),'上一块','','btn',k===0)+btn('block:'+(k+1),'下一块','','primary',k===a.length-1)+'</div>';
 dialog('FAT · '+f.name,h,'',null,true);
 $('#steps').children[k].scrollIntoView({block:'nearest'});
}
function defrag(){
 const next=[],ordered=[...files].sort((a,b)=>a.id-b.id);
 let moved=0;for(let f of ordered)for(let b of f.blocks){if(b!==next.length)moved++;next.push(f)}
 const strip=a=>'<div class="linear">'+a.map(f=>'<i style="--c:'+(f?f.color:'#e3ebf1')+'"></i>').join('')+'</div>';
 dialog('整理预览','<p>按目录项槽号顺序把文件移到连续区间。下面按块号从左到右展示占用情况，浅灰色为空闲区。</p>'+stats([['预计迁移',moved+' 块'],['非连续跳转',files.reduce((s,f)=>s+jumps(f),0)+' → 0'],['最大空闲段',longest(free)+' → '+free.length]])+'<small>整理前</small>'+strip(owner)+'<small>整理后</small>'+strip(next.concat(Array(free.length).fill(null)))+'<div class="note">文件正文、文件长度及空闲总量不变。本次会话中可撤销整理。</div>',moved?'确认整理':'无需整理',()=>moved?run('DEFRAG',{message:'整理完成，FAT 链已连续'}):modal.close(),true);
}
async function send(){
 const line=$('#cmd').value.trim();if(!line)return;
 $('#cmd').value='';await run(line,{terminal:true});$('#cmd')?.focus();
}
async function action(s){
 const [a,arg]=s.split(':'),id=Number(arg),f=sel();
 if(!['menu','hideMenu','fold'].includes(a)&&document.body.classList.contains('navOpen'))nav8(false);
 if(['files','pair','handoff','analysis','lab','bin','projects','storage','cd','up','locate','mode','open','quit'].includes(a)&&document.body.classList.contains('detailOpen'))togglePane(false);
 if(['menu','hideMenu','detail','detailClose','fold','asList','asTiles','sort','sort8','back','next','batch8','trash8','unmark'].includes(a))return command8(a,arg,id,f);
 if(a==='del'&&f&&!f.dir)return trashDialog([f]);
 if(a==='close'){modal.requestClose?modal.requestClose():modal.close();return}
 if(a==='cd'||a==='up'){view='files';query='';return run('CD '+quote(a==='up'?'..':path(id)),{silent:true})}
 if(a==='newProject'||a==='saveProject')return newVolume(a==='saveProject');
 if(a==='draft')return inspectNote();
 if(['files','analysis','lab','storage','projects','handoff','bin','pair'].includes(a)){view=a;showLog=false;render();return}
 if(a==='preview')return preview();
 if(a==='send')return send();
 if(a==='log'){showLog=!showLog;dock();return}
 if(a==='clear'){query='';$('#find').value='';list();return}
 if(a==='map'||a==='fat'||a==='read'){tab=a;inspector();return}
 if(a==='hit'){modal.close();return action('locate:'+id)}
 if(a==='move')return moveBox(f);
 if(a==='searchAll')return searchAll();
 if(a==='import')return showImport();
 if(a==='folderIn'){
  dialog('合并到 '+st.path,directoryInputs()+'<div class="note">先检查差异，再决定如何处理改动。合并只写入虚拟盘，支持一次撤销。</div>');
  connectDirectory();return;
 }
 if(a==='tryMerge')return tryMerge();
 if(a==='restorePick')return restorePick();
 if(a==='backup')return backup();
 if(a==='zipDisk')return exportZip(st.entries,0,'全部文件');
 if(a==='zipFolder'&&f?.dir)return exportZip(st.entries,f.id,f.name);
 if(a==='timeline')return timeline();
 if(a==='lesson')return practiceView();
 if(a==='grade')return gradePractice();
 if(['eraseVersions','checkpoint','toggleGuard'].includes(a))return guardCommand(a);
 if(a==='expand')return growDisk();
 if(a==='trim')return trimBox();
 if(a==='download')return download(rawBytes(f),f.name);
 if(a==='locate'){
  let file=idx.get(id);if(!file)return;
  view='files';tab='map';query='';
  if(file.parent!==st.cwd)await run('CD '+quote(path(file.parent)),{silent:true,focus:id});
  else{selected=id;render()}
  $('.selected')?.scrollIntoView({block:'nearest'});return
 }
 if(a==='select'||a==='more'){
  if(selected!==id){selected=id;$('.filelist .selected')?.classList.remove('selected');$('.entry[data-id="'+id+'"]')?.classList.add('selected');inspector();$('.rowactions').innerHTML=fileActions(sel(),visible().length)}
  if(a==='more'){let e=sel();dialog(e.name,item('open',e.dir?'files':'edit',e.dir?'进入目录':e.binary?'预览附件':'读写正文',path(id))+item('move','move','移动到','更换所属目录，保留块链')+item('ren','ren','重命名','保留原有数据和块链')+(!e.dir?item('download','download','导出到电脑','下载当前文件的原始字节')+item('copy','copy','复制','创建独立的文件副本')+item('chain','link','查看块链','逐块检查后继指针'):item('zipFolder','download','导出目录 ZIP','打包本目录内的文件和子目录，保留空子目录'))+item('del','del','删除',e.dir?'仅支持空目录':'释放占用的所有数据块'))}return
 }
 if(a==='open'){if(f.binary)return binaryView(f);if(f.dir)return run('CD '+quote(f.name),{silent:true});return edit(f)}
 if(a==='append'||a==='write'){
  const isAdding=!!form.querySelector('[data-act=append].chosen');
  if(isAdding===(a==='append'))return;
  if(unsaved()&&$('#content').value!==(isAdding?'':f.text.replace(/\r\n?/g,'\n'))&&!confirm('切换写入方式会丢弃未保存的编辑，仍要切换吗？'))return;
  return edit(f,a==='append');
 }
 if(a==='treeMake')return nameBox('mkdir',f);
 if(['mkdir','mk','ren','copy'].includes(a))return nameBox(a,f);
 if(a==='del')return dialog('确认删除','<p>删除“'+esc(f.name)+'”'+(f.dir?'？只能删除空目录。':'并回收 '+f.blocks.length+' 个数据块？')+'</p>','删除',()=>run((f.dir?'RD ':'DEL ')+quote(f.name)),false,true);
 if(a==='chain'||a==='block'||a==='unit8')return inspectBlock(f,Number(arg)||0);
 if(a==='check')return run('CHECK');
 if(a==='defrag')return defrag();
 if(a==='policy')return run('POLICY '+arg,{message:'后续分配使用 '+arg});
 if(a==='undo'||a==='redo')return act(a);
 if(a==='mode')return dialog('切换磁盘',item('backup','download','下载备份','切换前可另存一份完整镜像。')+item('live','drive','本地磁盘 · 默认盘','与命令行共享 vdisk.dat，修改后自动保存。')+item('saveProject','copy','另存为项目','保留当前卷的目录和文件，在独立项目盘中继续。')+item('example','grid','碎片分配示例','重新载入 3 个目录、9 个文件的独立实验卷。')+item('tryMerge','treeIn','满盘更新演练','在已用完 256 块的沙盒中合并项目修订。')+item('practice','clock','误删恢复演练','取回旧稿和标本，并自动核对结果。')+item('empty','lab','空白沙盒','从全空的 256 块开始，可随时重新实验。'));
 if(['live','example','empty','practice'].includes(a)){
  if(st.mode==='live'&&!st.project&&a==='live')return modal.close();
  return dialog('切换磁盘','<p>'+(st.mode==='sandbox'?'当前沙盒的修改将丢失。':'本地磁盘的修改已保存。')+'切换后将清空撤销和重做记录。</p>','确定切换',async()=>{if(await act(a,'',{silent:a==='practice'})&&a==='practice')practiceView()});
 }
 if(a==='quit'&&st.recoveryError)return act('quit');
 if(a==='quit')return dialog('退出实验室','<p>'+(st.mode==='sandbox'?'当前沙盒的修改不会保留。':'本地镜像已保存。')+'退出将关闭本地服务。</p>','退出',()=>act('quit'));
 if(a==='help')return dialog('操作说明','<p>在“目录比对”中可核对两份文件夹、补交文件或制作增量更新包。用原目录和更新包可离线还原新版 ZIP。</p><p>Ctrl + K 全盘搜索，空格预览，F2 重命名，Alt + 方向键切换目录。勾选普通文件后可继续筛选，已勾选项保持选中。Shift 可连续勾选。界面默认保留回收副本，命令 DEL 直接删除。窄屏下用工具栏最右按钮查看详情。</p><p>单击文件查看块链，双击打开正文或进入目录。磁盘图每行 16 块，左侧标出起始块号。单击有色块可以反查文件，深色圆点标记首块。逐块查看可按 FAT 链的顺序读出各块保存的正文十六进制字节。</p><div class="note">沙盒只在内存运行。右上角切换至本地磁盘后自动保存。可拖入文件夹，或在“导入”中选择文件夹、展开 ZIP。重复合并自动跳过相同文件。UTF-8 文本可编辑，二进制附件支持逐块查看及原样导出。示例中的预分配文件可能没有正文。</div><p style="margin:12px 0">分配实验用同一卷的两个副本试分配。磁盘分析可预览整理，工具栏支持最近 20 次修改的撤销和重做。</p><p>进入“整理打包”可选择多个目录的文件，按模板编号、移动、复制或删除。也可添加电脑文件，生成附有离线索引的 ZIP 并复核清单。项目盘支持新建独立磁盘、将沙盒另存为项目，或从其他盘对比取回。编辑本地文本时点“开启暂存”，可在工作台找回草稿。</p><p>按 / 筛选名称，按 Ctrl + K 跨目录搜索。卷管理可查重、扩容、读写备份和导出 ZIP。在本地磁盘打开“历史版本”，可手动存快照或开启自动保护，跨会话取回旧文件。在底部命令栏输入 HELP 查看语法，用上下方向键调取历史。常用示例</p><p><code>MK note.txt 0<br>WRITE note.txt "我的笔记"<br>DIR *.txt<br>TYPE note.txt<br>FAT<br>CHECK</code></p><p>关闭前请按右上角退出按钮，以释放本地镜像。</p>',null,null,true);
}
document.addEventListener('click',e=>{if(rowClick8(e))return;let b=e.target.closest('[data-act]');if(b&&!b.disabled)action(b.dataset.act)});
document.addEventListener('dblclick',e=>{if(e.target.closest('.entry')&&!e.target.closest('button,input'))action('open')});
document.addEventListener('input',e=>{if(e.target.id==='find'){query=e.target.value;list()}});
document.addEventListener('keydown',e=>{
 if(e.isComposing||modal.open||st?.recoveryError||$('#d9Modal')?.open)return;
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();searchAll();return}
 if(e.target.id==='cmd'){
  if(e.key==='Enter')send();
  if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();histPos=Math.max(0,Math.min(history.length,histPos+(e.key==='ArrowUp'?-1:1)));e.target.value=history[histPos]?.line||''}
  return
 }
 if(e.target.id==='size'&&e.key==='Enter')return preview();
 if(e.target.matches('input,textarea'))return;
 if(e.key==='/'&&$('#find')){e.preventDefault();$('#find').focus()}
 if(e.key==='Escape'&&showLog)action('log');
 if(e.key==='Enter'&&e.target.matches('.entry')){action('select:'+e.target.dataset.id);action('open')}
});
form.addEventListener('submit',e=>{e.preventDefault();if(pending&&!busy)pending()});
modal.addEventListener('click',e=>{if(e.target===modal&&e.clientX<modal.getBoundingClientRect().left)action('close')});
function unsaved(){
 const el=$('#content');
 return modal.open&&el&&el.dataset.synced!=='1'&&el.value!==el.dataset.initial;
}
modal.addEventListener('cancel',e=>{if(unsaved()&&!confirm('放弃未保存的正文修改？'))e.preventDefault()});
window.addEventListener('beforeunload',e=>{if(unsaved()){e.preventDefault();e.returnValue=''}});
// 将当前快照导出为 ZIP32。采用 STORE，保留原始字节和空目录，整个过程不写入虚拟盘。
function buildArchive(entries, rootId = 0, parcel=false) {
  const utf8 = new TextEncoder(), children = new Map(), seen = new Set([0]);
  for (const f of entries) {
    if (!Number.isSafeInteger(f.id) || f.id < 1 || seen.has(f.id))
      throw new Error('目录项编号无效或重复');
    seen.add(f.id);
    if (!children.has(f.parent)) children.set(f.parent, []);
    children.get(f.parent).push(f);
  }
  if (rootId !== 0 && !entries.some(f => f.id === rootId && f.dir))
    throw new Error('导出目录不存在，请刷新后重试');

  // 文件和目录共享名称空间。仅改动 ZIP 内的名称，后缀放在扩展名之前。
  const names = new Map();
  const device = /^(?:con|prn|aux|nul|clock\$|conin\$|conout\$|(?:com|lpt)[0-9¹²³]) *(?:\.|$)/i;
  let files = 0, dirs = 0, renamed = 0;
  function safePath(prefix, f) {
    let name = f.name.replace(/[\\/:*?"<>|\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,'_')
                     .replace(/[. ]+$/, '') || '_';
    if (device.test(name)) name = '_' + name;
    // 为 Windows 解压目标留出空间。过深时以目录项编号区分移至顶层的子树。
    if (prefix.length + name.length > 200 && prefix.length > 168) {
      name = '_id' + f.id + '_' + name;
      prefix = '';
    }
    if (!names.has(prefix)) names.set(prefix, new Set());
    const used = names.get(prefix), dot = name.lastIndexOf('.');
    const ext = !f.dir && dot > 0 && name.length - dot <= 20 ? name.slice(dot) : '';
    const stem = name.slice(0, name.length - ext.length);
    for (let n = 1; ; n++) {
      const tail = (n === 1 ? '' : ' (' + n + ')') + ext;
      let base = '', bytes = utf8.encode(tail).length;
      for (const ch of stem) {
        bytes += utf8.encode(ch).length;
        if (bytes > 255 || prefix.length + base.length + ch.length + tail.length > 200) break;
        base += ch;
      }
      let part = (tail ? base : base.replace(/[. ]+$/, '') || '_') + tail;
      if (device.test(part)) part = '_' + part;
      const key = part.normalize('NFC').toUpperCase();
      if (used.has(key)) continue;
      used.add(key);
      if (part !== f.name) renamed++;
      return prefix + part + (f.dir ? '/' : '');
    }
  }
  function dosTime(stamp) {
    const t = /^(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d):(\d\d)$/.exec(stamp);
    if (!t || t[1] < 1980 || t[1] > 2107) return [0, 33];
    return [(t[4] << 11) | (t[5] << 5) | (t[6] >> 1),
            ((t[1] - 1980) << 9) | (t[2] << 5) | +t[3]];
  }
  const records = [], queue = [[rootId, '']], visited = new Set([rootId]);
  let localSize = 0, centralSize = 0;
  for (const [parent, prefix] of queue) {
    for (const f of children.get(parent) || []) {
      if (visited.has(f.id)) throw new Error('目录结构存在循环，无法导出');
      visited.add(f.id);
      const path = parcel ? f.name : safePath(prefix, f), name = utf8.encode(path);
      if (f.dir) { queue.push([f.id, path]); dirs++; } else files++;
      const body = f.dir ? new Uint8Array(0) : parcel ? f.a : rawBytes(f);
      const [time, date] = dosTime(f.created);
      records.push({name, body, time, date, crc:crc32(body), offset:localSize, dir:f.dir});
      localSize += 30 + name.length + body.length;
      centralSize += 46 + name.length;
    }
  }
  if (!rootId && records.length !== entries.length) throw new Error('目录结构不完整，无法导出');
  if (records.length >= 65535 || localSize + centralSize >= 0xffffffff)
    throw new Error('超出 ZIP32 容量，请分目录导出');
  const data = new Uint8Array(localSize + centralSize + 22), view = new DataView(data.buffer);
  let p = 0;
  function u16(v) { view.setUint16(p, v, true); p += 2; }
  function u32(v) { view.setUint32(p, v, true); p += 4; }
  function put(bytes) { data.set(bytes, p); p += bytes.length; }
  function header(r) {
    u16(20); u16(0x0800); u16(0); // ZIP 2.0、UTF-8、无压缩
    u16(r.time); u16(r.date); u32(r.crc);
    u32(r.body.length); u32(r.body.length); u16(r.name.length); u16(0);
  }
  for (const r of records) {
    u32(0x04034b50); header(r); put(r.name); put(r.body);
  }
  for (const r of records) {
    u32(0x02014b50); u16(20); header(r);
    u16(0); u16(0); u16(0); u32(r.dir ? 0x10 : 0x20); u32(r.offset); put(r.name);
  }
  u32(0x06054b50); u16(0); u16(0); u16(records.length); u16(records.length);
  u32(centralSize); u32(localSize); u16(0);
  return {data, files, dirs, renamed};
}


// 从命令行回到工作台时收起悬浮记录，避免遮住文件操作按钮。
app.addEventListener('click',()=>{if(showLog){showLog=false;dock()}},true);
async function practiceView(){
 if(!st?.practice||busy)return;
 dialog('恢复演练','<p id="lesson">正在读取演练备份…</p>');
 const mark=$('#lesson');
 try{
  const {image}=await readOnly({op:'practiceImage'});
  if(mark.isConnected&&modal.open)await browseImage(image,'演练备份 · 修改前',()=>modal.close(),'演练备份',true);
 }catch(err){if(mark.isConnected)alertIO(err)}
}
function gradePractice(){
 const target=folders.find(f=>!f.parent&&f.name==='实验一');
 const at=files.filter(f=>target&&f.parent===target.id);
 const has=(name,text)=>at.some(f=>!f.binary&&(!name||f.name===name)&&f.text===text);
 const record=p=>'第一组实验记录\r\n分配策略：'+p+'\r\n数据块大小：64 B\r\n';
 const result=[
  [at.some(f=>f.binary&&f.name==='数据标本.bin'&&sizeOf(f)===257&&rawBytes(f).every((b,i)=>b===(i&255))),'数据标本.bin 的 257 个字节与原件一致'],
  [has('分配记录.txt',record('BEST')),'新稿保留 BEST 策略'],
  [has('',record('FIRST')),'旧稿 FIRST 已另存'],
  [has('结论.txt','实验通过，保留最新结论'),'新增结论仍可读取']
 ];
 const passed=result.filter(([ok])=>ok).length;
 dialog('演练核对　'+passed+' / 4',result.map(([ok,label])=>'<p class="row" style="margin:10px 0;color:'+(ok?'#00776c':'#8a5615')+'">'+I(ok?'check':'help')+label+'</p>').join('')+
  '<div class="note">'+(passed===4?'已找回两份旧文件，其他修改也保留下来。可在工作台撤销整批取回，再试一次。':'进入 /实验一 后，取回缺失的标本和改写前的分配记录，保留自动建议的名称。')+'</div>'+
  '<div class="tips">'+btn('close','返回工作台','','primary')+btn('lesson','查看演练备份','archive','btn')+'</div>');
}
// 从当前卷或已校验的只读快照导出。ZIP 只携带用户文件，整盘迁移请用 .vfs。
function exportZip(entries,rootId=0,stem='FAT-Lab'){
 try{
  const a=buildArchive(entries,rootId);
  download(a.data,'FAT-'+Array.from(stem.replace(/[. ]+$/,'')).slice(0,70).join('')+'.zip');
  let msg='已请求下载 ZIP，含 '+a.files+' 个文件、'+a.dirs+' 个目录。';
  if(a.renamed)msg+='为兼容解压工具，包内有 '+a.renamed+' 个名称或路径已调整。原卷未改动。';
  if(modal.open&&$('#zipNote'))$('#zipNote').textContent=msg;
  else if(a.renamed)dialog('已导出兼容副本','<p>'+esc(msg)+'</p><div class="note">需要保留完整路径、名称与分配状态时，请再下载整盘备份。</div>');
  else {modal.close();notify(msg)}
 }catch(err){alertIO(err)}
}
async function readOnly(data){
 const res=await request(data);
 if(!res.ok)throw Error(res.output||'读取未完成');
 return res;
}
function zipNote(){return '<small id="zipNote" role="status"></small>'}
async function timeline(){
 const damaged=!!st.recoveryError,on=st.protection;
 dialog('本地版本','<p id="versionsLoading">正在读取版本目录…</p>',null,null,true);
 const mark=$('#versionsLoading');
 try{
  const {items}=await readOnly({op:'timeline'});
  if(!mark.isConnected||!modal.open)return;
  const sum=items.reduce((n,v)=>n+v.bytes,0);
  const settings=damaged?'<div class="note amber">当前盘无法载入。可单独下载旧文件，或先保留损坏原件再恢复整盘。</div>':
   '<section class="vpolicy"><div class="spread wrap"><h3>'+I('clock')+'　自动保护'+(on?'已开启':'未开启')+'</h3><div class="row wrap">'+
   btn('checkpoint','保存快照','plus','btn')+btn('toggleGuard',on?'关闭保护':'开启保护','check',on?'btn':'primary')+'</div></div>'+
   '<p>开启后记录每次修改前的整盘内容，最多保留最近 8 份。关闭后仍可手动保存。<br>快照包含已删除文件的旧内容，以明文保存在本机 vdisk.history 中。</p></section>';
  dialog('本地版本',settings+
   '<div class="spread wrap vtitle"><b>历史快照　'+items.length+' / 8</b><small>镜像合计 '+units(sum)+'　·　最新在前</small></div>'+
   (items.length?'<div class="vlist">'+items.map(v=>'<button type="button" class="vrow" data-version="'+esc(v.id)+'">'+
   '<span class="vmark">'+I('clock',17)+'</span><span class="fill"><b>'+esc(v.reason)+'</b><small>'+esc(v.created)+'　·　'+units(v.bytes)+'</small></span><span>查看文件</span>'+I('right',16)+'</button>').join('')+'</div>':
   '<div class="clean">暂无快照，可从外部备份读取文件。</div>')+
   '<div class="spread wrap tips">'+btn('restorePick','打开 .vfs 备份','archive','btn')+
   (damaged?'':btn('eraseVersions','清空历史','del','warn',!items.length))+'</div>',null,null,true);
  for(const el of form.querySelectorAll('[data-version]'))el.onclick=async()=>{
   if(el.disabled)return;el.disabled=true;
   try{
    const id=el.dataset.version,v=items.find(v=>v.id===id);
    const {image}=await readOnly({op:'version',id});
    if(el.isConnected&&modal.open)await browseImage(image,v.created+' · '+v.reason,timeline,'版本-'+id);
   }catch(err){if(el.isConnected)alertIO(err)}
   finally{el.disabled=false}
  };
 }catch(err){if(mark.isConnected&&modal.open){mark.textContent='未能读取本地版本，可使用外部备份。';mark.insertAdjacentHTML('afterend',item('restorePick','archive','打开 .vfs 备份','预检后再选择需要的内容'));alertIO(err)}}
}
function guardCommand(a){
 if(a==='eraseVersions')return dialog('清空历史快照','<p>删除本机保留的全部快照。当前盘及已下载的备份不变。'+(st.protection?'自动保护仍会记录后续修改。':'')+'</p><div class="note amber">清空后无法撤销，建议先下载需要的版本。</div>','永久清空',()=>changeGuard('clearHistory'),false,true);
 if(a==='checkpoint')return dialog('手动保存快照','<p>把本地磁盘的当前状态保存到 vdisk.history。快照不加密，已有 8 份时将移除最早一份。</p>','保存快照',()=>changeGuard('checkpoint'));
 const on=st.protection;
 dialog(on?'关闭自动保护':'开启自动保护',on?'<p>后续修改不再自动留存。现有快照仍可浏览、下载或清空。</p>':
 '<p>立即保存当前盘。以后在图形端或命令行修改本地盘前，自动保存旧版本。最多保留 8 份，超出时移除最早一份。</p><div class="note amber">快照保存在程序工作目录的 vdisk.history，未加密。删除文件后，历史版本中可能仍有副本。请勿随程序一起分享此文件。</div>',
 on?'关闭保护':'开启保护',()=>changeGuard('protection',{enabled:on?0:1}));
}
async function changeGuard(op,fields={}){
 if(await act(op,'',{fields,silent:true}))await timeline();
}
// 按完整路径建立索引。编号、块号和修改时间都不能证明内容一致。
function compareVolume(entries){
 const paths=new Map([[0,'']]),now=new Map(st.entries.map(f=>[path(f.id),f]));
 const list=[];
 for(const old of entries){
  const key=paths.get(old.parent)+'/'+old.name;
  if(old.dir){paths.set(old.id,key);continue}
  const cur=now.get(key),other=cur&&!cur.dir?cur:null;
  let state=cur?1:0,offset=-1;
  if(other){
   const a=rawBytes(old),b=rawBytes(other);
   let i=0;while(i<a.length&&i<b.length&&a[i]===b[i])i++;
   if(i<a.length||i<b.length)offset=i;
   else if(old.binary===other.binary)state=2;
  }
  list.push({old,other,key,state,offset,folder:!!cur?.dir});
 }
 return list.sort((x,y)=>x.state-y.state||x.key.localeCompare(y.key,'zh-CN'));
}
function snippet(f,offset){
 if(!f)return '';
 if(!f.bytes)return '<span class="muted">空文件</span>';
 const a=rawBytes(f),pos=Math.max(0,offset);
 if(f.binary){
  const start=8*Math.max(0,Math.floor(pos/8)-1),end=Math.min(start+32,a.length);
  let s='';
  for(let j=start;j<end;j++){
   if(j%8===0)s+=(j>start?'\n':'')+j.toString(16).padStart(5,'0')+'  ';
   s+=(j===offset?'<mark>'+hexTab[a[j]]+'</mark>':hexTab[a[j]])+' ';
  }
  return s;
 }
 let start=Math.max(0,pos-60),end=Math.min(a.length,pos+200);
 while(start>0&&(a[start]&192)===128)start--;
 while(end<a.length&&(a[end]&192)===128)end++;
 const decode=(x,y)=>esc(new TextDecoder('utf-8',{ignoreBOM:true}).decode(a.slice(x,y)));
 let text=decode(start,end);
 if(offset>=0&&pos<a.length){
  let i=pos,j=pos+1;
  while(i>start&&(a[i]&192)===128)i--;
  while(j<end&&(a[j]&192)===128)j++;
  if(a[i]>=65&&a[i]<=122)while(j<end&&j-i<22&&/[A-Za-z]/.test(String.fromCharCode(a[j])))j++;
  text=decode(start,i)+'<mark>'+decode(i,j)+'</mark>'+decode(j,end);
 }
 return (start?'…':'')+text+(end<a.length?'…':'');
}
async function browseImage(image,label,back,stem='外部备份',lesson=false,across=false){
 const mark=$('.fields');
 try{
  const {entries}=await readOnly({op:'contents',image});
  if(!mark.isConnected||!modal.open)return;
  const damaged=!!st.recoveryError,rows=compareVolume(entries);
  const states=damaged?['可下载']:['原路径缺失','内容有变','内容相同'];
  const selectedRows=new Set();
  let active=rows[0],filter=-1,q='';
  function visibleRows(){return rows.filter(r=>(filter===-1||r.state===filter)&&r.key.toLowerCase().includes(q))}
  const chips=[-1,...states.map((_,i)=>i)].map(i=>'<button type="button" data-kind="'+i+'">'+(i===-1?'全部':states[i])+' '+rows.filter(r=>i===-1||r.state===i).length+'</button>').join('');
  dialog(across?'从其他项目盘取回':damaged?'从快照取回文件':'对比与取回文件',
   '<div class="spread wrap vtop"><button id="vback" type="button">'+I('undo',16)+'返回</button><div class="fill cut" title="'+esc(label)+'">'+esc(label)+'</div>'+(damaged||lesson?'':'<button type="button" id="mergeTree">'+I('treeIn',16)+'合并目录树</button>')+'<button type="button" id="asZip">'+I('download',16)+'导出 ZIP</button><button type="button" id="asVfs">下载镜像</button></div>'+
   (lesson?'<div class="note trial">勾选缺失的标本和被改写的分配记录，取回至 /实验一。保留新稿和新增结论，完成后自动核对。</div>':'')+
   '<div class="spread wrap vfilter"><div class="row wrap">'+chips+'</div><input id="vsearch" type="search" placeholder="按原路径查找" aria-label="按原路径查找"></div>'+
   '<div class="vsides"><div id="vrows"></div><div id="vdetail"></div></div>'+
   zipNote()+(damaged?'':'<p class="vdest">取回至 <b>'+esc(st.path)+'</b>　·　仅复制所选文件，重名加序号，原有文件保持不变。</p>')+
   '<div class="spread wrap vbottom"><button type="button" class="warn" id="vwhole">'+(damaged?'修复本地盘…':'恢复整盘…')+'</button>'+
   (damaged?'':'<div class="row wrap"><small id="vcount"></small><button type="button" id="vget" class="primary">核对并取回</button></div>')+'</div>',null,null,true);
  modal.classList.add('versions');
  function details(){
   const el=$('#vdetail'),r=active;
   if(!r){el.innerHTML='<div class="clean">无匹配文件</div>';return}
   const {old,other,key,state,offset}=r;
   const section=(f,name)=>'<div class="spread"><b>'+name+'</b><small>'+(f.binary?'二进制':'文本')+' · '+sizeOf(f)+' B</small></div><pre>'+snippet(f,offset)+'</pre>';
   el.innerHTML='<div class="vfilename">'+pic(old)+'<b class="fill">'+esc(key)+'</b><button type="button" id="getOriginal" title="下载此文件" aria-label="下载此文件">'+I('download',16)+'下载</button></div>'+
    section(old,across?'来源项目':'备份内容')+(other?section(other,'当前内容'):'')+
    '<small>'+(damaged?'本地盘无法载入，可先将文件下载到电脑。':r.folder?'原路径现为目录。':!other?'当前卷没有此路径，移动或改名也会造成这种差异。':offset>=0?'首个不同字节位于偏移 '+offset+'（从 0 起算）。':state===2?'字节和文件类型均相同。':'字节一致，文件类型已改变。')+'</small>'+
    '';
   $('#getOriginal').onclick=()=>download(rawBytes(old),old.name);
  }
  function counts(){
   if(damaged)return;
   const n=selectedRows.size;
   $('#vcount').textContent='已选 '+n+' / 32';
   $('#vget').disabled=!n;
   for(const c of form.querySelectorAll('[data-take]'))c.disabled=!c.checked&&n>=32;
  }
  function draw(){
   const group=visibleRows();
   if(!group.includes(active))active=group[0];
   for(const c of form.querySelectorAll('[data-kind]'))c.setAttribute('aria-pressed',+c.dataset.kind===filter);
   $('#vrows').innerHTML=group.map(r=>'<div class="vpick" data-old="'+r.old.id+'" aria-current="'+(r===active)+'">'+
    (damaged?'':'<input type="checkbox" data-take="'+r.old.id+'" aria-label="取回 '+esc(r.key)+'" '+(selectedRows.has(r)?'checked':'')+'>')+
    '<button type="button" title="'+esc(r.key)+'"><span class="fill">'+esc(r.key)+'</span><span class="vbadge v'+r.state+'">'+(r.folder?'现为目录':states[r.state])+'</span></button></div>').join('')||
    '<div class="clean">'+(rows.length?'没有符合条件的文件':'此版本没有普通文件')+'</div>';
   $('#vrows').scrollTop=0;details();counts();
  }
  const byId=new Map(rows.map(r=>[r.old.id,r]));
  $('#vrows').onclick=e=>{
   const row=e.target.closest('[data-old]');if(!row)return;
   active=byId.get(+row.dataset.old);
   if(e.target.matches('input')){
    e.target.checked?selectedRows.add(active):selectedRows.delete(active);counts();
   }
   for(const r of form.querySelectorAll('[data-old]'))r.setAttribute('aria-current',r===row);
   details();
  };
  for(const c of form.querySelectorAll('[data-kind]'))c.onclick=()=>{filter=+c.dataset.kind;draw()};
  $('#vsearch').oninput=e=>{q=e.target.value.trim().toLowerCase();draw()};
  $('#vback').onclick=back;
  if($('#mergeTree'))$('#mergeTree').onclick=()=>mergeFromSnapshot(entries,label);
  $('#asVfs').onclick=()=>download(image,'FAT-'+stem+'.vfs');
  $('#asZip').onclick=()=>exportZip(entries,0,stem);
  if(across)$('#vwhole').replaceWith(document.createTextNode('来源盘只读'));else $('#vwhole').onclick=()=>confirmVolume(image,label,()=>browseImage(image,label,back,stem,lesson));
  if(!damaged)$('#vget').onclick=()=>{
   const used=new Set(st.entries.filter(f=>f.parent===st.cwd).map(f=>f.name));
   batchBox([...selectedRows].map(r=>{
    const f=r.old,name=suggested(f.name,used);used.add(name);
    return {name,original:r.key,binary:f.binary,locked:true,data:asHex(rawBytes(f)),n:sizeOf(f),restore:true,lesson};
   }));
  };
  draw();
 }catch(err){if(mark.isConnected&&modal.open)alertIO(err)}
}
async function confirmVolume(image,label,previous){
 const mark=$('.fields');
 try{
  const r=await readOnly({op:'inspect',image});
  if(mark.isConnected&&modal.open)reviewImage(image,label,r,previous);
 }catch(err){if(mark.isConnected)alertIO(err)}
}
function reviewImage(image,label,r,previous){
 const recovery=!!st.recoveryError;
 dialog('核对备份','<p>'+esc(label)+'</p><div class="tips"><span class="tag">校验通过</span>'+units(r.blockSize*256)+' · '+(r.best?'BEST':'FIRST')+' · '+r.used+' 块已分配</div>'+
  stats([['文件',r.files],['目录',r.dirs],['有效内容',units(r.bytes)]])+
  '<button class="item" type="button" id="pickFiles">'+I('files',23)+'<span><b>'+(previous?'返回文件对比':'浏览并选取文件')+'</b><small>'+(recovery?'逐个下载文件，或导出 ZIP。':'仅取回需要的文件，保留当前盘上的其余修改。')+'</small></span></button>'+
  (recovery?'<div class="note amber">将先把损坏原件另存为 vdisk.damaged-序号.dat，再用备份恢复本地盘。原件无法另存时将停止恢复。此操作不能撤销。</div>':
   '<div class="note amber">整盘恢复将替换'+(st.mode==='live'?'本地存档':'当前沙盒')+'中的 '+files.length+' 个文件、'+folders.length+' 个目录。恢复后返回根目录，可在当前会话撤销。</div><div class="tips">'+btn('backup','先备份当前盘','download','btn')+'</div>'),
   recovery?'保留原件并恢复':'确认替换当前盘',()=>act(recovery?'repair':'restore','',{fields:{image}}),true,true);
 $('#pickFiles').onclick=previous||(()=>browseImage(image,label,()=>reviewImage(image,label,r)));
}


function fromBytes(path,a){
 const binary=isBinary(a);
 return {path,dir:false,n:a.length,a,binary};
}
async function readImportZip(data) {
 const entries = await readZip(data);
 return entries.map(r => r.dir ? r : fromBytes(r.path, r.a));
}
async function walkDrop(roots,large=false){
 const list=[];
 async function visit(item,base){
  const path=base+item.name;
  safeRelative(path);
  requireSource(list.length<(large?4096:indexLimit),large?'拖入的目录项超过 4 096 项，请选择一个子目录。':'目录超过 1 000 条记录，请分批导入。');
  if(item.isFile){
   const f=await new Promise((resolve,reject)=>item.file(resolve,reject));
   list.push({path,dir:false,n:f.size,f});
  }else if(item.isDirectory){
   list.push({path,dir:true,n:0});
   const reader=item.createReader();
   for(;;){
    const chunk=await new Promise((resolve,reject)=>reader.readEntries(resolve,reject));
    if(!chunk.length)break;
    for(const child of chunk)await visit(child,path+'/');
   }
  }else throw Error('请只选择普通文件和目录。');
 }
 for(const item of roots)await visit(item,'');
 return list;
}
function importDrop(dt){
 const nodes=Array.from(dt.items||[],i=>i.webkitGetAsEntry?.());
 if(nodes.some(n=>n?.isDirectory)){
  if(nodes.some(n=>!n))return alertIO(Error('部分文件无法读取，请分别选择。'));
  openSource('文件夹',()=>walkDrop(nodes));
 }else if(dt.files.length)loadFiles([...dt.files]);
}
async function openSource(label,load){
 dialog('检查来源','<p id="checking">正在读取文件名和内容…</p>');
 const el=$('#checking'),live=()=>el.isConnected&&modal.open;
 try{
  const list=checkSource(await load());
  for(const r of list){
   if(!live())return;
   if(!r.f)continue;
   const a=new Uint8Array(await r.f.arrayBuffer());
   requireSource(a.length===r.n,'文件已变化，请重新选择。');
   Object.assign(r,fromBytes(r.path,a));delete r.f;
  }
  if(live())mergeBox(list,label);
 }catch(e){
  if(!live())return;
  dialog('无法读取来源','<p>'+esc(e.message)+'</p><div class="note">当前卷没有修改。</div><div class="tips">'+btn('import','重新选择','upload','primary')+'</div>');
 }
}
function directoryInputs(){
 return '<div class="chooseGroup"><button type="button" id="chooseTree">'+I('treeIn',25)+'<span><b>选择文件夹</b><small>保留目录结构，比较新旧内容</small></span></button>'+
  '<button type="button" id="chooseZip">'+I('archive',25)+'<span><b>展开 ZIP</b><small>读取整包，校验后按需合并</small></span></button></div>'+
  '<input hidden type="file" id="folderFiles" webkitdirectory multiple aria-label="选择文件夹">'+
  '<input hidden type="file" id="archiveFile" accept=".zip" aria-label="展开 ZIP">'+
  '<p class="tiny">每批最多 512 个文件和空目录，内容共 1 MiB。选择文件夹时可能省略空目录，需要保留时请拖入目录或使用 ZIP。</p>'+
  '<button type="button" class="tryMerge" data-act="tryMerge">'+I('lab',19)+'体验满盘合并 <small>独立沙盒</small>'+I('right',15)+'</button>';
}
function connectDirectory(){
 $('#chooseTree').onclick=()=>$('#folderFiles').click();
 $('#chooseZip').onclick=()=>$('#archiveFile').click();
 $('#folderFiles').onchange=e=>{
  const list=Array.from(e.target.files,f=>({path:f.webkitRelativePath,dir:false,n:f.size,f}));
  if(list.length)openSource('文件夹',()=>list);
 };
 $('#archiveFile').onchange=e=>{
  const f=e.target.files[0];if(!f)return;
  openSource(f.name,async()=>{
   requireSource(f.size<=4194304,'ZIP 文件最大为 4 MiB。');
   return readImportZip(new Uint8Array(await f.arrayBuffer()));
  });
 };
}
function mergeFromSnapshot(entries,label){
 const paths=new Map([[0,'']]);
 return openSource(label,()=>entries.map(f=>{
  const path=paths.get(f.parent)+f.name;
  if(f.dir){paths.set(f.id,path+'/');return {path,dir:true,n:0}}
  return {path,dir:false,n:sizeOf(f),a:rawBytes(f),binary:f.binary,explicit:true};
 }));
}


// 预览不改变卷。只把用户选定的新增与更新条目交给 C++，合并时由内核重新验证。
function diffTree(source,strip,example){
 const base=st.path==='/'?'/':st.path+'/';
 const current=new Map();
 for(const f of st.entries){
  const p=path(f.id);
  if(p.startsWith(base))current.set(p.slice(base.length),f);
 }
 const incoming=new Set(),parents=new Set(),roots=new Set(),rows=[];
 for(const r of source){
  const p=strip?r.path.split('/').slice(1).join('/'):r.path;
  if(!p)continue;
  incoming.add(p);roots.add(p.split('/')[0]);
  for(let i=p.indexOf('/');i>=0;i=p.indexOf('/',i+1))parents.add(p.slice(0,i));
 }
 const taken=new Set([...current.keys(),...incoming,...parents]);
 const sameFile=(record,f)=>{
  if(!f||f.dir||record.n!==sizeOf(f)||(record.explicit&&record.binary!==f.binary))return false;
  const a=rawBytes(f);
  return record.a.every((v,i)=>v===a[i]);
 };
 for(const record of source){
  const p=strip?record.path.split('/').slice(1).join('/'):record.path;
  if(!p||(record.dir&&parents.has(p)))continue; // 非空父目录按需创建
  const old=current.get(p);
  let kind='add',how='add',blocked='';
  for(let i=p.indexOf('/');i>=0;i=p.indexOf('/',i+1)){
   const key=p.slice(0,i);
   if(current.has(key)&&!current.get(key).dir){blocked=key;break}
  }
  if(blocked||(old&&old.dir!==record.dir)){kind='conflict';how='skip'}
  else if(old){
   if(record.dir||sameFile(record,old)){
    kind='same';how='skip';
   }else{kind='edit';how=example?'replace':'copy'}
  }
  let copy='',duplicate='';
  if(kind==='edit'){
   const prefix=parentOf(p),inUse={has:name=>taken.has(prefix+name)};
   copy=prefix+suggested(stemOf(p),inUse);taken.add(copy);
   // 查已保留的同名编号副本，即使中间某个序号已空出也不重复写入。
   const original=stemOf(p),dot=original.lastIndexOf('.');
   const ext=dot>0&&bytes(original.slice(dot))<=48?original.slice(dot):'';
   const stem=original.slice(0,original.length-ext.length);
   for(const [key,existing] of current){
    if(parentOf(key)!==prefix||incoming.has(key)||existing.dir||!key.endsWith(ext))continue;
    const name=stemOf(key),m=/ \(([2-9]|[1-9]\d+)\)$/.exec(name.slice(0,name.length-ext.length));
    if(!m)continue;
    let expected=Array.from(stem);
    while(bytes(expected.join('')+m[0]+ext)>255)expected.pop();
    if(expected.join('')+m[0]+ext===name&&sameFile(record,existing)){
     duplicate=key;how='skip';break;
    }
   }
  }
  const binary=kind==='same'?old.binary:record.binary;
  rows.push({...record,p,kind,how,old,copy,blocked,duplicate,binary});
 }
 // 目标独有项限定在所选子树中，不会被写入或删除。
 for(const [p,f] of current)if(!f.dir&&!incoming.has(p)&&(strip||roots.has(p.split('/')[0])))
  rows.push({p,kind:'local',how:'skip',old:f,n:sizeOf(f)});
 const order=['conflict','edit','add','same','local'];
 rows.sort((a,b)=>order.indexOf(a.kind)-order.indexOf(b.kind)||a.p.localeCompare(b.p,'zh-CN'));
 rows.forEach((r,i)=>r.i=i);
 return {current,rows};
}
function mergePlan(tree,expand,trim){
 const b=expand?4096:bs(),trimmed=trim?spare(b):0;
 const create=new Set(),entries=[];
 let released=trimmed,need=0,added=0,replaced=0,payload=0,err='';
 for(const r of tree.rows){
  if(r.how==='skip')continue;
  const key=r.how==='copy'?r.copy:r.p;
  if(bytes(key)>4096)err='副本路径过长，请跳过或改为替换。';
  for(let i=key.indexOf('/');i>=0;i=key.indexOf('/',i+1)){
   const dir=key.slice(0,i);
   if(!tree.current.has(dir))create.add(dir);
  }
  entries.push({r,key});
  if(r.dir){create.add(key);continue}
  let old=0;
  if(r.how==='replace'){
   replaced++;
   old=trim?Math.ceil(sizeOf(r.old)/b):r.old.blocks.length;
  }else added++;
  const delta=Math.ceil(r.n/b)-old;
  released+=Math.max(0,-delta);need+=Math.max(0,delta);
  payload+=r.n;
 }
 const slotFree=1000-3-files.length-3*folders.length,slotNeed=3*create.size+added;
 const left=free.length+released-need;
 if(slotNeed>slotFree)err='目录表还缺 '+(slotNeed-slotFree)+' 个槽位。可跳过部分文件或先移除空目录。';
 else if(left<0)err='还缺 '+(-left)+' 个数据块。'+(entries.some(e=>e.r.how==='copy')?'可改用替换，或跳过部分文件。':'请跳过部分文件或先释放空间。');
 else if(!entries.length)err=tree.rows.some(r=>r.kind==='edit'||r.kind==='add')?'当前没有选中的更改。':'没有需要写入的条目。';
 return {entries,added,replaced,dirs:create.size,released,need,trimmed,left,slotFree,slotNeed,err,payload,b};
}
const lineOf=(r,p,policy='add')=>[r.dir?'d':r.binary?'b':'t',policy,p,r.dir?'':asHex(r.a)].join('\t');
function diffSample(r){
 const right=r.a,left=rawBytes(r.old);let i=0;
 while(i<left.length&&i<right.length&&left[i]===right[i])i++;
 const entry={bytes:r.n,binary:r.binary};
 if(r.binary)entry.hex=asHex(right);
 else entry.text=new TextDecoder('utf-8',{ignoreBOM:true}).decode(right);
 const box=(title,f)=>'<div><b>'+title+'</b>　'+(f.binary?'二进制':'文本')+' · '+f.bytes+' B<pre>'+snippet(f,i)+'</pre></div>';
 return '<small>'+(i===left.length&&i===right.length?'内容相同，类型不同':'首个不同字节偏移 '+i)+'</small><div class="deltaText">'+box('当前版本',r.old)+box('来源版本',entry)+'</div>';
}
function mergeBox(source,label,example=false){
 const root=source[0]?.path.split('/')[0]||'';
 const canStrip=source.some(r=>r.path.includes('/'))&&source.every(r=>r.path.startsWith(root+'/')||(r.dir&&r.path===root));
 let strip=canStrip&&st.cwd!==0&&idx.get(st.cwd)?.name===root;
 let tree=diffTree(source,strip,example),expand=false,trim=false,filter='all',queryText='',detail=-1;
 const kinds={all:'全部',edit:'改动',add:'新增',same:'相同',local:'仅目标',conflict:'冲突'};
 const ops={add:'新增',skip:'跳过',copy:'保留两份',replace:'替换旧版'};
 const visibleChanges=()=>tree.rows.filter(r=>(filter==='all'||r.kind===filter)&&r.p.toLowerCase().includes(queryText));
 function options(values,k){return values.map(v=>'<option value="'+v+'" '+(v===k?'selected':'')+'>'+ops[v]+'</option>').join('')}
 function rowHTML(r){
  const {p,kind,old,n,how,i}=r,change=kind==='edit';
  const desc=kind==='local'?'仅在目标中，保留原文件':kind==='conflict'?'文件与目录重名，跳过此路径'+(r.blocked?' · '+r.blocked:''):
    r.dir?'空目录':(r.binary?'二进制':'文本')+' · '+(change?units(sizeOf(old))+' → ':'')+units(n);
  const actions=change?['copy','replace','skip']:kind==='add'?['add','skip']:[];
  const name='<span class="mname"><b>'+esc(p)+'</b><small>'+esc(desc)+'</small></span>';
  return '<div class="mrow" data-mrow="'+i+'"><span class="mbadge '+kind+'">'+kinds[kind]+'</span>'+
   (change?'<button type="button" data-compare="'+i+'" aria-expanded="'+(detail===i)+'" title="展开内容对比">'+name+I('down',14)+'</button>':name)+
   '<span class="mblocks" data-cap="'+i+'"></span>'+
   (actions.length?'<select data-how="'+i+'" aria-label="'+esc(p)+' 的处理方式">'+options(actions,how)+'</select>':
    '<span class="mstill">'+(kind==='local'?'保留':kind==='conflict'?'跳过':'不写入')+'</span>')+
   '<span class="mcopy" '+(how==='copy'?'':'hidden')+'>另存为 '+esc(r.copy)+'</span>'+
   (r.duplicate?'<span class="mcopy">已有相同副本 '+esc(r.duplicate)+'</span>':'')+
   (detail===i?'<div class="mdetail">'+diffSample(r)+'</div>':'')+'</div>';
 }
 function summary(){
  const p=mergePlan(tree,expand,trim);
  const meter=(label,value,style='')=>'<div><span>'+label+'</span><b class="'+style+'">'+value+'</b></div>';
  for(const el of form.querySelectorAll('[data-cap]')){
   const r=tree.rows[+el.dataset.cap],old=r.old?.blocks.length||0;
   const n=r.how==='skip'?(trim&&r.old?Math.ceil(sizeOf(r.old)/p.b):old):Math.ceil(r.n/p.b);
   const before=r.how==='copy'?0:old;
   el.className='mblocks'+(n<before?' reclaim':n>before?' charge':'');
   el.textContent=r.dir||r.kind==='conflict'?'':(before===n?n:before+' → '+n)+' 块';
   el.title=r.how==='copy'?'仅计新副本，原文件保留':'当前占块与计划占块';
  }
  $('#mStats').innerHTML='<div class="mcap"><span>'+(p.left>=0?'合并后可用块':'空间不足')+'</span><div class="spread"><div><strong>'+(p.left>=0?p.left:'差 '+(-p.left))+'</strong> / 256</div><span>'+units(p.b)+' / 块</span></div>'+
   '<div class="mtrack" title="绿色表示剩余空间"><i style="width:'+Math.max(0,p.left*100/256)+'%"></i></div>'+
   '<div class="mcalc">'+meter('当前空闲',free.length)+meter('先回收','+ '+p.released,'good')+meter('再分配','− '+p.need)+'</div></div>'+
   '<div class="mquota">'+meter('新增文件',p.added+' 个')+meter('替换文件',p.replaced+' 个')+meter('新建目录',p.dirs+' 个')+
   meter('写入内容',p.payload.toLocaleString('en-US')+' B')+meter('占用空槽',p.slotNeed+' / '+p.slotFree)+'</div>';
  const t=spare(expand?4096:bs());
  $('#trimNum').textContent=t+' 块';$('#mtrim').disabled=!t;
  $('#mWarn').textContent=p.err||(p.replaced?'已选替换，下一步将列出被改写的文件。':'只添加所选内容，保留目标盘已有文件。');
  $('#mWarn').classList.toggle('trouble',!!p.err&&!!p.entries.length);
  $('#mnext').disabled=!!p.err;
  $('#mnext').textContent='核对合并 · '+p.entries.length+' 项';
  const visible=visibleChanges(),edits=visible.filter(r=>r.kind==='edit').length;
  $('#mNone').disabled=!visible.some(r=>r.how!=='skip');
  if($('#mbulk')){
   $('#mbulk').disabled=!edits;
   $('#mbulk').options[0].textContent='处理可见改动 ('+edits+')';
  }
  const hidden=p.entries.length-visible.filter(r=>r.how!=='skip').length;
  if(hidden)$('#mWarn').textContent+=' 清单另含 '+hidden+' 项未显示的更改。';
 }
 function table(){
  const box=$('#mRows'),top=box.scrollTop;
  const list=visibleChanges();
  box.innerHTML=list.map(rowHTML).join('')||'<div class="clean">没有符合条件的项目</div>';
  box.scrollTop=top;
  for(const el of form.querySelectorAll('[data-mf]'))el.setAttribute('aria-pressed',el.dataset.mf===filter);
  summary();
 }
 function draw(){
  const tabs=Object.entries(kinds).map(([key,name])=>{
   const n=tree.rows.filter(r=>key==='all'||r.kind===key).length;
   return n?'<button type="button" data-mf="'+key+'">'+name+' '+n+'</button>':'';
  }).join('');
  const body='<div class="mergeHead">'+I('treeIn',20)+'<b class="cut" title="'+esc(label)+'">'+esc(label)+'</b>'+I('right',16)+
   '<span class="fill cut" title="'+esc(st.path)+'">'+(st.mode==='live'?'本地磁盘':'实验沙盒')+'　'+esc(st.path)+'</span>'+
   (canStrip&&!example?'<label><input id="strip" type="checkbox" '+(strip?'checked':'')+'>仅合并顶层目录内的内容</label>':'')+'</div>'+
   (example?'<div class="trialNote">初稿已占满磁盘。切换“保留两份”和“替换旧版”，观察可用块的变化。</div>':'')+
   '<div class="mergeGrid"><div class="mergeList"><div class="mtabs">'+tabs+'</div><div class="mactions">'+
   '<input id="mq" class="fill" type="search" aria-label="筛选合并路径" placeholder="按路径筛选" value="'+esc(queryText)+'">'+
   (tree.rows.some(r=>r.kind==='edit')?'<select id="mbulk" aria-label="批量处理可见改动"><option value="">处理可见改动</option>'+options(['copy','replace','skip'],'')+'</select>':'')+
   '<button id="mNone" type="button">跳过可见项</button><button id="mReset" type="button">重置</button></div>'+
   '<div id="mRows"></div><small class="mhelp">点击改动文件可对比内容。相同项不重复写入，目标独有文件始终保留。</small></div>'+
   '<aside class="mAside"><div id="mStats"></div><div class="mchecks">'+
   (bs()===64?'<label><input id="mexpand" type="checkbox" '+(expand?'checked':'')+'>同时扩容至 1 MiB</label>':'')+
   '<label><input id="mtrim" type="checkbox" '+(trim?'checked':'')+'>回收全盘预留 <b id="trimNum"></b></label></div>'+
   '<p id="mWarn" aria-live="polite"></p><button class="primary" id="mnext" type="button"></button></aside></div>';
  dialog(example?'满盘更新演练':'文件夹合并',body,'',null,true);
  modal.classList.add('mergeDialog');
  for(const el of form.querySelectorAll('[data-mf]'))el.onclick=()=>{filter=el.dataset.mf;$('#mRows').scrollTop=0;table()};
  $('#mq').oninput=e=>{queryText=e.target.value.toLowerCase();table()};
  $('#mRows').onclick=e=>{
   const el=e.target.closest('[data-compare]');if(!el)return;
   const i=+el.dataset.compare;detail=i===detail?-1:i;table();
   const row=form.querySelector('[data-mrow="'+i+'"]');
   row.querySelector('button').focus({preventScroll:true});row.scrollIntoView({block:'nearest'});
  };
  $('#mRows').onchange=e=>{
   if(!e.target.matches('[data-how]'))return;
   const r=tree.rows[+e.target.dataset.how];
   r.how=e.target.value;e.target.closest('.mrow').querySelector('.mcopy').hidden=r.how!=='copy';summary();
  };
  if($('#mbulk'))$('#mbulk').onchange=e=>{
   if(!e.target.value)return;
   for(const r of visibleChanges())if(r.kind==='edit')r.how=e.target.value;
   e.target.value='';table();
  };
  $('#mNone').onclick=()=>{for(const r of visibleChanges())r.how='skip';table()};
  $('#mReset').onclick=()=>mergeBox(source,label,example);
  if($('#strip'))$('#strip').onchange=e=>{
   strip=e.target.checked;tree=diffTree(source,strip,example);filter='all';detail=-1;queryText='';draw();
  };
  if($('#mexpand'))$('#mexpand').onchange=e=>{
   expand=e.target.checked;
   if(!spare(expand?4096:bs()))trim=$('#mtrim').checked=false;
   summary();
  };
  $('#mtrim').onchange=e=>{trim=e.target.checked;summary()};
  $('#mnext').onclick=()=>review(mergePlan(tree,expand,trim));
  table();
 }
 function review(p){
  if(p.err)return;
  const danger=p.replaced||trim;
  const details=p.entries.map(({r,key})=>'<div class="confirmRow"><span class="mbadge '+(r.how==='replace'?'edit':'add')+'">'+
   (r.how==='replace'?'替换':r.dir?'目录':'新增')+'</span><span class="fill">'+esc(key)+'</span>'+(r.dir?'':units(r.n))+'</div>');
  const body='<p>合并到 <b>'+esc(st.path)+'</b>　·　'+(st.mode==='live'?'本地磁盘，成功后自动保存':'沙盒，退出后清空')+'</p>'+
   '<div class="confirmList">'+details.join('')+'</div><p>新建 '+p.dirs+' 个目录，写入 '+p.payload+' B，完成后剩余 '+p.left+' 块。</p>'+
   '<div class="note '+(danger?'amber':'')+'">'+(p.replaced?'将覆盖 '+p.replaced+' 个同路径文件。':'')+(expand?'块长将由 64 B 扩至 4 KiB。':'')+(trim?'全盘释放 '+p.trimmed+' 个完整预留块，涉及其他目录。':'')+
   '整批写入，一次撤销可还原。电脑上的来源文件不会改变。</div><div class="tips"><button type="button" class="btn" id="mback">返回调整</button>'+
   (danger?btn('backup','先备份当前盘','download','btn'):'')+'</div>';
  dialog('确认合并',body,p.replaced?'替换并合并':'确认合并',async()=>{
   const fields={manifest:p.entries.map(({r,key})=>lineOf(r,key,r.how==='replace'?'replace':'add')).join('\n'),
    expand:Number(expand),trim:Number(trim)};
   const ok=await act('merge','',{fields,focus:p.entries[0].key.split('/')[0],silent:example});
   if(!ok)return;
   if(view!=='files'){view='files';render()}
   if(example){
    const compare=diffTree(source,false,false).rows;
    const pass=compare.every(r=>r.kind==='same'||r.kind==='local')&&compare.some(r=>r.kind==='local'&&r.p.endsWith('/本地批注.txt')&&r.old.text===demoLocalNote);
    dialog(pass?'核对通过':'还有差异','<p>'+esc(st.output)+'</p>'+
     '<div class="note">'+(pass?'修订稿与当前目录逐字节相同，原有的本地批注也保留了。':'部分修订未应用，可重新载入演练再试。')+'当前剩余 '+free.length+' 块。</div>'+
     '<div class="tips">'+btn('close','查看工作台','','primary')+btn('undo','撤销本批','undo','btn')+'</div>');
   }
  },true,!!danger);
  $('#mback').onclick=draw;
 }
 draw();
}


// 生成满盘合并所用的两版 ZIP，仍走普通导入的解析与校验流程。
function mergeExamples() {
  const enc = new TextEncoder();
  const sample = Uint8Array.from({length: 58 * 256}, (_, i) => i & 255);
  function sequence(count) {
    let csv = 'seq,offset\r\n';
    for (let i = 0; i < count; ++i)
      csv += String(i).padStart(3, '0') + ',' + String(64 * i).padStart(5, '0') + '\r\n';
    return csv;
  }
  function pack(files) {
    const entries = files.map(([name, data], i) => ({
      id: i + 1, parent: 0, dir: false, name,
      a: typeof data === 'string' ? enc.encode(data) : data
    }));
    return buildArchive(entries, 0, true).data;
  }
  const commands = "在课程项目目录下依次输入\r\n" +
      "CD 数据\r\n" +
      "DIR *.bin\r\n" +
      "FAT\r\n" +
      "CD ..\r\n" +
      "CHECK\r\n";
  const rules = "标本从 00 到 FF 循环，共 58 轮。每行取块首字节，以十六进制记录读数。\r\n";
  return [
    pack([
      ["课程项目/01-实验记录.md", "# 块首字节读取实验\r\n" +
        "\r\n" +
        "初稿取前 92 个块，每块读取一个字节。待验证读数周期。\r\n"],
      ["课程项目/数据/字节标本.bin", sample],
      ["课程项目/数据/抽样序列.csv", sequence(92)],
      ["课程项目/本地批注.txt", "答辩前再核对一次末块读数。此批注仅在初稿中保留，合并时请勿移除。\r\n"],
      ["课程项目/说明/基线命令.txt", commands],
      ["课程项目/说明/读写规则.txt", rules],
    ]),
    pack([
      ["课程项目/01-实验记录.md", "# 块首字节读取实验\r\n" +
        "\r\n" +
        "## 修订方法\r\n" +
        "\r\n" +
        "标本按 00 至 FF 顺序循环写入。每个教学块含 64 字节，连续四个块正好覆盖一个完整周期。为检查周期边界，将抽样范围缩至前 22 块，覆盖五个完整周期并保留两次读数。\r\n" +
        "\r\n" +
        "## 检验步骤\r\n" +
        "\r\n" +
        "1. 按抽样序列中的偏移依次定位块首。\r\n" +
        "2. 对照十六进制视图，核对每四个读数是否重复。\r\n" +
        "3. 检查最后两次读数是否回到 00 和 40。\r\n"],
      ["课程项目/数据/字节标本.bin", sample],
      ["课程项目/数据/抽样序列.csv", sequence(22)],
      ["课程项目/结论.txt", "每次移动 64 字节，读数依次为 00、40、80、C0，随后循环。偏移 1280 和 1344 的两个读数为 00 和 40，与周期预测一致。\r\n"],
      ["课程项目/说明/基线命令.txt", commands],
      ["课程项目/说明/读写规则.txt", rules],
    ]),
  ];
}
let demoLocalNote='';
function tryMerge(){
 dialog('满盘更新演练','<p>用课程项目初稿占满 256 块，再预览修订稿。试着在保留本地批注的同时，合并两处改动和一份新增文件。</p>'+
  '<div class="note '+(st.mode==='sandbox'?'amber':'')+'">'+(st.mode==='sandbox'?'将清空当前沙盒和撤销记录，建议先下载备份。':'将切换至独立的内存沙盒，清空会话撤销记录，本地磁盘与历史快照不变。')+'</div>'+
  '<div class="tips">'+btn('backup','下载当前卷','download','btn')+'</div>','载入沙盒',async()=>{
   const root=$('#submit');root.disabled=true;
   try{
    const [a,b]=await Promise.all(mergeExamples().map(readImportZip));
    if(!root.isConnected||!modal.open)return;
    demoLocalNote=new TextDecoder().decode(a.find(r=>r.path.endsWith('/本地批注.txt')).a);
    if(!await act('empty','',{silent:true}))return;
    if(await act('merge','',{fields:{manifest:a.map(r=>lineOf(r,r.path)).join('\n')},silent:true}))mergeBox(b,'课程项目 · 修订稿',true);
   }catch(e){alertIO(e)}
   finally{root.disabled=false}
  });
}


async function makeParcel(rows,title,stamp=''){
 const paths=parcelPaths(rows),enc=new TextEncoder();
 const files=rows.map((r,i)=>{
  parcelAssert(r.a instanceof Uint8Array,'第 '+(i+1)+' 个文件未读取完整。');
  return {path:r.path,packed:paths[i],bytes:r.a.length,crc32:''};
 });
 const manifest=parcelManifest(title,files);
 files.forEach((f,i)=>f.crc32=parcelCRC(rows[i].a));
 const index=enc.encode(parcelIndex(manifest)),json=enc.encode(parcelJSON(manifest));
 parcelAssert(index.length+json.length<=6*1048576,'索引与清单过大，请缩短原路径或分批导出。');
 const entry=(id,name,a,created=stamp)=>({id,parent:0,dir:false,name,a,created});
 const entries=[entry(1,'index.html',index),entry(2,'manifest.json',json),
  ...rows.map((r,i)=>entry(i+3,paths[i],r.a,r.created||stamp))];
 const {data}=buildArchive(entries,0,true);
 return {data,manifest};
}



// 选中的虚拟文件只在同一次会话版本内有效。电脑文件由浏览器持有，永不发给本机服务。
const hand={disk:new Set(),local:new Map(),filter:'all',q:'',sort:'path'};
function resetHand(full){
 hand.disk.clear();hand.filter='all';hand.q='';
 if(full)hand.local.clear();
}
function handWarn(name,n){
 if(/(?:^|\/)(\.git|\.work|\.build|\.svn|\.idea|node_modules|__pycache__|\.venv|\.vscode|\.env(?:\.[^/]*)?|vdisk(?:\.[^/]*)?|~\$[^/]*|desktop\.ini|thumbs\.db|[^/]*\.(tmp|bak|part|lock|pem|key|pfx))(?=\/|$)/i.test(name))return '建议排除';
 if(!n)return '空文件';
 return n>67108864?'超过上限':'';
}
function handItems(){
 const v=files.map(f=>({f,id:f.id,name:f.name,path:path(f.id).slice(1),n:sizeOf(f)})),all=[...v,...hand.local.values()];
 for(const r of all){r.warn=handWarn(r.path,r.n);r.sel=r.host?r.mark:hand.disk.has(r.id)}
 return all.sort((a,b)=>(hand.sort==='size'?b.n-a.n:0)||a.path.localeCompare(b.path,'zh-CN',{numeric:true}));
}
function setHand(r,on){if(r.host)r.mark=on;else if(on)hand.disk.add(r.id);else hand.disk.delete(r.id);r.sel=on}
function handPage(){
 app.innerHTML='<div class="handoff"><section class="card hlist"><div class="spread wrap ht"><h2>整理与打包</h2><div class="row wrap">'+
 '<button type="button" class="btn" id="hfiles">'+I('plus',16)+'电脑文件</button><button type="button" class="btn" id="htree">'+I('treeIn',17)+'电脑文件夹</button></div></div>'+
 '<input type="file" hidden multiple id="hfile"><input type="file" multiple webkitdirectory hidden id="hdir"><input type="file" hidden accept=".zip" id="hzip">'+
 '<div class="row hsearch">'+I('search')+'<input type="search" class="fill" id="hq" aria-label="筛选打包文件" placeholder="按文件名、路径或扩展名筛选" value="'+esc(hand.q)+'"><select id="hsort" aria-label="排序方式"><option value="path">路径顺序</option><option value="size">大文件优先</option></select></div>'+
 '<div class="spread wrap hbar"><div class="row wrap" id="hfilters"></div><button type="button" id="hclean" title="取消勾选空文件、超限文件及常见的临时文件">排除提示项</button></div>'+
 '<div class="hrow hlabels"><input type="checkbox" id="hall" aria-label="全选筛选结果"><span>文件与路径</span><span>来源</span><span>大小</span><span>提示</span></div>'+
 '<div id="hrows"></div><div class="spread hbase"><small id="hcount"></small><button type="button" id="hmore">显示更多</button><button id="hforget" type="button">移除电脑清单</button></div></section>'+
 '<aside class="hside"><section class="hbox card"><div class="spread"><b>交付清单</b><button type="button" id="hclear">清空选择</button></div><div class="row htotal" id="htotal"></div><div class="htrack"><i id="hlevel"></i></div><p id="hsummary"></p>'+
 '<button type="button" id="hpack">'+I('archive')+'预览交付包</button><button type="button" id="hverify">'+I('check',16)+'核对已有 ZIP 交付包</button></section>'+
 '<section class="card htools"><div class="spread"><h3>批量整理</h3><div class="row">'+B('undo','undo','撤销上一步',!st.canUndo)+B('redo','redo','重做上一步',!st.canRedo)+'</div></div><p id="hwhich"></p>'+
 '<div class="hacts">'+Object.entries(batchLabels).map(([key,v])=>'<button type="button" class="btn '+(key==='delete'?'warn':'')+'" data-hkind="'+key+'">'+I(v[1],17)+v[0]+'</button>').join('')+'</div><small>先预览，再整批提交。可一次撤销。</small></section>'+
 '<div class="hlocal">'+I('drive',19)+'<div><b>电脑文件只用于打包</b><p>可拖入文件或文件夹。文件仅在浏览器内读取，不写入虚拟盘。切换磁盘或刷新页面将清空清单。</p></div></div></aside></div>';
 const box=$('#hrows'),q=$('#hq'),sort=$('#hsort');
 let filtered=[],limit=100;
 function visibleRows(rows){
  const term=hand.q.trim().toLowerCase();
  return rows.filter(r=>(!term||r.path.toLowerCase().includes(term))&&(hand.filter==='all'||(hand.filter==='warn'?r.warn:hand.filter==='disk'?!r.host:hand.filter==='pc'?r.host:r.sel)));
 }
 function draw(keep=false){
  const scroll=keep?box.scrollTop:0,rows=handItems();
  filtered=visibleRows(rows);
  if(!keep)limit=100;
  box.innerHTML=filtered.slice(0,limit).map((r,i)=>'<label class="hrow hfile'+(r.sel?' marked':'')+'"><input type="checkbox" aria-label="选择 '+esc(r.path)+'" data-hrow="'+i+'" '+(r.sel?'checked':'')+'><span class="row hname">'+pic(r)+'<span class="fill" title="'+esc(r.path)+'"><b class="cut">'+esc(r.name)+'</b><small class="cut">'+esc('/'+parentOf(r.path))+'</small></span></span><span><span class="hsrc '+(r.host?'pc':'')+'">'+(r.host?'电脑':'虚拟盘')+'</span></span><span class="mono" title="'+r.n+' B">'+units(r.n)+'</span><span class="hwarn">'+esc(r.warn)+'</span></label>').join('')||
   '<div class="hzero">'+I('files',35)+'<h3>'+(rows.length?'没有符合条件的文件':'添加要提交的文件')+'</h3><p>'+(rows.length?'可更换筛选项，或清除搜索条件。':'拖入电脑上的文件或文件夹，或先在工作台创建文件。')+'</p></div>';
  box.scrollTop=scroll;
  $('#hmore').hidden=filtered.length<=limit;$('#hforget').hidden=!hand.local.size;

  update(rows);
 }
 function update(rows){
  const chosen=rows.filter(r=>r.sel),n=chosen.length,vol=chosen.filter(r=>!r.host).length;
  const outside=n-filtered.filter(r=>r.sel).length;
  $('#hcount').textContent='显示 '+Math.min(filtered.length,limit)+' / '+filtered.length+' 项'+(outside?'，另选 '+outside+' 项未显示':'');
  const flagged=chosen.filter(r=>r.warn).length,total=chosen.reduce((s,r)=>s+r.n,0);
  const detail=[['all','全部',rows.length],['disk','虚拟盘',files.length],['pc','电脑',hand.local.size],['warn','有提示',rows.filter(r=>r.warn).length],['checked','已选',n]];
  $('#hfilters').innerHTML=detail.map(([v,label,k])=>'<button type="button" data-scope="'+v+'" aria-pressed="'+(hand.filter===v)+'">'+label+' '+k+'</button>').join('');
  $('#hall').disabled=!filtered.length;
  $('#hall').checked=!!filtered.length&&filtered.every(r=>r.sel);
  $('#hall').indeterminate=!$('#hall').checked&&filtered.some(r=>r.sel);
  $('#hclean').disabled=!flagged;
  $('#hclear').disabled=!n;
  $('#htotal').innerHTML='<strong>'+n+'</strong> 个文件<span class="fill"></span><span title="'+total+' B">'+units(total)+' / 64 MiB</span>';
  $('#hlevel').style.width=Math.min(total/67108864*100,100)+'%';
  $('#hsummary').textContent=n>512?'超过 512 个文件，请减少勾选。':total>67108864?'合计超过 64 MiB，请分批打包。':!n?'勾选文件即可打包，最多 512 项。':'虚拟盘 '+vol+' 项　电脑 '+(n-vol)+' 项'+(flagged?'　有提示 '+flagged+' 项':'');
  $('#hpack').disabled=!n||n>512||total>67108864;
  $('#hwhich').textContent=vol!==n?'请只勾选虚拟盘文件。电脑原件不会改动。':n>512?'一次至多整理 512 个文件。':n?'已选 '+vol+' 项 · '+projectLabel():'勾选虚拟盘内的文件，可跨目录选择。';
  for(const b of document.querySelectorAll('[data-hkind]'))b.disabled=!n||vol!==n||n>512;
 }
 function selectedRows(){return handItems().filter(r=>r.sel)}
 function addHost(list){
  if(!box.isConnected||!list.length)return;
  try{
   const fresh=new Map();let skipped=0;
   for(const r of list){
    const p=r.path;
    if(!p||p.split('/').some(s=>s==='.'||s==='..'||!s)||bytes(p)>4096||/[\\\x00-\x1f]/.test(p))throw Error('请缩短路径并检查文件名。');
    if(fresh.has(p)||hand.local.has(p)){skipped++;continue}
    if(hand.local.size+fresh.size>=2048)throw Error('最多列出 2 048 个电脑文件，请选择较小的子目录。');
    const warn=handWarn(p,r.f.size);
    fresh.set(p,{path:p,host:true,name:stemOf(p),n:r.f.size,f:r.f,mark:!warn});
   }
   for(const [k,r] of fresh)hand.local.set(k,r);
   hand.q=q.value='';hand.filter='all';draw();
   notify('已添加 '+fresh.size+' 个电脑文件'+(skipped?'，跳过 '+skipped+' 个同路径文件，保留先前版本':'，提示项默认未勾选'),!!skipped);
  }catch(e){alertIO(e)}
 }
 for(const [b,input] of [['hfiles','hfile'],['htree','hdir']]){
  $('#'+b).onclick=()=>$('#'+input).click();
  $('#'+input).onchange=e=>{addHost(Array.from(e.target.files,f=>({f,path:f.webkitRelativePath||f.name})));e.target.value=''};
 }
 const area=$('.hlist');
 area.ondragover=e=>{if(!modal.open)e.preventDefault()};
 area.ondrop=async e=>{
  e.preventDefault();if(modal.open)return;
  try{
   const roots=Array.from(e.dataTransfer.items||[],x=>x.webkitGetAsEntry?.());
   if(roots.some(x=>x?.isDirectory)){
    if(roots.some(x=>!x))throw Error('请分开选择文件和文件夹。');
    const got=(await walkDrop(roots,true)).filter(x=>!x.dir);
    if(!got.length)throw Error('该目录没有普通文件。');
    addHost(got);
   }else addHost(Array.from(e.dataTransfer.files,f=>({path:f.name,f})));
  }catch(err){if(area.isConnected)alertIO(err)}
 };
 q.oninput=()=>{hand.q=q.value;draw()};sort.value=hand.sort;sort.onchange=()=>{hand.sort=sort.value;draw()};
 $('#hfilters').onclick=e=>{const v=e.target.closest('button')?.dataset.scope;if(v){hand.filter=v;draw()}};
 $('#hmore').onclick=()=>{limit+=100;draw(true)};
 $('#hclear').onclick=()=>{for(const r of selectedRows())setHand(r,false);draw(true)};
 $('#hclean').onclick=()=>{for(const r of selectedRows())if(r.warn)setHand(r,false);draw(true)};
 $('#hforget').onclick=()=>{hand.local.clear();hand.filter='all';draw();notify('已移除本页的电脑文件清单，原件保持不变')};
 box.onchange=e=>{
  if(!e.target.matches('[data-hrow]'))return;
  const r=filtered[+e.target.dataset.hrow];setHand(r,e.target.checked);
  if(hand.filter==='checked')return draw(true);
  e.target.closest('label').classList.toggle('marked',r.sel);update(handItems());
 };
 $('#hall').onchange=e=>{for(const r of filtered)setHand(r,e.target.checked);draw(true)};
 for(const b of document.querySelectorAll('[data-hkind]'))b.onclick=()=>batchDialog(b.dataset.hkind,selectedRows());
 $('#hpack').onclick=()=>packDialog(selectedRows());
 $('#hverify').onclick=()=>$('#hzip').click();
 $('#hzip').onchange=e=>{const f=e.target.files[0];if(f)inspectPack(f);e.target.value=''};
 draw();
}



const batchLabels={move:['移动','move'],copy:['复制','copy'],rename:['重命名','ren'],delete:['删除','del']};
function batchDialog(kind,rows,prior){
 const remove=kind==='delete',rename=kind==='rename',target=!remove&&!rename;
 const title=batchLabels[kind][0],destinations=[{id:0},...folders].map(f=>[f.id,path(f.id)]).sort((a,b)=>a[1].localeCompare(b[1],'zh-CN'));
 const dest=prior?.dest??st.cwd;
 const choose=target?'<div class="row wrap hdest"><b>目标目录</b><select class="fill" id="hdest">'+destinations.map(([id,p])=>'<option value="'+id+'" '+(dest===id?'selected':'')+'>'+esc(p)+'</option>').join('')+'</select></div>':'';
 const tools=remove?'':'<div class="row wrap hformat"><input class="fill" id="hpattern" aria-label="名称模板" value="{原名}" placeholder="名称模板"><button type="button" id="happly" class="btn">应用模板</button><button type="button" id="huniq">避开重名</button></div><small>用 {序号} 从 01 编号，{原名} 表示不含扩展名的文件名。扩展名自动保留。例如　实验-{序号}-{原名}</small>';
 dialog('批量'+title+' · '+rows.length+' 个文件',choose+tools+
  '<div id="hchanges">'+rows.map((r,i)=>'<div class="hchange"><div><small>原路径</small><div class="hfrom">'+esc('/'+r.path)+'</div></div>'+(remove?'<span class="mono">'+units(r.n)+'</span>':'<input data-out="'+i+'" aria-label="目标名称 '+(i+1)+'" value="'+esc(prior?.names[i]??r.name)+'" required>')+'</div>').join('')+'</div>'+
  '<small>'+(remove?'仅删除所选虚拟文件，保留所在目录。下一步会列出回收块数。':kind==='copy'?'按有效字节复制，不继承未使用的预留块。若有重名，可按序号区分。':'保留原有块链、目录项编号和创建时间。支持直接交换同目录下两个文件的名称。')+'</small>',
  '预览变更',async()=>{
   const mark=$('#hchanges'),b=$('#submit'),rev=st.rev;b.disabled=true;
   const params={kind,plan:rows.map((r,i)=>String(r.id)+(remove?'':'\t'+inputs[i].value)).join('\n')};
   if(target)params.dest=+$('#hdest').value;
   const memo={dest:params.dest,names:inputs.map(el=>el.value)};
   try{
    const result=await readOnly({op:'organizePreview',...params});
    if(!mark.isConnected||!modal.open||rev!==st.rev)return;
    if(!result.changed)throw Error('名称和目录均未变化。请调整目标目录或名称。');
    const info=remove?'将以下文件移入回收站。'+memory8():kind==='copy'?'副本使用独立的数据块。':'只更新目录信息，原有文件内容和 FAT 链保持不变。';
    dialog('核对批量'+title,'<div class="spread wrap hcheck"><b>'+result.changed+' 项有变化</b><b>空闲块　'+result.freeBefore+' → '+result.freeAfter+'</b><button type="button" id="hadjust">'+I('undo',16)+'返回调整</button></div>'+
     '<div class="hconfirm">'+result.files.map(f=>'<div><span>'+esc(f.oldPath)+'</span>'+I('right',16)+'<b class="'+(remove?'warn':'')+'">'+(remove?'删除':!f.changed?'保持原样':esc(f.newPath))+'</b></div>').join('')+'</div><div class="note '+(remove?'amber':'')+'">'+info+' 任一项失败则整批不提交。成功后只需撤销一次。</div>'+(remove?'<label class="row direct8"><input id="skip8" type="checkbox">直接删除，跳过回收站</label>':''),
     '确认'+title+' '+result.changed+' 项',async()=>{
      if(st.rev!==rev){alertIO(Error('盘面发生变化，请关闭后重新选择。'));return}
      if(remove)return trashCommit(rows,$('#skip8').checked);
      await act('organize','',{fields:params,message:'已'+title+' '+result.changed+' 个文件，可一次撤销'});
     },true,remove);
    $('#hadjust').onclick=()=>batchDialog(kind,rows,memo);
   }catch(e){if(mark.isConnected)alertIO(e)}finally{b.disabled=false}
  },true);
 const inputs=Array.from(form.querySelectorAll('[data-out]'));
 if(remove){form.querySelector('button').focus();return}
 function unique(reset){
  const targetId=target?+$('#hdest').value:null,used=new Map(),chosen=new Set(rows.map(r=>r.id));
  const names=id=>{if(!used.has(id))used.set(id,new Set(st.entries.filter(x=>x.parent===id&&(kind==='copy'||!chosen.has(x.id))).map(x=>x.name)));return used.get(id)};
  rows.forEach((r,i)=>{const set=names(targetId??r.f.parent),el=inputs[i];el.value=suggested(reset?r.name:el.value,set);set.add(el.value)});
 }
 if(target){
  $('#hdest').onchange=()=>unique(true);
  if(!prior)unique(true);
 }
 $('#huniq').onclick=()=>unique(false);
 $('#happly').onclick=()=>{
  const pattern=$('#hpattern').value;
  rows.forEach((r,i)=>{
   const point=r.name.lastIndexOf('.'),base=point>0?r.name.slice(0,point):r.name,ext=r.name.slice(base.length);
   inputs[i].value=pattern.replace(/\{序号\}|\{原名\}/g,x=>x==='{原名}'?base:String(i+1).padStart(2,'0'))+ext;
  });
 };
}
const parcelStamp=d=>[d.getFullYear(),... [d.getMonth()+1,d.getDate()].map(x=>String(x).padStart(2,'0'))].join('-')+' '+[d.getHours(),d.getMinutes(),d.getSeconds()].map(x=>String(x).padStart(2,'0')).join(':');
function parcelSummary(result,again=false){
 const m=result.manifest,items=m.files;
 const body='<div class="row hpass">'+I('check',29)+'<div><h3>'+(again?'交付包核对通过':'已生成并核对，正在下载')+'</h3><small>'+esc(m.title)+' · '+items.length+' 个文件 · '+units(m.bytes)+'</small></div></div>'+
  '<div class="hreport">'+items.map(f=>'<div><span>'+esc(f.packed)+'</span><span class="mono">'+units(f.bytes)+'</span><code>'+esc(f.crc32)+'</code></div>').join('')+'</div>'+
  '<div class="note">解压 ZIP 后打开 index.html，即可查找文件。已核对索引、附件路径、长度和 CRC32。校验用于发现遗漏和意外损坏，无法证明来源或排除恶意修改。</div>';
 dialog(again?'复核结果':'交付包已就绪',body+'<div class="row hfinish">'+btn('close','完成','','primary')+'</div>',null,null,true);
}
async function inspectPack(f){
 dialog('核对交付包','<p id="hread">正在读取 '+esc(f.name)+'…</p>');
 const mark=$('#hread');
 try{
  if(f.size>72*1048576)throw Error('所选 ZIP 超过 72 MiB 限制。');
  const r=await checkParcel(new Uint8Array(await f.arrayBuffer()));
  if(!mark.isConnected||!modal.open)return;
  if(!r.ok)throw Error(r.issues.slice(0,10).join('\n'));
  parcelSummary(r,true);
 }catch(err){
  if(!mark.isConnected||!modal.open)return;
  dialog('未通过核对','<pre class="hbad">'+esc(err.message)+'</pre><p>请选择“整理打包”生成的 ZIP。普通 ZIP 可在文件工作台导入。本次核对没有写入虚拟盘。</p><div class="row hfinish">'+btn('close','知道了','','btn')+'</div>');
 }
}
function packDialog(chosen){
 try{
  const rows=chosen.map(r=>({path:(r.host?'电脑文件/':'虚拟盘/')+r.path,created:r.host?parcelStamp(new Date(r.f.lastModified)):r.f.created}));
  const names=parcelPaths(rows),flagged=chosen.filter(r=>r.warn).length,adapted=rows.filter((r,i)=>names[i]!=='files/'+r.path).length;
  const title=st.project||'项目交付资料';
  dialog('预览交付包','<label>资料名称<input required maxlength="80" id="htitle" value="'+esc(title)+'"></label>'+
   '<div class="spread wrap hcheck"><b>'+rows.length+' 个文件　'+units(chosen.reduce((n,r)=>n+r.n,0))+'</b><small>包内附 index.html 和 manifest.json</small></div>'+
   '<div class="hreport">'+rows.map((r,i)=>'<div><span>'+esc(names[i])+(names[i]!=='files/'+r.path?'<small>原路径　'+esc(r.path)+'</small>':'')+'</span><span class="mono">'+units(chosen[i].n)+'</span><span class="hwarn">'+esc(chosen[i].warn)+'</span></div>').join('')+'</div>'+
   '<div class="note '+(flagged?'amber':'')+'">'+(flagged?'有 '+flagged+' 个提示项，请确认确实需要它们。':'')+(adapted?'为兼容解压，已调整 '+adapted+' 个包内路径。':'')+'仅包含所选文件的当前内容及相对路径，不含空目录、预留块或未提交编辑。请检查是否含私密资料。</div>'+
   '<small id="hprogress" role="status"></small>','核对并下载 ZIP',async()=>{
    const mark=$('#hprogress'),go=$('#submit'),field=$('#htitle'),name=field.value.trim();
    if(go.disabled)return;
    if(!name)return alertIO(Error('请输入资料名称。'));
    go.disabled=field.disabled=true;
    const live=()=>mark.isConnected&&modal.open;
    try{
     $('.msg').textContent='';mark.textContent='正在核对来源…';
     if(chosen.some(r=>!r.host)){
      const t=await readOnly({op:'deliveryVersion'});
      if(t.rev!==st.rev)throw Error('卷已改变，请刷新并重新选择文件。');
     }
     const payload=[];
     for(let i=0;i<chosen.length;i++){
      if(!live())return;
      const r=chosen[i];
      mark.textContent='正在读取 '+(i+1)+' / '+chosen.length;
      const a=r.host?new Uint8Array(await r.f.arrayBuffer()):rawBytes(r.f);
      if(a.length!==r.n)throw Error('文件已变化，请重新选择。');
      payload.push({...rows[i],a});
     }
     if(!live())return;
     mark.textContent='正在打包并核对索引和附件…';await new Promise(resolve=>setTimeout(resolve,30));
     const pack=await makeParcel(payload,name,parcelStamp(new Date()));
     if(!live())return;
     const test=await checkParcel(pack.data);
     if(!test.ok)throw Error(test.issues.slice(0,3).join('　'));
     if(!live())return;
     const safe=name.replace(/[\\/:*?"<>|\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,'_').replace(/[. ]+$/,'');
     download(pack.data,'交付-'+Array.from(safe).slice(0,48).join('')+'.zip');
     parcelSummary(test);
    }catch(err){if(live()){mark.textContent='';alertIO(err.name==='NotReadableError'||err.name==='NotFoundError'?Error('文件可能已移动或修改，请移除电脑清单并重新选择。'):err)}}
    finally{go.disabled=field.disabled=false}
   },true);
 }catch(e){alertIO(e)}
}



// 工作台导航。后退与前进保存目录路径，卷切换后不复用旧位置。
Object.assign(icons,{
 left:'M15 5l-7 7 7 7',arrow:'M4 12h16m-7-7 7 7-7 7',
 menu:'M3 6h18M3 12h18M3 18h18',layout:'M3 4h18v16H3zM14 4v16',
 tiles:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 list:'M4 5h.2M4 12h.2M4 19h.2M9 5h12M9 12h12M9 19h12',
 order:'M4 7h10M4 12h7M4 17h5M17 5v15m-4-4 4 4 4-4',
 eye:'M2 12Q12 -3 22 12Q12 27 2 12Z M15 12a3 3 0 1 0-6 0 3 3 0 1 0 6 0',
 layer:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 recycle:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
 rollback:'M4 11a8 8 0 1 1 1 6M4 4v7h7M12 8v5l3 1',
 page:'M5 2h9l5 5v15H5zM14 3v5h5M8 12h8m-8 4h6',
 box:'M3 6l9-4 9 4v12l-9 4-9-4zM3 6l9 4 9-4M12 10v12M8 4l9 4',
 scan:'M3 8V4h5m8 0h5v4m0 8v4h-5m-8 0H3v-4M2 12h20',
 home:'M3 11l9-8 9 8v10h-7v-7h-4v7H3z'
});
const key=(txt,c)=>'<span><i class="key" style="--c:'+c+'"></i>'+txt+'</span>';
icons.twin='M4 8h16l-5-5M20 16H4l5 5';
const pageSet=[['files','文件工作台','files'],['pair','目录比对','twin'],['handoff','整理打包','organize'],['projects','项目盘','layer'],['bin','回收站','recycle'],['analysis','磁盘分析','analyze'],['lab','分配实验','lab'],['storage','卷管理','drive']];
const ui8={layout:'list',sort:'',direction:1,back:[],next:[],checked:new Set(),anchor:null,fold:new Set(),offset:0,detail:true};
const cap8=n=>n>=1048576?+(n/1048576).toFixed(2)+' MiB':n>=1024?+(n/1024).toFixed(1)+' KiB':n+' B';
function afterState(old,switched,opt){
 if(switched||old.rev!==st.rev||old.cwd!==st.cwd){
  ui8.checked.clear();ui8.anchor=null;ui8.offset=0;
 }
 if(switched){binQuery='';ui8.back=[];ui8.next=[];ui8.fold.clear()}
 else if(old.path!==st.path&&!opt.journey){ui8.back.push(old.path);if(ui8.back.length>50)ui8.back.shift();ui8.next=[]}
 if(old?.path!==st.path||switched||opt.focus!=null)for(let d=st.cwd;d;d=idx.get(d).parent)ui8.fold.delete(d);
}
async function journey(k){
 const a=ui8[k],b=ui8[k==='back'?'next':'back'];
 while(a.length){
  const p=a.pop();
  if(p===st.path||p!=='/'&&!folders.some(f=>path(f.id)===p))continue;
  const before=st.path;
  if(await run('CD '+quote(p),{silent:true,journey:true})){b.push(before);render()}else a.push(p);
  return
 }
 render();notify('原目录已移动或不存在。',true)
}
const sign8='<svg width="38" height="38" viewBox="0 0 40 40" fill="none" aria-hidden="true"><path fill="#243bba" d="M2 23l18 9 18-9v7l-18 9L2 30z"/><path fill="#788bff" d="M2 14l18 9 18-9v7l-18 9L2 21z"/><path fill="#405ded" d="M2 10l18-9 18 9-18 9z"/><path fill="#99dbff" d="M21.5 10.5l8-4 7 3.5-8 4z"/><path fill="#2043d4" d="M20 23l18-9v7l-18 9z"/></svg>';
function branch8(id=0){
 return folders.filter(f=>f.parent===id).map(f=>{
  const parent=folders.some(d=>d.parent===f.id),hide=ui8.fold.has(f.id);
  return '<div class="branch8"><div class="branchRow '+(st.cwd===f.id&&view==='files'?'now':'')+'">'+(parent?B('fold:'+f.id,hide?'right':'down',hide?'展开子目录':'收起子目录'):'<i></i>')+
   btn('cd:'+f.id,f.name,'files','dirlink')+'</div>'+(!hide&&parent?branch8(f.id):'')+'</div>'
 }).join('')
}
function link8([v,title,g]){
 const badge=v==='bin'&&st.trashError?' <small class="warn">异常</small>':v==='bin'&&st.trashCount?' <small>'+st.trashCount+'</small>':'';
 return '<button type="button" data-act="'+v+'" class="nav8 '+(view===v?'current':'')+'" title="'+title+'" aria-label="'+title+'" '+(view===v?'aria-current="page"':'')+'>'+I(g,19)+'<span>'+title+'</span>'+badge+'</button>';
}
function frame8(){
 const live=st.mode==='live',k=256-free.length,pc=(k/256*100).toFixed(1);
 const position=pageSet.find(x=>x[0]===view)||pageSet[0];
 const cap=units(bs()*256);
 const scroll=$('#directory8')?.scrollTop||0;
 $('#rail8').innerHTML='<div class="brand8">'+sign8+'<span>FAT <b>Lab</b></span>'+B('hideMenu','close','关闭菜单')+'</div>'+
  '<div class="railBody"><div class="cap8">工作区</div>'+pageSet.slice(0,5).map(link8).join('')+
  '<div class="cap8">磁盘工具</div>'+pageSet.slice(5).map(link8).join('')+
  '<div class="cap8 treeTitle">目录树'+B('treeMake','mkdir','在当前目录新建子目录')+'</div>'+
  '<div id="directory8"><div class="branchRow '+(!st.cwd&&view==='files'?'now':'')+'">'+btn('cd:0','根目录','home','dirlink')+'</div>'+branch8()+'</div></div>'+
  '<div class="foot8">'+btn('folderIn','合并文件夹','treeIn','folderMerge')+
  '<button class="disk8" data-act="storage" title="查看容量与备份"><span class="spread"><b>'+I('drive',16)+' 磁盘空间</b><b>'+pc+'%</b></span>'+
  '<span class="meter8"><i style="width:'+pc+'%"></i></span><span class="spread"><small>已用 '+cap8(k*bs())+'</small><small>'+cap+'</small></span></button></div>';
 $('#directory8').scrollTop=scroll;
 $('#top8').innerHTML=B('menu','menu','打开导航')+'<h1>'+position[1]+'</h1><span class="topSep"></span><span class="projectName8 cut">'+I('drive',16)+esc(live?projectLabel():'实验卷 · '+units(bs()*256))+'</span>'+
 '<div class="fill"></div><button id="global8" data-act="searchAll" aria-label="全盘搜索">'+I('search',17)+'<span>搜索全盘文件与正文</span><kbd>Ctrl K</kbd></button>';
 $('#head').innerHTML=btn('mode',live?'本地磁盘':'实验沙盒','down','mode '+(live?'live':''))+'<div class="divider"></div>'+B('help','help','操作说明')+B('quit','power','退出实验室');
 $('#bottom8').innerHTML=!mobile8.matches?'':[0,1,4,6].map(i=>link8(pageSet[i])).join('')+btn('menu','更多','menu');
}
function nav8(show){
 document.body.classList.toggle('navOpen',show);
 $('#veil8').hidden=!show;
 $('.content8').inert=show;
 $('#bottom8').inert=show;
 if(show)$('#rail8 [data-act=hideMenu]')?.focus();
}
function togglePane(on){
 if(window.matchMedia('(max-width:850px)').matches){
  document.body.classList.toggle('detailOpen',on);$('#detailVeil').hidden=!on;
  if(on)$('#inspect .close8')?.focus();
 }else{
  ui8.detail=on;
  $('.desk8')?.classList.toggle('noscope',!on);
  $('#togDetail')?.setAttribute('aria-pressed',String(on));
 }
}
function fileActions(f,count){
 const n=ui8.checked.size;
 if(n){
  const hidden=n-visible().filter(file=>ui8.checked.has(file.id)).length;
  return '<b class="nMarked" title="包含筛选隐藏的 '+hidden+' 项">已选 '+n+' 项'+(hidden?' · 隐藏 '+hidden:'')+'</b><span class="fill"></span>'+btn('batch8','整理打包','organize')+btn('trash8','移入回收站','recycle','warn')+B('unmark','close','取消多选');
 }
 return '<span class="amount8">'+count+' 项</span>'+(f?
 btn('open',f.dir?'进入':f.binary?'预览':'读写',f.dir?'files':f.binary?'eye':'edit')+
 btn('move','移动','move')+btn('ren','重命名','ren')+
 (f.dir?btn('zipFolder','导出 ZIP','download'):btn('copy','复制','copy')+btn('download','导出','download'))+btn('del',f.dir?'删除':'回收','recycle','warn',false,f.dir?'删除空目录':'移入回收站'):'');
}
function browser(){
 let crumbs=[],id=st.cwd;while(id){let d=idx.get(id);crumbs.unshift(I('right',14)+btn('cd:'+id,d.name));id=d.parent}
 return '<section class="card browser browser8 column"><div id="draftSlot">'+draftBanner()+'</div>'+
 '<div class="spread files8"><div class="row trail8">'+B('back','left','后退 Alt + ←',!ui8.back.length)+B('next','right','前进 Alt + →',!ui8.next.length)+B('up','up','上一级',!st.cwd)+
 '<div class="crumb fill">'+btn('cd:0','根目录')+crumbs.join('')+'</div></div>'+
 '<div class="row new8">'+btn('import','导入','upload','btn')+btn('mkdir','新建目录','mkdir','btn')+btn('mk','新建文件','plus','primary')+'</div></div>'+
 '<div class="row find8"><label>'+I('search',16)+'<input type="search" id="find" placeholder="筛选文件名  * ?" aria-label="筛选当前目录" value="'+esc(query)+'"></label>'+
 '<div class="row reverse8">'+B('undo','undo','撤销 Ctrl + Z',!st.canUndo)+B('redo','redo','重做 Ctrl + Y',!st.canRedo)+'</div>'+
 '<div class="toggle8">'+btn('asList','','list',ui8.layout==='list'?'on':'',false,'列表视图')+btn('asTiles','','tiles',ui8.layout==='tiles'?'on':'',false,'网格视图')+'</div>'+
 '<button id="togDetail" data-act="detail" title="显示或隐藏文件详情" aria-label="文件详情" aria-pressed="'+ui8.detail+'">'+I('layout',17)+'</button></div>'+
 '<div class="head8"></div><section class="filelist fill"></section><div class="row rowactions"></div></section>'
}
const hd8=(s,label)=>'<button data-act="sort:'+s+'" class="'+(ui8.sort===s?'sorted':'')+'">'+label+(ui8.sort===s?(ui8.direction===1?' ↑':' ↓'):'')+'</button>';
function order8(entries){
 const key=ui8.sort;if(!key)return entries;
 const collate=new Intl.Collator('zh-CN',{numeric:true});
 const val=f=>key==='name'?f.name:key==='time'?f.created:f.dir?0:key==='size'?sizeOf(f):f.blocks.length;
 return entries.sort((a,b)=>Number(b.dir)-Number(a.dir)||ui8.direction*(typeof val(a)==='number'?val(a)-val(b):collate.compare(val(a),val(b)))||a.id-b.id);
}
function lister8(){
 const entries=order8(visible()),box=$('.filelist'),scroll=box.scrollTop,tiles=ui8.layout==='tiles';
 if(!entries.some(e=>e.id===selected))selected=entries.find(e=>!e.dir)?.id??entries[0]?.id??null;
 const usable=entries.filter(f=>!f.dir),n=usable.filter(f=>ui8.checked.has(f.id)).length;
 $('.head8').innerHTML='<input id="markAll8" type="checkbox" aria-label="全选当前目录中可见的普通文件" '+(!usable.length?'disabled':n===usable.length?'checked':'')+'>'+hd8('name','名称')+hd8('size','大小')+hd8('blocks','块数')+hd8('time','创建时间')+B('sort8','order','文件排序');
 $('#markAll8').indeterminate=n>0&&n<usable.length;
 box.classList.toggle('tiles8',tiles&&entries.length>0);
 box.innerHTML=entries.map(f=>'<div class="entry '+(f.id===selected?'selected ':'')+(ui8.checked.has(f.id)?'marked8':'')+'" data-id="'+f.id+'" data-act="select:'+f.id+'" tabindex="0" role="button" aria-label="'+esc(f.name)+'">'+(f.dir?'<i></i>':'<input type="checkbox" data-mark8="'+f.id+'" aria-label="勾选 '+esc(f.name)+'" '+(ui8.checked.has(f.id)?'checked':'')+'>')+
  '<span class="row name">'+pic(f)+'<span class="cut" title="'+esc(f.name)+'">'+esc(f.name)+'</span></span>'+
  '<span title="'+(f.dir?'文件夹':sizeOf(f)+' B')+'">'+(f.dir?(tiles?'文件夹':'—'):(sizeOf(f)<10000?sizeOf(f)+' B':cap8(sizeOf(f))))+'</span><span>'+(f.dir?'—':f.blocks.length)+'</span><span class="stamp" title="'+esc(f.created)+'">'+esc(f.created.slice(0,16))+'</span>'+B('more:'+f.id,'more','更多操作')+'</div>').join('')||empty8();
 box.scrollTop=scroll;
 if(!scroll&&!query&&$('.entry.selected')&&box.scrollHeight>box.clientHeight)box.scrollTop=Math.max(0,$('.entry.selected').getBoundingClientRect().bottom-box.getBoundingClientRect().bottom);
 $('.rowactions').innerHTML=fileActions(sel(),entries.length);
 inspector()
}
function empty8(){
 const q=!!query,first=!st.cwd&&!files.length&&!folders.length;
 return '<div class="start8"><svg viewBox="0 0 154 108" aria-hidden="true"><ellipse cx="78" cy="96" rx="62" ry="6" fill="#ecf0ff"/><path d="M25 80V26a7 7 0 0 1 7-7h32l10 10h48a7 7 0 0 1 7 7v45Z" fill="#485fde"/><path d="M42 53V20a5 5 0 0 1 5-5h39l15 16v33Z" fill="#d6e0ff" transform="rotate(-14 70 40)"/><path d="M60 74V16a6 6 0 0 1 6-6h34l16 15v52Z" fill="#fff" stroke="#aebffd" stroke-width="2" transform="rotate(9 87 35)"/><path d="M77 24l17 3m-19 5 25 4" stroke="#8299e6" stroke-width="3" stroke-linecap="round"/><path d="M24 48a6 6 0 0 1 6-6h98a6 6 0 0 1 6 8l-7 36a8 8 0 0 1-8 7H39a8 8 0 0 1-8-7Z" fill="#839aff"/><path d="M31 58h99l-5 26q-1 6-7 6H40q-6 0-7-7Z" fill="#6c85f7"/><path d="M70 68h17m-8-9v18" stroke="white" stroke-width="4" stroke-linecap="round"/></svg>'+
 '<h2>'+(q?'没有匹配的文件':'目录为空')+'</h2><p>'+(q?'请检查文件名，或使用全盘搜索。':'拖入文件或文件夹，也可以从一份空白笔记开始。')+'</p><div class="row">'+(q?btn('clear','清除筛选','','btn'):btn('import','导入文件','upload','primary')+btn('mk','新建文件','plus','btn'))+'</div>'+(first&&!q?'<div class="row">'+btn('restorePick','从备份恢复','archive')+btn('example','载入示例','lab')+'</div>':'')+'</div>';
}
function extra8(){
 const live=st.mode==='live';
 return '<div class="spread strip8"><div class="row">'+(live?btn('timeline','历史版本','clock','',false,'历史版本')+(st.protection?'<span class="guard8">已保护</span>':''):st.practice?btn('lesson','演练备份','archive')+btn('grade','核对','check'):btn('restorePick','读取备份','archive'))+
 btn('backup','下载备份','download')+'</div><div class="row">'+btn('folderIn','合并文件夹','treeIn')+'</div></div>'
}




function inspector(){
 const f=sel(),active=f&&!f.dir,bs8=active?f.blocks:[],scope=$('#inspect');
 if(!scope)return;
 const top='<div class="tabs8">'+[['map','位示图','grid'],['fat','FAT 表','list'],['read','内容预览','eye']].map(([a,n,k])=>btn(a,n,k,a===tab?'on':'')).join('')+btn('detailClose','','close','close8',false,'关闭详情')+'</div>';
 const summary='<div class="file8 row">'+(f?pic(f):I('drive',24))+'<div class="fill"><h3 class="cut" title="'+esc(f?path(f.id):st.path)+'">'+esc(f?.name||'磁盘布局')+'</h3><small id="hint">'+(active?sizeOf(f)+' B　'+bs8.length+' 块　'+groups(bs8).length+' 个连续段':f?'目录 · 双击进入':'选择文件查看物理布局')+'</small></div>'+(active?B('open',f.binary?'eye':'edit',f.binary?'预览附件':'编辑正文'):f?B('open','right','进入目录'):'')+'</div>';
 if(tab==='read'&&active){scope.innerHTML=top+summary+'<div class="readerSlot">'+readerPane(f)+'</div>';return}
 if(tab==='read'){
  const inside=st.entries.filter(g=>g.parent===(f?.id??st.cwd));
  scope.innerHTML=top+summary+'<div class="dirRead"><b>目录内容 · '+inside.length+' 项</b>'+inside.map(g=>'<button class="row" data-act="locate:'+g.id+'">'+pic(g)+'<span class="cut">'+esc(g.name)+'</span></button>').join('')+(!inside.length?'<p>该目录暂时为空</p>':'')+'</div>';return
 }
 const body=tab==='map'?'<div class="mapBody"><div class="spread mapCap"><b>物理块分布</b><small>256 × '+units(bs())+'</small></div><div class="blocks8">'+
  owner.map((e,i)=>{
   const title='块 '+i+'　'+(e?e.name+' → '+(e.blocks[e.blocks.indexOf(i)+1]??'EOF'):'空闲');
   return (i%16===0?'<span>'+i+'</span>':'')+'<button type="button" data-unit="'+i+'" tabindex="-1" aria-label="'+esc(title)+'" title="'+esc(title)+'" class="'+(e?(e===f?'mine':'other')+(e.blocks[0]===i?' start':''):'')+'" '+(e?'data-act="'+(e===f?'unit8:'+e.blocks.indexOf(i):'locate:'+e.id)+'"':'disabled')+'></button>'
  }).join('')+'</div><div class="legend8">'+key('当前 '+bs8.length,'#465fef')+key('其他 '+(256-free.length-bs8.length),'#aabbe2')+key('空闲 '+free.length,'#e6ebf6')+'</div></div>':
  '<div class="fat8"><div><b>块号</b><b>后继</b><b>所属文件</b></div>'+owner.map((e,i)=>'<button type="button" '+(e?'data-act="'+(e===f?'unit8:'+e.blocks.indexOf(i):'locate:'+e.id)+'"':'disabled')+' class="'+(e&&e===f?'picked':'')+'"><span>'+i+'</span><span>'+(e?e.blocks[e.blocks.indexOf(i)+1]??'EOF':'−2')+'</span><span class="cut">'+esc(e?.name||'空闲')+'</span></button>').join('')+'</div>';
 const pathInfo=active?'<div class="chain8"><div class="spread"><b>FAT 块链</b>'+btn('chain','逐块查看','link')+'</div>'+chain(bs8,true)+'</div>':'<div class="chain8"><small>有色块可定位到所属文件，圆点标出每条链的首块。</small></div>';
 scope.innerHTML=top+summary+body+pathInfo; if(active&&sizeOf(f)&&tab==='map')byteLocator8(f,scope);
 if(tab==='fat'&&bs8.length)scope.querySelector('.fat8').scrollTop=bs8[0]*30;
}



function byteLocator8(f,scope){
 const root=document.createElement('div');root.className='byte8';
 const end=sizeOf(f)-1;
 root.innerHTML='<label class="row">字节偏移<input type="number" min="0" max="'+end+'" step="1" placeholder="0–'+end+'" aria-label="文件字节偏移"></label><button type="button" title="查看该逻辑块"></button>';
 scope.append(root);
 const input=root.querySelector('input'),go=root.querySelector('button');
 function update(){
  const n=input.valueAsNumber,cell=root.parentNode.querySelector('.hit8');
  if(cell)cell.classList.remove('hit8');
  if(!Number.isInteger(n)||n<0||n>end){
   go.textContent=input.value?'范围 0–'+end:'输入偏移查找块';go.disabled=true;go.removeAttribute('data-act');return
  }
  const k=Math.floor(n/bs()),b=f.blocks[k];
  root.parentNode.querySelector('[data-unit="'+b+'"]').classList.add('hit8');
  go.textContent='块 '+b+' · 块内 '+n%bs()+' ›';go.disabled=false;go.dataset.act='unit8:'+k;
 }
 input.oninput=update;input.onkeydown=e=>{if(e.key==='Enter')go.click()};update()
}


// 回收站在卷外独立保存有效字节。恢复始终新建文件，清理需要确认时的站点版本。
let binQuery='',binSort='time';
const memory8=()=>st.mode==='live'?'回收记录随当前项目盘保存在本机，不计入虚拟盘容量。':'当前是内存沙盒，切换磁盘或退出会清空回收记录。';
function trashDialog(list){
 const rows=list.filter(f=>f&&!f.dir);
 if(!rows.length)return;
 const n=rows.reduce((t,f)=>t+f.blocks.length,0);
 dialog('移入回收站','<p>将移入 '+rows.length+' 个文件，释放 '+n+' 个数据块。</p><div class="delRows">'+rows.map(f=>'<div>'+esc(path(f.id))+'</div>').join('')+'</div><div class="note">'+memory8()+'恢复时会按有效字节重新分配块。</div>'+
 '<label class="row direct8"><input id="skip8" type="checkbox">直接删除，跳过回收站</label>','移入回收站',()=>trashCommit(rows,$('#skip8').checked));
 $('#skip8').onchange=()=>{$('#submit').classList.toggle('warn',$('#skip8').checked);$('#submit').textContent=$('#skip8').checked?'确认直接删除':'移入回收站'}
}
async function trashCommit(rows,skip=false){
 const ids=rows.map(f=>f.id).join('\n');
 if(skip)return act('organize','',{fields:{kind:'delete',plan:ids},message:'已直接删除 '+rows.length+' 个文件，可撤销'});
 return act('trash','',{fields:{ids},message:'已将 '+rows.length+' 个文件移入回收站，可撤销'});
}
async function binPage(){
 app.innerHTML='<section class="card bin8"><div class="spread wrap binHd"><div><h2>已回收的文件</h2><p>'+memory8()+'</p></div>'+btn('emptyBin','清空回收站','recycle','btn warn',true)+'</div><div id="binBody" role="status">正在读取…</div></section>';
 const box=$('#binBody');
 try{
  const data=await readOnly({op:'bin'});
  if(!box.isConnected)return;
  const all=data.items,clear=$('[data-act=emptyBin]');
  clear.disabled=!all.length;
  clear.onclick=()=>purge8(data);
  if(!all.length){box.innerHTML='<div class="start8">'+I('recycle',44)+'<h2>回收站为空</h2><p>使用文件工作台的「回收」保留副本。命令 DEL 会直接删除。</p>'+btn('files','返回工作台','left','btn')+'</div>';return}
  box.innerHTML='<div class="binFilter row wrap"><label class="row fill">'+I('search',17)+'<input id="binQ" class="fill" type="search" value="'+esc(binQuery)+'" placeholder="按原路径或文件名筛选" aria-label="筛选已回收文件"></label><span id="binSize"></span><select id="binSort" aria-label="排序方式"><option value="time">最近回收</option><option value="path">原路径</option><option value="bytes">从大到小</option></select></div><div id="binRows"></div><div class="binHint">最多存放 1,024 项、4 MiB 有效内容。恢复会保留回收副本。导出可直接保存到电脑，无需占用虚拟盘。</div>';
  const root=$('#binRows'),q=$('#binQ');
  function draw(){
   binQuery=q.value;const term=q.value.trim().toLowerCase(),rows=all.filter(x=>x.path.toLowerCase().includes(term));
   if(binSort==='path')rows.sort((a,b)=>a.path.localeCompare(b.path,'zh-CN',{numeric:true}));
   if(binSort==='bytes')rows.sort((a,b)=>b.bytes-a.bytes);
   $('#binSize').textContent=rows.length+' / '+all.length+' 项　共 '+cap8(data.bytes);
   root.innerHTML=rows.map((r,i)=>'<div class="binRow" data-no="'+i+'"><div class="row">'+pic(r)+'<div class="fill"><b class="cut">'+esc(r.name)+'</b><small class="cut" title="'+esc(r.path)+'">'+esc(r.path)+'</small></div></div><span>'+cap8(r.bytes)+'</span><small>'+esc(r.time)+'</small><div class="row">'+btn('get8','恢复','rollback','btn')+btn('save8','导出','download')+B('purge8','recycle','永久清除这份回收记录')+'</div></div>').join('')||'<p style="padding:28px">没有匹配的记录。</p>';
   root.onclick=async e=>{
    const b=e.target.closest('button');if(!b)return;
    const r=rows[+b.closest('[data-no]').dataset.no];
    if(b.dataset.act==='get8')return restore8(r);
    if(b.dataset.act==='purge8')return purge8(data,r);
    try{const file=await readOnly({op:'binFile',id:r.id});if(root.isConnected)download(rawBytes({binary:true,hex:file.hex}),r.name)}
    catch(err){notify(err.message,true)}
   };
  }
  $('#binSort').value=binSort;$('#binSort').onchange=e=>{binSort=e.target.value;draw()};q.oninput=draw;draw();
 }catch(e){if(box.isConnected)box.innerHTML='<p class="note amber">'+esc(e.message)+'</p>'}
}
function restore8(r){
 const dirs=[{id:0},...folders],original=r.path.slice(0,r.path.lastIndexOf('/'))||'/',prior=dirs.find(d=>path(d.id)===original);
 const need=Math.ceil(r.bytes/bs());
 dialog('恢复文件','<div class="delRows">'+esc(r.path)+'</div><label>恢复到<select id="returnTo">'+dirs.map(d=>'<option value="'+d.id+'" '+((prior?.id??st.cwd)===d.id?'selected':'')+'>'+esc(path(d.id))+'</option>').join('')+'</select></label><label>文件名<input id="returnName" required></label><small id="conflict8"></small><div class="note">'+(prior?'':'原目录已不存在，默认选中当前目录。')+'需要 '+need+' 块，当前空闲 '+free.length+' 块。'+(need>free.length?'空间不足，可先导出到电脑或扩容。':'恢复后保留这份回收副本。')+'</div>','恢复到磁盘',async()=>{
  const dest=+$('#returnTo').value,name=$('#returnName').value;
  if(await act('binRestore','',{fields:{id:r.id,dest,name},message:'文件已恢复，回收副本仍保留'})){
   const f=files.find(f=>f.name===name&&f.parent===dest);
   if(f)await action('locate:'+f.id);
  }
 });
 const update=()=>{
  const name=suggested(r.name,new Set(st.entries.filter(f=>f.parent===+$('#returnTo').value).map(f=>f.name)));
  $('#returnName').value=name;$('#conflict8').textContent=name===r.name?'恢复会新建文件，已有文件不会被覆盖。':'同名文件已存在，已为副本建议新名称。'
 };
 $('#submit').disabled=need>free.length;$('#returnTo').onchange=update;update()
}
function purge8(data,r){
 dialog(r?'永久清除记录':'清空回收站','<p>'+(r?'清除“'+esc(r.path)+'”的这份回收副本？':'将清除当前盘全部 '+data.items.length+' 份回收记录，包括筛选隐藏的记录。')+'</p><div class="note amber">此操作无法撤销。磁盘中已恢复的文件不受影响。</div>','永久清除',()=>act('binPurge','',{fields:{id:r?.id||'*',token:data.token},message:'已清除回收记录'}),false,true);
}



// 内容预览只访问当前页面已持有的文件。文本与文件名总是转义，Markdown 不执行 HTML 或加载外部链接。
const readerPane=(()=>{
 const local=new WeakMap(), cache=new WeakMap();
 const icons={
  expand:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
  left:'m14 5-7 7 7 7',right:'m10 5 7 7-7 7',
  raw:'m8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18'
 };
 const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[k]+'"/></svg>';
 const button=(op,title,label,off=false)=>'<button type="button" data-r8="'+op+'" title="'+title+'" aria-label="'+title+'" '+(off?'disabled':'')+'>'+label+'</button>';
 const limit=64;
 // 按 RFC 4180 的引号规则读取字段。单元格中的换行与双引号不能作为新的记录起点。
 function csv(text){
  const rows=[];let field='',row=[],quoted=false,after=false,count=0;
  for(let i=0;i<=text.length;i++){
   if(field.length>8192||row.length>=64||rows.length>=20000||count>=80000)return null;
   const c=text[i];
   if(quoted){
    if(c===undefined)return null;
    if(c==='"'){
     if(text[i+1]==='"'){i++;field+='"'}
     else{quoted=false;after=true}
    }else field+=c;
   }else if(c===','||c==='\r'||c==='\n'||c===undefined){
    if(c===undefined&&i&&/[\r\n]/.test(text[i-1]))break;
    row.push(field);field='';after=false;count++;
    if(c!==','){
     rows.push(row);row=[];
     if(c==='\r'&&text[i+1]==='\n')i++;
    }
   }else if(after)return null;
   else if(c==='"'){if(field)return null;quoted=true}
   else field+=c;
  }
  return rows.length?rows:null;
 }
 // 只为已识别、大小受限的静态位图生成内嵌图像。可疑格式与无法解码的图片仍可查看字节。
 function raster(f){
  if(!/\.(png|jpe?g|bmp|webp)$/i.test(f.name)||f.hex.length>2097152)return null;
  const a=rawBytes(f),v=new DataView(a.buffer,a.byteOffset,a.length);
  const be=i=>v.getUint16(i),u=i=>v.getUint32(i),le=i=>v.getUint32(i,true);
  let type='',w=0,h=0;
  if(a.length<26)return null;
  if(u(0)===0x89504e47&&u(4)===0x0d0a1a0a&&u(8)===13&&u(12)===0x49484452){
   type='png';w=u(16);h=u(20);
   for(let i=8;i+8<=a.length;i+=12+u(i))if(u(i+4)===0x6163544c)return null;
  }else if(be(0)===0xffd8){
   type='jpeg';
   for(let i=2;i+9<a.length;){
    if(a[i++]!==255)return null;
    while(a[i]===255)i++;
    if(i+8>=a.length)break;
    const tag=a[i++],n=be(i);
    if(n<2||i+n>a.length||tag===218)return null;
    if(tag===192||tag===193||tag===194){h=be(i+3);w=be(i+5);break}
    i+=n;
   }
  }else if(be(0)===0x424d&&le(14)>=40){
   type='bmp';w=le(18);h=Math.abs(v.getInt32(22,true));
  }else if(a.length>=30&&u(0)===0x52494646&&u(8)===0x57454250){
   type='webp';
   if(u(12)===0x56503820){w=v.getUint16(26,true)&16383;h=v.getUint16(28,true)&16383}
   else if(u(12)===0x5650384c&&a[20]===47){const s=le(21);w=(s&16383)+1;h=((s>>>14)&16383)+1}
  }
  if(!(w&&h)||w*h>12000000||w>8192||h>8192)return null;
  let raw='';
  for(let j=0;j<a.length;j+=8192)raw+=String.fromCharCode(...a.subarray(j,j+8192));
  return {w,h,uri:'data:image/'+type+';base64,'+btoa(raw)};
 }
 function model(f){
  if(cache.has(f))return cache.get(f);
  const m={f};
  if(f.binary){
   m.hex=f.hex.toUpperCase();m.img=raster(f);m.kind=m.img?'img':'hex';
  }else{
   m.text=f.text;
   const t=m.text.replace(/^\uFEFF/,'');
   m.starts=[m.text.length-t.length];
   const newline=/\r\n?|\n/g;while(newline.exec(m.text))m.starts.push(newline.lastIndex);
   m.line=i=>m.text.slice(m.starts[i],m.starts[i+1]).replace(/[\r\n]+$/,'');
   if(t&&/\.csv$/i.test(f.name)){m.rows=csv(t);if(!m.rows)m.note='CSV 结构复杂或超出预览限制，按原文显示。'}
   const md=t&&/\.(md|markdown)$/i.test(f.name)&&t.length<=262144&&m.starts.length<=4000;
   m.kind=m.rows?'csv':md?'md':'text';
  }
  cache.set(f,m);return m;
 }
 function inline(s){
  // 限制行内标记长度，字段内容不作为标签名和属性使用。
  return s.split(/(\x60[^\x60\n]{1,160}\x60|\*\*[^*\n]{1,160}\*\*)/g).map((part,i)=>{
   if(!(i%2))return esc(part);
   return part[0]==='*'?'<strong>'+esc(part.slice(2,-2))+'</strong>':'<code>'+esc(part.slice(1,-1))+'</code>';
  }).join('');
 }
 function markdown(m){
  const parts=m.text.replace(/^\uFEFF/,'').split(/\r\n?|\n/),cells=s=>s.trim().replace(/^\||\|$/g,'').split('|');
  const sheet=r=>r.split('|').length<=33&&r.includes('|');
  const tr=(s,cell)=>'<tr>'+cells(s).map(x=>'<'+cell+'>'+inline(x.trim())+'</'+cell+'>').join('')+'</tr>';
  let html='',code=false;
  for(let i=0;i<parts.length;i++){
   const line=parts[i],t=line.trim();
   if(/^\x60{3}/.test(t)){html+=code?'</pre>':'<pre>';code=!code;continue}
   if(code){html+=esc(line)+'\n';continue}
   if(!t)continue;
   const h=t.match(/^(#{1,6})\s+(.+)/),li=t.match(/^([*+-]|\d+[.)])\s+(.+)/);
   if(h)html+='<div role="heading" aria-level="'+h[1].length+'" class="r8h r8h'+Math.min(3,h[1].length)+'">'+inline(h[2])+'</div>';
   else if(li)html+='<div class="r8li"><span>'+(li[1].length>1?esc(li[1]):'•')+'</span><div>'+inline(li[2])+'</div></div>';
   else if(t[0]==='>')html+='<blockquote>'+inline(t.slice(1).trim())+'</blockquote>';
   else if(sheet(t)&&sheet(parts[i+1]||'')&&cells(parts[i+1]).every(c=>/^\s*:?-{3,}:?\s*$/.test(c))){
    html+='<div class="r8table"><table><thead>'+tr(t,'th')+'</thead><tbody>';i++;
    while(i+1<parts.length&&sheet(parts[i+1]))html+=tr(parts[++i],'td');
    html+='</tbody></table></div>';
   }else html+='<p>'+inline(t)+'</p>';
  }
  return '<article class="r8md">'+html+(code?'</pre>':'')+'</article>';
 }
 const labels={md:'Markdown',csv:'CSV',text:'文本',img:'图片',hex:'十六进制'};
 function search(m,s){
  const k=s.raw?m.f.binary?'hex':'text':m.kind,q=s.q;
  s.bad=false;s.matches=[];s.page=s.at=0;
  if(!q)return;
  if(k==='csv'){
   m.rows.forEach((row,i)=>{if(i&&row.some(x=>x.includes(q)))s.matches.push(i)});
  }else{
   const term=k==='hex'?q.replace(/\s/g,'').toUpperCase():q;
   if(k==='hex'&&!/^(?:[\dA-F]{2})+$/.test(term)){s.bad=true;return}
   s.term=term;
   const source=k==='hex'?m.hex:m.text;
   for(let i=0;(i=source.indexOf(term,i))>=0;){
    if(k==='hex'&&i%2){i++;continue}
    s.matches.push(i);i+=term.length;
   }
  }
 }
 function highlight(text,at,n){
  if(at<0)return esc(text);
  return esc(text.slice(0,at))+'<mark>'+esc(text.slice(at,at+n))+'</mark>'+esc(text.slice(at+n));
 }
 function textLine(m,i,hit,q){
  const l=m.line(i),start=hit-m.starts[i],from=Math.max(0,start-160),near=(start>=0&&start<l.length);
  let off=near?from:0;
  if(/[\uDC00-\uDFFF]/.test(l[off]||''))off--;
  const sample=l.slice(off,off+8192);
  return '<div class="r8line"><span>'+(i+1)+'</span><div>'+(off>0?'…':'')+highlight(sample,near?start-off:-1,q.length)+(off+sample.length<l.length?'…':'')+'</div></div>';
 }
 function content(m,s){
  const query=!!s.q,k=s.raw?(m.f.binary?'hex':'text'):m.kind,q=s.q;
  const count=s.matches.length,rawBtn=['img','csv','md'].includes(m.kind);
  const hit=query?s.matches[s.at]:-1;
  let body='',stats='',offset=-1,n=0,pages=1,selected=-1;
  const hint=k==='hex'?'查找字节，如 FF 00':k==='csv'?'筛选数据行':'查找正文';
  if(query&&!count){
   body='<div class="r8empty">'+(s.bad?'请用两位十六进制数表示一个字节。':'没有匹配项')+'</div>';
  }else if(k==='img'){
   body='<div class="r8img"><img alt="位图预览" src="'+m.img.uri+'"></div>';
   stats=m.img.w+' × '+m.img.h;
  }else if(k==='md'&&!query){
   body=markdown(m);stats=m.starts.length+' 行';
  }else if(k==='csv'){
   n=query?count:m.rows.length-1;pages=Math.max(1,Math.ceil(n/limit));
   let table='<thead><tr>'+m.rows[0].map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>';
   for(let i=s.page*limit;i<Math.min(n,(s.page+1)*limit);i++){
    const row=m.rows[query?s.matches[i]:i+1];
    table+='<tr>'+row.map(t=>'<td>'+highlight(t,query?t.indexOf(q):-1,q.length)+'</td>').join('')+'</tr>';
   }
   body='<table><caption>首行用作字段名，筛选其余各行</caption>'+table+'</tbody></table>';
   stats=(query?n+' / '+(m.rows.length-1):n)+' 行 · '+m.rows[0].length+' 列';
  }else if(k==='hex'){
   const w=s.wide?16:8;n=m.hex.length/2;
   if(query){offset=hit/2;selected=Math.floor(offset/w)}
   const base=query?Math.max(0,selected-4):s.page*limit;
   pages=Math.ceil(n/(w*limit));
   for(let row=base;row<base+limit&&row*w<n;row++){
    const start=row*w;
    let h='',ascii='';
    for(let i=start;i<Math.min(start+w,n);i++){
     const pair=m.hex.slice(2*i,2*i+2),v=parseInt(pair,16);
     h+=(query&&2*i>=hit&&2*i<hit+s.term.length?'<mark>'+pair+'</mark>':pair)+' ';
     ascii+=v>=32&&v<127?esc(String.fromCharCode(v)):'·';
    }
    body+='<div class="r8byte"><span>'+start.toString(16).toUpperCase().padStart(5,'0')+'</span>'+h+(s.wide?'<em>'+ascii+'</em>':'')+'</div>';
   }
   stats=n+' B';
  }else{
   n=m.starts.length;pages=Math.ceil(n/limit);
   if(query){
    // 从字节长度换算物理位置，保留 BOM、CRLF 以及四字节码点对偏移量的贡献。
    offset=bytes(m.text.slice(0,hit));
    let a=0,b=n;while(a+1<b){const mid=(a+b)>>1;if(m.starts[mid]<=hit)a=mid;else b=mid}
    selected=a;
   }
   const base=query?Math.max(0,selected-3):s.page*limit;
   if(m.note)body+='<div class="r8note">'+m.note+'</div>';
   for(let i=base;i<Math.min(n,base+limit);i++)body+=textLine(m,i,query&&i===selected?hit:-1,q);
   stats=n+' 行';
  }
  const nav=query&&k!=='csv';
  const step=nav?s.at:s.page,total=nav?count:pages;
  const controls=total>1?button('prev',nav?'上一个匹配':'上一页',icon('left'),!nav&&!step)+'<span>'+(step+1)+' / '+total+'</span>'+button('next',nav?'下一个匹配':'下一页',icon('right'),!nav&&step+1===total):'';
  let map='';
  if(offset!==-1){
   const block=Math.floor(offset/bs()),physical=m.f.blocks[block];
   if(physical!=null)map='<button type="button" class="r8jump" data-r8="block" data-r8block="'+block+'" title="查看首字节所在的 FAT 块">偏移 '+offset+'　物理块 '+physical+'　块内 '+offset%bs()+I('right',14)+'</button>';
  }
  const modes=rawBtn?button('raw',s.raw?'返回格式视图':'查看原始内容',s.raw?'预览':icon('raw')):'';
  const head=k==='img'?'<b>图片预览</b>':'<div class="r8find">'+I('search',15)+'<input type="search" aria-label="'+hint+'" maxlength="128" placeholder="'+hint+'" value="'+esc(q)+'"></div>';
  const type=k==='md'&&query?'原文':labels[k];
  return {head:head+modes+(s.wide?'':button('expand','放大阅读',icon('expand'))),foot:map+'<div class="r8status" role="status"><span>'+type+(query&&nav?' · '+count+' 处':stats?' · '+stats:'')+'</span>'+controls+'</div>',body:body||'<div class="r8empty">文件内容为空</div>'};
 }
 function make(f,s){
  if(!sizeOf(f))return '<div class="r8empty">暂无正文'+(f.blocks.length?'，已预留 '+f.blocks.length+' 块':'')+'</div>';
  const out=content(model(f),s);
  return '<div class="r8pane" data-r8id="'+f.id+'"><div class="r8tools">'+out.head+'</div><div class="r8scroll" tabindex="0">'+out.body+'</div><div class="r8foot">'+out.foot+'</div></div>';
 }
 function active(p){
  let s=local.get(p);
  if(!s){s={page:0,at:0,q:'',matches:[],wide:false};local.set(p,s)}
  return s;
 }
 function redraw(p,m,s,header=false){
  const out=content(m,s),sc=p.querySelector('.r8scroll');
  if(header)p.querySelector('.r8tools').innerHTML=out.head;
  sc.innerHTML=out.body;sc.scrollTop=sc.scrollLeft=0;
  p.querySelector('.r8foot').innerHTML=out.foot;
  const mark=sc.querySelector('mark');
  if(s.q&&mark){
   const r=mark.getBoundingClientRect(),box=sc.getBoundingClientRect();
   if(r.top>box.bottom-24)sc.scrollTop=r.top-box.top-box.height*.4;
   if(r.left>box.right-16)sc.scrollLeft=r.left-box.left-30;
  }
 }
 function handle(p,what){
  const f=idx.get(Number(p.dataset.r8id));if(!f||f.dir)return;
  const m=model(f),s=active(p);
  if(what==='expand'){
   const copy={...s,wide:true};
   if(m.f.binary)copy.page=Math.floor(s.page/2);
   dialog(f.name,make(f,copy),'',null,true);
   modal.classList.add('r8dialog');const wide=modal.querySelector('.r8pane');
   local.set(wide,copy);
   redraw(wide,m,copy);
   return;
  }
  if(what==='raw'){
   s.raw=!s.raw;s.q='';search(m,s);redraw(p,m,s,true);return;
  }
  if(what==='input'){
   s.q=p.querySelector('input').value;search(m,s);
  }else if(what==='next'||what==='prev'){
   const delta=what==='prev'?-1:1;
   if(s.q&&(!m.rows||s.raw)){
    const n=s.matches.length;if(!n)return;s.at=(s.at+n+delta)%n;
   }else s.page+=delta;
  }
  redraw(p,m,s);
 }
 document.addEventListener('click',e=>{
  const button=e.target.closest('[data-r8]');if(!button||button.disabled)return;
  const p=button.closest('.r8pane');if(!p)return;
  if(button.dataset.r8==='block'){
   const f=idx.get(+p.dataset.r8id);if(f)inspectBlock(f,+button.dataset.r8block);return;
  }
  handle(p,button.dataset.r8);
 });
 document.addEventListener('input',e=>{
  if(e.target.matches('.r8find input')&&!e.isComposing)handle(e.target.closest('.r8pane'),'input');
 });
 document.addEventListener('compositionend',e=>{
  if(e.target.matches('.r8find input'))handle(e.target.closest('.r8pane'),'input');
 });
 document.addEventListener('keydown',e=>{
  if(e.isComposing)return;
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='f'&&(!e.target.matches('input,textarea')||e.target.matches('.r8find input'))){
   const el=(modal.open?modal:document.getElementById('inspect'))?.querySelector('.r8find input');
   if(el&&el.getClientRects().length){e.preventDefault();el.focus();el.select()}
  }
  if(e.key==='Enter'&&e.target.matches('.r8find input')){
   e.preventDefault();
   const p=e.target.closest('.r8pane');p.querySelector('[data-r8="'+(e.shiftKey?'prev':'next')+'"]:not(:disabled)')?.click();
  }
 });
 document.addEventListener('error',e=>{
  if(e.target.matches?.('.r8img img')){
   e.target.replaceWith('图片无法解码，可切换查看原始字节。');
  }
 },true);
 return f=>make(f,{q:'',page:0,at:0,matches:[],wide:false});
})();


const mobile8=window.matchMedia('(max-width:850px)');
mobile8.addEventListener('change',()=>{if(st&&!st.recoveryError&&$('#rail8')){nav8(false);document.body.classList.remove('detailOpen');$('#detailVeil').hidden=true;frame8()}});
window.matchMedia('(max-width:1150px)').addEventListener('change',()=>{if($('#rail8'))nav8(false)});
function command8(a,arg,id,f){
 if(a==='menu')return nav8(true);
 if(a==='hideMenu')return nav8(false);
 if(a==='fold'){if(ui8.fold.has(id))ui8.fold.delete(id);else ui8.fold.add(id);frame8();return}
 if(a==='detailClose')return togglePane(false);
 if(a==='detail')return togglePane(mobile8.matches||!ui8.detail);
 if(a==='back'||a==='next')return journey(a);
 if(a==='asList'||a==='asTiles'){ui8.layout=a==='asList'?'list':'tiles';render();return}
 if(a==='sort8')return dialog('文件排序',[['name','文件名'],['size','文件大小'],['blocks','占用块数'],['time','创建时间'],['','原始顺序']].map(([v,n])=>item('sort:'+v,ui8.sort===v?'check':'order',n,ui8.sort===v&&v?'再次选择以反转顺序':'目录优先')).join(''));
 if(a==='sort'){if(modal.open)modal.close();ui8.direction=ui8.sort===arg?-ui8.direction:1;ui8.sort=arg;list();return}
 if(a==='unmark'){ui8.checked.clear();ui8.anchor=null;list();return}
 if(a==='trash8')return trashDialog([...ui8.checked].map(k=>idx.get(k)));
 if(a==='batch8'){
  hand.disk=new Set(ui8.checked);for(const r of hand.local.values())r.mark=false;
  hand.q='';hand.filter='checked';return action('handoff')
 }
}
function selectRange8(id,flag,range){
 const rows=order8(visible()).filter(f=>!f.dir).map(f=>f.id),x=rows.indexOf(ui8.anchor),y=rows.indexOf(id);
 if(y===-1)return;
 for(const k of (range&&x>=0?rows.slice(Math.min(x,y),Math.max(x,y)+1):[id]))flag?ui8.checked.add(k):ui8.checked.delete(k);
 if(!range||x<0)ui8.anchor=id;
 list()
}
function all8(mark){
 for(const f of visible())if(!f.dir)mark?ui8.checked.add(f.id):ui8.checked.delete(f.id);
 ui8.anchor=null;list()
}
function rowClick8(e){
 const box=e.target.closest('[data-mark8]'),row=e.target.closest('.entry');
 if(e.target.id==='markAll8'){all8(e.target.checked);return true}
 if(box){const k=+box.dataset.mark8;selectRange8(k,box.checked,e.shiftKey);if(!e.detail)$('[data-mark8="'+k+'"]')?.focus();return true}
 if(row&&!e.target.closest('button')&&(e.ctrlKey||e.metaKey||e.shiftKey)){
  const id=+row.dataset.id;selectRange8(id,!ui8.checked.has(id),e.shiftKey);return true
 }
 return false
}
app.addEventListener('contextmenu',e=>{const r=e.target.closest('.entry');if(r){e.preventDefault();action('more:'+r.dataset.id)}});
document.addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.isComposing||modal.open||!st||st.recoveryError||$('#d9Modal')?.open)return;
 const key=e.key.toLowerCase(),ctrl=e.ctrlKey||e.metaKey;
 if(key==='escape'){
  if(document.body.classList.contains('navOpen'))return nav8(false);
  if(document.body.classList.contains('detailOpen'))return togglePane(false);
 }
 if(!$('#rail8')||document.body.classList.contains('navOpen')||view!=='files'||e.target.matches('input,textarea,select,[contenteditable=true]'))return;
 let op;
 if(ctrl&&!e.altKey){
  if(key==='a'&&!window.getSelection()?.toString()){e.preventDefault();return all8(true)}
  if(key==='z')op=e.shiftKey?'redo':'undo';
  if(key==='y')op='redo';
 }else if(e.altKey){
  if(key==='arrowleft'&&ui8.back.length)op='back';
  if(key==='arrowright'&&ui8.next.length)op='next';
  if(key==='arrowup'&&st.cwd)op='up'
 }else{
  if(key==='escape'&&ui8.checked.size)op='unmark';
  if(key==='f2'&&sel())op='ren';
  if(key==='delete'&&(ui8.checked.size||sel()))op=ui8.checked.size?'trash8':'del';
  if(key===' '&&sel()&&!e.target.closest('button')){e.preventDefault();action('read');return togglePane(true)}
  if((key==='arrowdown'||key==='arrowup')&&e.target.matches('.entry')){
   e.preventDefault();const el=key==='arrowup'?e.target.previousElementSibling:e.target.nextElementSibling;
   if(el){el.focus();action(el.dataset.act)}return
  }
 }
 if(op){e.preventDefault();if((op!=='undo'||st.canUndo)&&(op!=='redo'||st.canRedo))action(op)}
});
