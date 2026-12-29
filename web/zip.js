// 目录和 ZIP 在浏览器内只读展开。清单始终使用相对路径，不向服务发送宿主机绝对路径。
const crcTable = Uint32Array.from({length:256}, (_, i) => {
  for (let b = 0; b < 8; b++) i = (i >>> 1) ^ ((i & 1) ? 0xedb88320 : 0);
  return i;
});
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const b of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ b) & 255];
  return (crc ^ 0xffffffff) >>> 0;
}

const sourceLimit=512,indexLimit=1000,sourceBytes=1048576;
const stemOf=p=>p.slice(p.lastIndexOf('/')+1);
const parentOf=p=>p.slice(0,p.lastIndexOf('/')+1);
function requireSource(ok,why='ZIP 的目录或长度校验失败，请重新选择。'){
 if(!ok)throw Error(why);
}
function safeRelative(p){
 requireSource(p&&bytes(p)<=4096&&p.split('/').every(n=>n&&n!=='.'&&n!=='..'&&bytes(n)<=255&&
  !/^[ ]|[ ]$|[\\:*?"<>|？＊\x00-\x1f\x7f]/.test(n)),'路径无效或过长，请先调整名称。'+p.slice(0,120));
}
function checkSource(rows,parcel=false){
 requireSource(rows.length,'没有可合并的条目。若只有空目录，请拖入文件夹或使用 ZIP。');
 requireSource(rows.length<=(parcel?2048:indexLimit),'来源超过 1 000 条目录记录，请分目录导入。');
 const paths=new Map(),parents=new Set();let total=0;
 for(const r of rows){
  safeRelative(r.path);
  requireSource(!paths.has(r.path),'来源存在重复路径。'+r.path);
  paths.set(r.path,r);
  total+=r.dir?0:r.n;
 }
 requireSource(total<=(parcel?70*1048576:sourceBytes),'来源超过 1 MiB，请缩小文件或选择子目录。');
 for(const r of rows){
  for(let i=0;(i=r.path.indexOf('/',i+1))>=0;){
   const p=r.path.slice(0,i);
   if(paths.has(p))parents.add(p);
   requireSource(!paths.has(p)||paths.get(p).dir,'来源中的文件与目录同名。'+p);
  }
 }
 requireSource(parcel||rows.length-parents.size<=sourceLimit,'单批最多 512 个文件和空目录，请分批合并。');
 return rows;
}
async function readZip(a,parcel=false){
 // 只接受单卷 ZIP32，目录名以斜杠结束。每项用中央目录核对本地文件头，不写入宿主文件系统。
 requireSource(a.length>=22&&a.length<=(parcel?72*1048576:4194304),parcel?'交付包无效或超过 72 MiB。':'请使用不超过 4 MiB 的有效 ZIP。');
 const view=new DataView(a.buffer,a.byteOffset,a.byteLength);
 const w=i=>view.getUint16(i,true),d=i=>view.getUint32(i,true);
 let tail=a.length-22;
 while(tail>=Math.max(0,a.length-65557)&&(d(tail)!==0x06054b50||tail+22+w(tail+20)!==a.length))tail--;
 requireSource(tail>=Math.max(0,a.length-65557),'找不到有效的 ZIP 目录。');
 const count=w(tail+10),start=d(tail+16);
 requireSource(!d(tail+4)&&w(tail+8)===count&&count<=(parcel?2048:indexLimit)&&start+d(tail+12)===tail,
  '仅支持单卷 ZIP32，最多 1 000 条目录记录。');
 const utf8=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}),members=[];
 let off=start,sum=0;
 for(let k=0;k<count;k++){
  requireSource(off+46<=tail&&d(off)===0x02014b50);
  const bits=w(off+8),method=w(off+10),crc=d(off+16),size=d(off+20),n=d(off+24),len=w(off+28),
   attrs=d(off+38),head=d(off+42),end=off+46+len+w(off+30)+w(off+32);
  requireSource(end<=tail&&w(off+34)===0&&len&&len<=4097&&head+30<=start&&d(head)===0x04034b50);
  requireSource(!(bits&~0x080e)&&(method===0||method===8),'仅支持未加密的 STORE 或 DEFLATE 文件。');
  const unixType=(attrs>>>28)&15;
  requireSource(!unixType||unixType===4||unixType===8,'ZIP 内含链接或特殊文件，已停止读取。');
  const pos=head+30+len+w(head+28);
  requireSource(pos+size<=start&&w(head+6)===bits&&w(head+8)===method&&w(head+26)===len);
  requireSource((bits&8)||(crc===d(head+14)&&d(head+18)===size&&n===d(head+22)));
  const name=a.subarray(off+46,off+46+len);
  requireSource(name.every((b,i)=>b===a[head+30+i]));
  let path;
  try{path=utf8.decode(name)}catch{throw Error('文件名不是有效的 UTF-8，请用 UTF-8 重新打包。')}
  const dir=path.endsWith('/');
  if(dir)path=path.slice(0,-1);
  requireSource((!dir||n===0)&&(method===8||size===n));
  sum+=n;requireSource(sum<=(parcel?70*1048576:sourceBytes),parcel?'交付包展开后超过限制。':'ZIP 展开后超过 1 MiB，请分目录导入。');
  members.push({path,dir,n,head,pos,size,crc,method});off=end;
 }
 requireSource(off===tail);
 checkSource(members,parcel);
 members.sort((a,b)=>a.head-b.head);
 const rows=[];let last=0;
 for(const m of members){
  const {path,dir,n,pos,size,method,crc}=m;
  requireSource(m.head>=last);last=pos+size;
  const chunk=a.subarray(pos,last);let content=chunk;
  if(method===8){
   try{
    const reader=new Blob([chunk]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    content=new Uint8Array(n);let written=0;
    for(;;){
     const {done,value}=await reader.read();if(done)break;
     if(value.length>n-written){await reader.cancel();throw Error()}
     content.set(value,written);written+=value.length;
    }
    requireSource(written===n);
   }catch{throw Error('DEFLATE 数据损坏或浏览器不支持，请先在电脑上解压。')}
  }
  requireSource(crc32(content)===crc,'文件 CRC 校验失败。'+path);
  rows.push(dir?{path,dir:true,n:0}:{path,dir:false,n,a:content});
 }
 return rows;
}
