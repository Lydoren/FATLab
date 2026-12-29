function exampleFolders9(){
 function side(name,files){
  return {name,sample:true,items:files.map(([path,body])=>{
   const data=body==null?Uint8Array.from({length:2097152},(_,i)=>i&255):body;
   return {path,file:new File([data],path.split('/').at(-1),{lastModified:1704067200000})}
  })}
 }
 const note = "实验条件：四个进程同时就绪。FCFS 按进程编号进入队列，SJF 按运行时间从短到长执行。同长度时保持原顺序。\r\n";
 const list = "提交时核对实验报告、指标表、调度源码和说明。\r\n" +
    "调度轨迹.bin 为比对测试用的固定字节序列，不作为调度测量数据。\r\n";
 const code = "// 全部进程在 t = 0 就绪。按给定次序求等待时间，忽略切换开销。\r\n" +
    "#include <algorithm>\r\n" +
    "#include <array>\r\n" +
    "#include <iomanip>\r\n" +
    "#include <iostream>\r\n" +
    "#include <numeric>\r\n" +
    "using namespace std;\r\n" +
    "\r\n" +
    "int main() {\r\n" +
    "    const array<int, 4> burst{8, 4, 2, 1};\r\n" +
    "    array<int, 4> order{};\r\n" +
    "    iota(order.begin(), order.end(), 0);\r\n" +
    "    auto show = [&](const char* policy) {\r\n" +
    "        int t = 0, sum = 0;\r\n" +
    "        cout << policy;\r\n" +
    "        for (int p : order) {\r\n" +
    "            cout << \"  P\" << p+1 << \" waits \" << t;\r\n" +
    "            sum += t;\r\n" +
    "            t += burst[p];\r\n" +
    "        }\r\n" +
    "        cout << \"  mean \" << fixed << setprecision(2)\r\n" +
    "             << double(sum) / order.size() << '\\n';\r\n" +
    "    };\r\n" +
    "    show(\"FCFS\");\r\n" +
    "    stable_sort(order.begin(), order.end(),\r\n" +
    "                [&](int a, int b) { return burst[a] < burst[b]; });\r\n" +
    "    show(\"SJF\");\r\n" +
    "}\r\n";
 return {
  left: side('初稿', [
   ["数据/指标.csv", "策略,执行顺序,平均等待时间\r\n" +
      "FCFS,P1 P2 P3 P4,8.50\r\n" +
      "SJF,P1 P2 P3 P4,8.50\r\n"],
   ["数据/调度轨迹.bin", null],
   ["文档/原始说明.txt", note],
   ["文档/实验报告.md", "# 非抢占式调度实验\r\n" +
      "\r\n" +
      "P1 至 P4 在时刻 0 同时就绪，运行时间依次为 8、4、2、1。忽略切换开销。\r\n" +
      "\r\n" +
      "## 调度结果\r\n" +
      "- 先来先服务（FCFS）：P1 → P2 → P3 → P4，等待时间为 0、8、12、14。\r\n" +
      "- 短作业优先（SJF）：P1 → P2 → P3 → P4，等待时间为 0、8、12、14。\r\n" +
      "\r\n" +
      "## 结果核对\r\n" +
      "两种策略的平均等待时间均为 8.50。\r\n" +
      "复核时需确认第二轮是否按运行时间重新排序。\r\n"],
   ["清单.txt", list],
   ["源码/队列.cpp", code],
   ["说明/调试笔记.txt", "检查 SJF 行是否误抄 FCFS 结果。核对时不要把周转时间当成等待时间。\r\n"],
  ]),
  right: side('修订稿', [
   ["数据/指标.csv", "策略,执行顺序,平均等待时间\r\n" +
      "FCFS,P1 P2 P3 P4,8.50\r\n" +
      "SJF,P4 P3 P2 P1,2.75\r\n"],
   ["数据/调度轨迹.bin", null],
   ["文档/实验报告.md", "# 非抢占式调度实验\r\n" +
      "\r\n" +
      "P1 至 P4 在时刻 0 同时就绪，运行时间依次为 8、4、2、1。忽略切换开销。\r\n" +
      "\r\n" +
      "## 调度结果\r\n" +
      "- 先来先服务（FCFS）：P1 → P2 → P3 → P4，等待时间为 0、8、12、14。\r\n" +
      "- 短作业优先（SJF）：P4 → P3 → P2 → P1，等待时间为 0、1、3、7。\r\n" +
      "\r\n" +
      "## 结果核对\r\n" +
      "FCFS 平均等待 8.50，SJF 平均等待 2.75，相差 5.75。\r\n" +
      "初稿把第一轮的等待序列抄到了第二轮。本次按各进程实际开始时间重算。\r\n"],
   ["文档/归档/说明.txt", note],
   ["清单.txt", list],
   ["源码/队列.cpp", code],
   ["演示/复现实验.txt", "在源码目录用 C++17 编译队列.cpp。分别读取两行 waits 后的数值。\r\n" +
      "FCFS 为 0、8、12、14，均值 8.50。SJF 为 0、1、3、7，均值 2.75。\r\n"],
  ]),
 };
}
// 比较两个目录的快照。仅按相对路径、文件长度与实际读取的字节判断，不写回原目录。
const Folder9 = (() => {
 'use strict';
 const enc = new TextEncoder(), chunk = 1024 * 1024, limit = 5000;
 const bytes = s => enc.encode(s).length;
 const device = /^(?:con|prn|aux|nul|clock\$|conin\$|conout\$|(?:com|lpt)[0-9¹²³]) *(?:\.|$)/i;
 const invalid = /[\\:*?"<>|\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069\ufeff\ud800-\udfff]/u;
 const fold = s => s.normalize('NFC').toUpperCase().normalize('NFC');
 function validatePath(path) {
  if(typeof path!=='string'||!path||invalid.test(path))
   throw Error('请使用不含控制符、盘符或特殊符号的相对路径。');
  const parts=path.split('/');
  if(parts.length>128||bytes(path)>4096)
   throw Error('目录过深或路径过长，请缩短路径。'+path.slice(0,110));
  for(const part of parts){
   if(!part||/[. ]$/.test(part)||device.test(part))
    throw Error('路径含空段、保留名称、点目录或不兼容的结尾。'+path);
   if(bytes(part)>255)throw Error('单个名称超过 255 个 UTF-8 字节。'+part.slice(0,100));
  }
  return path;
 }
 // 一个目录内，普通文件和子目录共用命名空间。逐段索引同时发现祖先为文件的情形。
 function directory(){return {children:new Map(),counters:new Map()}}
 function parentDir(root,parts,label){
  let d=root;
  for(const name of parts){
   const key=fold(name),prior=d.children.get(key);
   if(prior&&(!prior.dir||prior.name!==name)){
    const why=prior.dir?'目录拼写冲突':'文件和目录同名';
    throw Error(label+why+'，请调整名称或排除冲突项。'+prior.name+' / '+name);
   }
   if(!prior)d.children.set(key,{name,dir:directory()});
   d=d.children.get(key).dir;
  }
  return d;
 }
 function reserve(root,path,label){
  const parts=validatePath(path).split('/'),name=parts.pop(),d=parentDir(root,parts,label);
  const key=fold(name),prior=d.children.get(key);
  if(prior)throw Error(label+(prior.dir?'文件和目录同名':'出现重复路径或大小写、Unicode 拼写冲突')+'，请调整名称或排除冲突项。'+path);
  d.children.set(key,{name});
 }
 function index(items,label){
  if(!Array.isArray(items)||items.length>limit)throw Error(label+'每侧最多选择 5,000 个文件。');
  const root=directory(),byName=new Map();
  for(const item of items){
   const f=item?.file;
   if(!f||!Number.isSafeInteger(f.size)||f.size<0||typeof f.slice!=='function')
    throw Error(label+'存在不可读取的文件，请重新选择目录。');
   reserve(root,item.path,label);
   byName.set(item.path,item);
  }
  return byName;
 }
 function check(signal){
  if(signal?.aborted)throw new DOMException('已停止比对。','AbortError');
 }
 async function read(item,start,end,signal){
  check(signal);
  try{
   const part=new Uint8Array(await item.file.slice(start,end).arrayBuffer());
   if(part.length!==end-start)throw Error();
   check(signal);
   return part;
  }catch(e){
   check(signal);
   throw Error('文件无法读取或已发生变化，请重新选择目录。'+item.path);
  }
 }
 async function equal(a,b,signal){
  const n=a.file.size;
  if(n!==b.file.size)return false;
  for(let i=0;i<n;i+=chunk){
   const end=Math.min(i+chunk,n);
   const [x,y]=await Promise.all([read(a,i,end,signal),read(b,i,end,signal)]);
   for(let j=0;j<x.length;j++)if(x[j]!==y[j])return false;
  }
  return true;
 }
 // 多个孤项同长时按两个 32 位滚动值分桶，避免同尺寸候选两两重读。
 // 分桶只缩小候选范围。单个候选仍需逐字节复核，重复或碰撞造成的歧义保留为两侧独立项。
 async function fingerprint(item,signal){
  let a=2166136261,b=5381;
  for(let i=0;i<item.file.size;i+=chunk){
   const part=await read(item,i,Math.min(i+chunk,item.file.size),signal);
   for(let j=0;j<part.length;j++){
    a=Math.imul(a^part[j],16777619);
    b=(Math.imul(b,33)+part[j])|0;
   }
  }
  return a+','+b;
 }
 function append(map,key,side,item){
  if(!map.has(key))map.set(key,{left:[],right:[]});
  map.get(key)[side].push(item);
 }
 async function scan(left,right,{signal,progress}={}){
  check(signal);
  const before=index(left,'旧目录'),after=index(right,'新目录');
  const total=left.length+right.length, paired=new Map(), consumed=new Set(), groups=new Map();
  let done=0,phase='',last=0;
  function advance(count=0,next=phase){
   check(signal);
   done+=count;
   const now=Date.now();
   if(progress&&(next!==phase||now-last>=75||done===total)){
    progress({done,total,phase:next});last=now;check(signal);
   }
   phase=next;
  }
  function pair(kind,l,r){
   paired.set(r.path,{key:r.path,kind,left:l,right:r});consumed.add(l.path);
  }
  advance(0,'比对同路径文件');
  for(const r of right){
   const l=before.get(r.path);
   if(l){
    pair(await equal(l,r,signal)?'same':'edit',l,r);
    advance(2);
   }else append(groups,r.file.size,'right',r);
  }
  for(const l of left)if(!after.has(l.path))append(groups,l.file.size,'left',l);
  advance(0,'核对移动与重命名');
  for(const [size,group] of groups){
   const n=group.left.length+group.right.length;
   if(!size||!group.left.length||!group.right.length){advance(n);continue}
   if(n===2){
    const l=group.left[0],r=group.right[0];
    if(await equal(l,r,signal))pair('move',l,r);
    advance(2);continue;
   }
   const buckets=new Map();
   for(const side of ['left','right']){
    for(const item of group[side]){
     append(buckets,await fingerprint(item,signal),side,item);
     advance();
    }
   }
   for(const bucket of buckets.values()){
    const {left:ls,right:rs}=bucket;
    if(ls.length===1&&rs.length===1&&await equal(ls[0],rs[0],signal))pair('move',ls[0],rs[0]);
    advance(ls.length+rs.length);
   }
  }
  const rows=right.map(r=>paired.get(r.path)||{key:r.path,kind:'new',right:r});
  for(const l of left)if(!consumed.has(l.path))rows.push({key:l.path,kind:'old',left:l});
  advance(0,'比对完成');
  return rows;
 }
 // 优先保留正式路径，再给“保留两份”产生的副本分配名称。只改变导出副本的路径。
 function oldPath(root,path){
  const parts=validatePath(path).split('/'),name=parts.pop();
  const d=parentDir(root,parts,'合并结果'),prefix=path.slice(0,path.length-name.length);
  const dot=name.lastIndexOf('.'),ext=dot>0&&name.length-dot<=20?name.slice(dot):'';
  const stem=name.slice(0,name.length-ext.length);
  const room=Math.min(255,4096-bytes(prefix))-bytes(' (旧版 10001)'+ext);
  let head='',used=0;
  for(const c of stem){
   used+=bytes(c);
   if(used>room)break;
   head+=c;
  }
  if(!head)throw Error('旧件名称没有可用的后缀空间，请缩短目录路径。'+path);
  const group=fold(head)+'/'+fold(ext);
  for(let n=d.counters.get(group)||1;;n++){
   const candidate=head+' (旧版'+(n===1?'':' '+n)+')'+ext;
   const key=fold(candidate);
   if(d.children.has(key))continue;
   const result=validatePath(prefix+candidate);
   d.counters.set(group,n+1);
   d.children.set(key,{name:candidate});
   return result;
  }
 }
 function plan(rows,choices=new Map(),mode='full'){
  if(mode!=='full'&&mode!=='delta')throw Error('请指定完整副本或增量补交。');
  const root=directory(),result=[],copies=[];
  function put(item){
   reserve(root,item.path,'导出结果');
   result.push({path:item.path,file:item.file});
  }
  for(const row of rows){
   const how=choices.get(row.key)??(row.kind==='old'?'left':row.kind==='edit'?'both':'right');
   if(how==='skip')continue;
   if(!['left','right','both'].includes(how)||(how!=='left'&&!row.right)||(how!=='right'&&!row.left))
    throw Error('所选版本不存在，请重新选择。'+row.key);
   if(mode==='delta'){
    if(how!=='left'&&['new','edit','move'].includes(row.kind))put(row.right);
   }else{
    put(how==='left'?row.left:row.right);
    if(how==='both')copies.push(row.left);
   }
  }
  for(const item of copies)result.push({path:oldPath(root,item.path),file:item.file});
  return result;
 }
 return {scan,plan,validatePath,index};
})();


// 电脑文件夹导出。只读用户选定的文件，局部头中的 CRC32 与输出共用同一批字节。
const Archive9 = (() => {
  const encoder = new TextEncoder();
  const chunkSize = 1024 * 1024, maxBytes = 512 * chunkSize, maxCount = 10000;
  const table = Uint32Array.from({length:256}, (_, x) => {
    for(let i=0;i<8;i++) x=(x>>>1) ^ ((x&1) ? 0xedb88320 : 0);
    return x;
  });

  // 无压缩、额外字段及注释。局部头和中央目录各写入一次 UTF-8 路径。
  function measure(items) {
    let n=22;
    for(const {path,file} of items) n+=76+2*encoder.encode(path).length+file.size;
    return n;
  }

  // ZIP32 的时间戳使用本地时间，秒数向下取偶数，范围为 1980 至 2107 年。
  function stamp(ms) {
    const d=new Date(ms), y=d.getFullYear();
    if(!Number.isFinite(y)||y<1980) return {time:0,date:33};
    if(y>2107) return {time:(23<<11)|(59<<5)|29,date:(127<<9)|(12<<5)|31};
    return {time:(d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1),
            date:((y-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate()};
  }

  function catalog(items) {
    if(!items.length) throw Error('当前范围没有可导出的文件。');
    if(items.length>maxCount) throw Error('单次最多导出 10 000 个文件，请缩小范围。');
    const seen=new Set(),dirs=new Map();
    const device=/^(?:con|prn|aux|nul|clock\$|conin\$|conout\$|(?:com|lpt)[0-9¹²³]) *(?:\.|$)/i;
    let total=0;
    const list=items.map(({path,file})=>{
      if(typeof path!=='string'||/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\ufeff<>:"\\|?*\uD800-\uDFFF]/u.test(path))
        throw Error('导出路径包含非法字符，请检查文件名。');
      const name=encoder.encode(path);
      if(name.length>4096) throw Error('文件路径过长，请缩短目录名。');
      const parts=path.split('/');
      if(parts.length>128||parts.some(p=>!p||/[. ]$/.test(p)||device.test(p)||encoder.encode(p).length>255))
        throw Error('请更换不适用于 Windows 的文件名。'+path);
      const key=path.normalize('NFC').toUpperCase().normalize('NFC');
      if(seen.has(key)||dirs.has(key)) throw Error('导出路径重复或与目录冲突。'+path);
      for(let i=key.indexOf('/'),j=0;i>=0;i=key.indexOf('/',i+1),j++) {
        const dir=key.slice(0,i);
        if(seen.has(dir)||(dirs.has(dir)&&dirs.get(dir)!==parts[j]))
          throw Error('导出路径与已有文件或目录冲突。'+path);
        dirs.set(dir,parts[j]);
      }
      seen.add(key);
      const size=file?.size;
      if(!Number.isSafeInteger(size)||size<0||typeof file?.slice!=='function')
        throw Error('无法获取文件大小，请重新选取文件夹。'+path);
      total+=size;
      if(total>maxBytes) throw Error('所选文件内容超过 512 MiB，请改用增量导出或减少所选文件。');
      return {file,path,name,size,...stamp(file.lastModified)};
    });
    return {list,total};
  }

  // 小端 ZIP32。两类头中从所需版本至名称长度的字段顺序相同。
  function header(r,central) {
    const base=central?46:30, shift=central?2:0;
    const a=new Uint8Array(base+r.name.length), v=new DataView(a.buffer);
    v.setUint32(0,central?0x02014b50:0x04034b50,true);
    if(central) {
      v.setUint16(4,20,true);
      v.setUint32(38,0x20,true);
      v.setUint32(42,r.offset,true);
    }
    v.setUint16(4+shift,20,true);
    v.setUint16(6+shift,0x0800,true);
    // 压缩方法为 0 (STORE)，压缩长度恒等于原长。
    v.setUint16(10+shift,r.time,true);
    v.setUint16(12+shift,r.date,true);
    v.setUint32(14+shift,r.crc,true);
    v.setUint32(18+shift,r.size,true);
    v.setUint32(22+shift,r.size,true);
    v.setUint16(26+shift,r.name.length,true);
    a.set(r.name,base);
    return a;
  }
  function ending(count,bytes,offset) {
    const a=new Uint8Array(22), v=new DataView(a.buffer);
    v.setUint32(0,0x06054b50,true);
    v.setUint16(8,count,true);
    v.setUint16(10,count,true);
    v.setUint32(12,bytes,true);
    v.setUint32(16,offset,true);
    return a;
  }

  async function build(items,{signal,progress}={}) {
    function check() {
      if(signal?.aborted) throw new DOMException('已取消 ZIP 导出。','AbortError');
    }
    check();
    const {list,total}=catalog(items), parts=[];
    let done=0,offset=0,directory=0,last=Date.now();
    function report(phase) {
      progress?.({done,total,phase});
      check();
    }
    report('正在生成 ZIP');
    for(let i=0;i<list.length;i++) {
      const r=list[i],slot=parts.length;
      parts.push(null);
      r.offset=offset;
      let crc=0xffffffff;
      // 空文件只生成头，CRC32 为 0。每次只将一个数据片读入连续内存。
      for(let pos=0;pos<r.size;pos+=chunkSize) {
        check();
        const end=Math.min(pos+chunkSize,r.size);
        let data;
        try {
          data=new Uint8Array(await r.file.slice(pos,end).arrayBuffer());
          if(data.length!==end-pos) throw Error();
        } catch {
          check();
          throw Error('文件已更改或无法读取，请重新选择并对比。'+r.path);
        }
        check();
        for(let j=0;j<data.length;j++) crc=(crc>>>8)^table[(crc^data[j])&255];
        parts.push(new Blob([data]));
        done+=data.length;
        if(data.length===chunkSize||Date.now()-last>=32) report('正在打包第 '+(i+1)+' / '+list.length+' 个文件');
        if(Date.now()-last>=32) {
          await new Promise(resolve=>setTimeout(resolve,0));
          last=Date.now();
          check();
        }
      }
      r.crc=(crc^0xffffffff)>>>0;
      parts[slot]=header(r,false);
      offset+=parts[slot].length+r.size;
      if((i+1)%128===0) {
        report('已打包 '+(i+1)+' / '+list.length+' 个文件');
        await new Promise(resolve=>setTimeout(resolve,0));
        last=Date.now();
        check();
      }
    }
    for(const r of list) {
      const entry=header(r,true);
      parts.push(entry);
      directory+=entry.length;
    }
    parts.push(ending(list.length,directory,offset));
    const zip=new Blob(parts,{type:'application/zip'});
    if(zip.size!==offset+directory+22) throw Error('ZIP 长度校验失败，请减少所选文件后重试。');
    report('ZIP 已生成');
    return zip;
  }
  return {build,measure};
})();


// 目录对比的只读内容视图。所有路径和文件内容都以文本节点写入。
async function showDiff9(host,row,signal){
 const root=document.createElement('div');
 root.className='df9';
 host.replaceChildren(root);
 const live=()=>!signal?.aborted&&host.firstChild===root;
 const old=row.left,now=row.right,parts=[old,now],f=old?.file,g=now?.file;
 const node=(tag,cls,text)=>{
  const n=document.createElement(tag);n.className=cls;
  if(text!=null)n.textContent=text;
  return n
 };
 const box=(cls,text)=>node('div',cls,text);
 const span=(cls,text)=>node('span',cls,text);
 const button=(title,label,fn)=>{
  const b=node('button','df9btn',label);
  b.type='button';b.title=title;b.setAttribute('aria-label',title);
  b.onclick=fn;return b
 };
 const msg=box('df9busy','正在核对文件内容…');
 msg.setAttribute('role','status');root.append(msg);
 function fail(){if(live())root.replaceChildren(box('df9busy','文件无法读取，可能已被修改或移走。请重新选择文件夹后再对比。'))}
 const wrap=box('df9head'),bar=box('df9bar'),panel=box('df9panel'),foot=box('df9foot');
 panel.tabIndex=0;panel.setAttribute('role','region');panel.setAttribute('aria-label','文件内容对照');
 function mount(texts){
  for(let side=0;side<2;side++){
   const item=parts[side],v=texts?.[side],title=item?item.path:'无此文件';
   const c=box(side?'df9right':'df9left'),top=box('df9label');
   const path=span('df9path',title);path.title=title;path.dir='auto';
   top.append(span('df9tag',side?'新版':'旧版'),path);
   c.append(top);
   if(item){
    const marks=[item.file.size.toLocaleString('en-US')+' B'];
    if(v)marks.push(v.lines.length+' 行',v.bom?'UTF-8 + BOM':'UTF-8',v.ending);
    c.append(box('df9meta',marks.join('　')))
   }
   wrap.append(c)
  }
  if(live())root.replaceChildren(wrap,bar,panel,foot)
 }
 const E={'\n':'LF','\r\n':'CRLF','\r':'CR','':'行尾无换行'};
 const MAX=512*1024,LINES=4000,CELLS=4000000,WINDOW=48;
 function parse(bytes){
  let source;
  try{source=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes)}catch{return null}
  if(/[\x00-\x08\x0b\x0e-\x1f\x7f]/.test(source))return null;
  const bom=source.startsWith('\uFEFF');
  if(bom)source=source.slice(1);
  const lines=[],endings=new Set(),p=/\r\n|\r|\n/g;
  let start=0,m;
  while((m=p.exec(source))){
   if(lines.length===LINES)return {tooMany:true};
   lines.push({s:source.slice(start,m.index),end:m[0]});
   endings.add(E[m[0]]);start=p.lastIndex
  }
  if(start<source.length)lines.push({s:source.slice(start),end:''});
  return {lines,bom,tooMany:lines.length>LINES,ending:endings.size>1?'混合换行':([...endings][0]||'无换行')}
 }
 // 剥离共同前后缀后，按最长公共子序列对齐正文。换行符单独比较，避免全文件错位。
 async function align(A,B){
  let k=0,n=A.length,m=B.length;
  while(k<n&&k<m&&A[k].s===B[k].s)k++;
  while(n>k&&m>k&&A[n-1].s===B[m-1].s){n--;m--}
  if((n-k)*(m-k)>CELLS)return null;
  const w=m-k+1,t=new Uint16Array((n-k+1)*w);
  for(let i=n-1;i>=k;i--){
   if((n-i)%512===0){
    await new Promise(r=>setTimeout(r,0));if(!live())return null
   }
   let base=(i-k)*w;
   for(let j=m-1;j>=k;j--){
    const z=base+j-k;
    t[z]=A[i].s===B[j].s?t[z+w+1]+1:Math.max(t[z+w],t[z+1])
   }
  }
  const data=[];
  function push(i,j){
   const a=A[i],b=B[j],same=a&&b&&a.s===b.s;
   const type=!a?'ins':!b?'del':!same?'mod':a.end!==b.end?'eol':'same';
   data.push({a,b,i,j,type})
  }
  let i=0,j=0;
  const flush=(x,y)=>{while(i<x||j<y)push(i<x?i++:-1,j<y?j++:-1)};
  for(;i<k;)push(i++,j++);
  while(i<n&&j<m){
   let x=i,y=j;
   while(x<n&&y<m&&A[x].s!==B[y].s){
    const z=(x-k)*w+y-k;
    if(t[z+w]>=t[z+1])x++;else y++
   }
   if(x===n||y===m){x=n;y=m}
   flush(x,y);
   if(i<n&&j<m)push(i++,j++)
  }
  flush(n,m);
  while(i<A.length&&j<B.length)push(i++,j++);
  return data
 }
 function textView(v,data){
  mount(v);
  const stats=box('df9stats'),ctrl=box('df9ctrl'),count=span('df9count');
  count.setAttribute('aria-live','polite');
  const changes=data.filter(r=>r.type!=='same'),ranges=[];
  // 不合并相距较远的变化。长段分片，限制一次建立的节点总数。
  const cut=(s,e)=>{for(let i=s;i<e;i+=WINDOW)ranges.push([i,Math.min(e,i+WINDOW)])};
  let first=-1,last=-1;
  data.forEach((r,i)=>{
   if(r.type==='same')return;
   if(first<0)first=i;
   else if(i-last>4){cut(first,last+1);first=i}
   last=i
  });
  if(first>=0)cut(first,last+1);
  if(!changes.length)cut(0,data.length);
  if(!ranges.length)ranges.push([0,0]);
  let at=0,more=false,spaces=false;
  const hasBom=!!(f&&g&&v[0].bom!==v[1].bom);
  if(changes.length){
   for(const [k,name] of [['ins','新增'],['del','移除'],['mod','修改'],['eol','换行']]){
    const n=data.filter(r=>r.type===k).length;
    if(n)stats.append(span('df9stat df9'+k,name+' '+n+' 行'))
   }
  }else stats.append(span('df9stat',f&&g?(hasBom?'仅签名不同':row.kind==='move'?'内容相同，路径已变':'两版内容相同'):'空文件'));
  if(hasBom)stats.append(span('df9stat',v[1].bom?'增加 BOM':'移除 BOM'));
  const space=button('显示空格、制表符和行尾','空白符',()=>{spaces=!spaces;draw()});
  const context=button('扩展相邻正文','更多上下文',()=>{more=!more;draw()});
  context.hidden=!changes.length||data.length<=7;
  const change=delta=>{at=Math.min(ranges.length-1,Math.max(0,at+delta));draw()};
  const prev=button('上一段','‹',()=>change(-1)),next=button('下一段','›',()=>change(1));
  ctrl.append(space,context,prev,count,next);
  bar.append(stats,ctrl);
  function markText(cell,r,side,line){
   const display=t=>spaces?t.replaceAll(' ','·').replaceAll('\t','⇥   '):t;
   const s=line.s,other=side?r.a:r.b;
   if(r.type==='mod'){
    // 以码点寻找共同首尾，避免截开 Unicode 代理对。
    const a=Array.from(s),b=Array.from(other.s);
    let l=0,t=0;
    while(l<a.length&&l<b.length&&a[l]===b[l])l++;
    while(t<a.length-l&&t<b.length-l&&a[a.length-1-t]===b[b.length-1-t])t++;
    cell.append(display(a.slice(0,l).join('')),span('df9mark',display(a.slice(l,a.length-t).join(''))),display(a.slice(a.length-t).join('')))
   }else cell.textContent=display(s);
   if(spaces||(other&&line.end!==other.end))cell.append(span('df9eol',E[line.end]));
   else if(!s.length)cell.append(span('df9empty','空行'))
  }
  function draw(){
   if(!live())return;
   const [s,e]=ranges[at],near=changes.length?(more?12:3):0;
   const start=Math.max(0,s-near),end=Math.min(e+near,data.length);
   count.textContent=(at+1)+' / '+ranges.length+(changes.length?' 段':' 页');
   prev.disabled=!at;next.disabled=at===ranges.length-1;
   context.setAttribute('aria-pressed',String(more));context.textContent=more?'收起上下文':'更多上下文';
   space.setAttribute('aria-pressed',String(spaces));
   const frag=document.createDocumentFragment();
   if(!data.length)frag.append(box('df9busy','没有正文行'));
   let target=null;
   for(let i=start;i<end;i++){
    const r=data[i],pair=box('df9row df9'+r.type);
    for(const side of [0,1]){
     const line=side?r.b:r.a,c=box(side?'df9right':'df9left');
     if(line){
      const lineNo=1+(side?r.j:r.i);
      const sym=r.type==='same'?'':r.type==='eol'?'↵':side?'+':'−';
      const num=span('df9num',lineNo),txt=span('df9txt');
      num.setAttribute('aria-label',(side?'新版第':'旧版第')+lineNo+'行');
      txt.dir='auto';markText(txt,r,side,line);
      c.append(num,span('df9sign',sym),txt)
     }else c.classList.add('df9void');
     pair.append(c)
    }
    if(i===s)target=pair;
    frag.append(pair)
   }
   panel.replaceChildren(frag);panel.scrollTop=0;
   if(target&&target.getBoundingClientRect().top>panel.getBoundingClientRect().top+panel.clientHeight*.5)
    panel.scrollTop=target.getBoundingClientRect().top-panel.getBoundingClientRect().top-35;
   const bits=[];
   for(const [key,title] of [['i','旧版'],['j','新版']]){
    const rows=data.slice(start,end).map(r=>r[key]+1).filter(Boolean);
    if(rows.length)bits.push(title+'第 '+rows[0]+(rows[0]===rows.at(-1)?'':'–'+rows.at(-1))+' 行')
   }
   if(changes.length&&data.length>7)bits.push('每侧最多 '+near+' 行上下文');
   foot.textContent=bits.join('　')||'无可显示的正文'
  }
  draw()
 }
 async function read(file,start,length){
  if(!file)return new Uint8Array();
  const n=Math.max(0,Math.min(length,file.size-start));
  if(!n)return new Uint8Array();
  const b=new Uint8Array(await file.slice(start,start+n).arrayBuffer());
  if(b.length!==n)throw Error('文件读取不完整');
  return b
 }
 const pair=(start,len)=>Promise.all([read(f,start,len),read(g,start,len)]);
 async function firstByte(){
  if(!f||!g)return null;
  const common=Math.min(f.size,g.size),block=256*1024;
  for(let i=0;i<common;i+=block){
   if(!live())return null;
   const [a,b]=await pair(i,Math.min(block,common-i));
   if(!live())return null;
   for(let j=0;j<a.length;j++)if(a[j]!==b[j])return i+j;
   if(i%(8*1024*1024)===0)msg.textContent='查找首个不同字节　'+Math.floor(i*100/common)+'%'
  }
  return f.size===g.size?null:common
 }
 async function byteView(reason){
  const first=await firstByte();
  if(!live())return;
  mount();
  const size=Math.max(f?.size||0,g?.size||0),step=64;
  let pos=first??0,request=0;
  const hint=first!==null?'首个不同字节在偏移 '+first:f&&g?'两版内容相同':'十六进制预览';
  const nav=box('df9ctrl'),input=node('input','df9offset');
  input.type='number';input.min='0';input.max=String(Math.max(0,size-1));input.setAttribute('aria-label','十进制字节偏移');
  const jump=()=>{if(!input.value||!input.checkValidity()){input.reportValidity();return}draw(Number(input.value))};
  input.required=true;input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();jump()}};
  const home=button('回到首个不同字节','首处差异',()=>draw(first));
  home.hidden=first==null;
  const prev=button('前 64 字节','‹',()=>draw(pos-step)),next=button('后 64 字节','›',()=>draw(pos+step));
  nav.append(home,prev,input,button('跳到指定偏移','定位',jump),next);
  bar.append(box('df9stats',hint),nav);
  const hex=(n,count)=>n.toString(16).toUpperCase().padStart(count,'0');
  async function draw(to){
   try{
    if(!live())return;
    const epoch=++request;
    pos=Math.min(Math.max(0,size-1),Math.max(0,to));
    input.value=String(pos);
    const start=Math.max(0,Math.floor(pos/8)*8-16),end=Math.min(size,start+step);
    prev.disabled=!start;next.disabled=end===size;
    const [a,b]=await pair(start,step);
    if(!live()||request!==epoch)return;
    const frag=document.createDocumentFragment();
    if(!size)frag.append(box('df9busy','文件没有字节'));
    for(let n=0;n<end-start;n+=8){
     const line=box('df9row df9bytes');
     for(const side of [0,1]){
      const bytes=side?b:a,cell=box(side?'df9right':'df9left');
      if(!parts[side])cell.classList.add('df9void');
      else{
       cell.append(span('df9addr',hex(start+n,8)));
       for(let j=n;j<n+8;j++){
        const changed=f&&g&&a[j]!==b[j],cur=start+j===pos;
        const t=span('df9octet'+(changed?' df9mark':'')+(cur?' df9cursor':''),j<bytes.length?hex(bytes[j],2):'··');
        if(start+j<size)t.title='偏移 '+(start+j)+(j>=bytes.length?' · 已达文件末尾':'');
        cell.append(t)
       }
      }
      line.append(cell)
     }
     frag.append(line)
    }
    panel.replaceChildren(frag);panel.scrollTop=0;
    foot.textContent=reason+'。偏移从 0 开始，行首地址与字节用十六进制表示，·· 表示已到末尾。'
   }catch{fail()}
  }
  await draw(pos)
 }
 try{
  if(!live())return;
  if(parts.some(x=>x&&x.file.size>MAX))return await byteView('文件超过 512 KiB，改用分块比较');
  const bytes=await pair(0,MAX);
  if(!live())return;
  const texts=bytes.map(parse);
  if(texts.some(x=>!x))return await byteView('内容含二进制数据或非 UTF-8 编码');
  if(texts.some(x=>x.tooMany))return await byteView('正文超过 4,000 行，改用字节比较');
  if(texts.some(x=>x.lines.some(l=>l.s.length>8192)))return await byteView('单行超过 8,192 个 UTF-16 代码单元，改用字节比较');
  const aligned=await align(texts[0].lines,texts[1].lines);
  if(!live())return;
  if(!aligned)return await byteView('待对齐区域超过 400 万格，改用字节比较');
  textView(texts,aligned)
 }catch{fail()}
}




// FATUPD01。包内记录两棵树的路径、长度和有序块摘要，只传旧版中没有的不同块。
// SHA-256 用于发现丢失与损坏。清单随包分发，不能据此认证发送者或保护内容机密。
const Update10 = (() => {
 'use strict';
 const block=65536, maxBytes=512*1024*1024, maxText=8*1024*1024, header=44;
 const encode=new TextEncoder(), magic=encode.encode('FATUPD01'), empty=new Blob();
 const hex=Array.from({length:256},(_,n)=>n.toString(16).padStart(2,'0'));
 const fail=message=>{throw Error(message)};
 function stop(signal){
  if(signal?.aborted)throw new DOMException('已取消增量更新。','AbortError');
 }
 function ready(signal){
  stop(signal);
  if(!globalThis.crypto?.subtle)fail('当前页面不能使用 Web Crypto，请在新版 Edge 或 Chrome 中打开本地工具。');
 }
 async function digest(bytes,signal){
  stop(signal);
  const result=new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',bytes));
  stop(signal);
  return result;
 }
 async function hash(bytes,signal){
  return Array.from(await digest(bytes,signal),n=>hex[n]).join('');
 }
 function meter(total,{progress,signal}){
  let done=0,previous='',last=0,yielded=Date.now();
  return async function advance(count,phase=previous){
   stop(signal);
   done+=count;
   const now=Date.now();
   if(phase!==previous||done===total||now-last>=70){
    progress?.({phase,done,total});last=now;previous=phase;
    stop(signal);
   }
   if(now-yielded>=30){
    await new Promise(resolve=>setTimeout(resolve,0));
    yielded=Date.now();stop(signal);
   }
  };
 }
 async function read(file,path,pos,n,signal){
  stop(signal);
  try{
   const bytes=new Uint8Array(await file.slice(pos,pos+n).arrayBuffer());
   stop(signal);
   if(bytes.length!==n)throw Error();
   return bytes;
  }catch{
   stop(signal);fail('文件无法完整读取，可能已更改。请重新选择。'+path);
  }
 }
 function compareBytes(a,b){
  const u=a.key,v=b.key;
  for(let i=0;i<Math.min(u.length,v.length);i++)if(u[i]!==v[i])return u[i]-v[i];
  return u.length-v.length;
 }
 function directory(items,label,allowEmpty=false){
  if(!Array.isArray(items)||(!items.length&&!allowEmpty))fail(label+'没有文件，请选择非空文件夹。');
  Folder9.index(items,label);
  let bytes=0,minText=0;
  const files=items.map(({path,file})=>{
   const size=file.size,key=encode.encode(path);
   bytes+=size;
   if(bytes>maxBytes)fail(label+'正文超过 512 MiB，请缩小范围。');
   minText+=key.length+Math.ceil(size/block)*64;
   return {path,size,file,key};
  }).sort(compareBytes);
  return {files,work:bytes+files.length,minText};
 }

 // 验证两张文件表和新增表的整个关系，避免用清单声明的长度直接申请内存。
 function validate(m){
  const invalid=()=>fail('更新包清单格式错误，请使用原始 .fupd 文件。');
  if(!m||Array.isArray(m)||typeof m!=='object'||Object.keys(m).length!==3||
     !['base','target','add'].every(k=>Object.hasOwn(m,k)&&Array.isArray(m[k])))invalid();
  const sizes=new Map(),added=new Map(),used=new Set();
  for(const side of ['base','target']){
   const rows=m[side],paths=[];
   if(!rows.length||rows.length>5000)fail('更新包中每版应包含 1 至 5,000 个文件。');
   let total=0;
   for(const row of rows){
    if(!Array.isArray(row)||row.length!==3)invalid();
    const [path,size,blocks]=row;
    if(typeof path!=='string'||!Number.isSafeInteger(size)||size<0)invalid();
    if((total+=size)>maxBytes)fail('更新包中的目录超过 512 MiB。');
    if(!Array.isArray(blocks)||blocks.length!==Math.ceil(size/block))invalid();
    paths.push({path,file:empty});
    for(let i=0;i<blocks.length;i++){
     const h=blocks[i],n=Math.min(block,size-i*block);
     if(typeof h!=='string'||h.length!==64||!/^[0-9a-f]{64}$/.test(h))invalid();
     if(sizes.has(h)&&sizes.get(h)!==n)fail('同一块的长度记录不一致。');
     if(side==='target'){
      used.add(h);
      if(!sizes.has(h))added.set(h,n);
     }
     sizes.set(h,n);
    }
   }
   Folder9.index(paths,side==='base'?'包内旧版':'包内新版');
  }
  if(m.add.length!==added.size)fail('新增块数量与新版文件不符。');
  let payload=0;
  for(const row of m.add){
   if(!Array.isArray(row)||row.length!==2)invalid();
   const [h,n]=row;
   if(!added.has(h)||added.get(h)!==n)fail('新增块缺失、重复或长度错误。');
   added.delete(h);payload+=n;
  }
  return {payload,used};
 }
 function parse(bytes){
  let text;
  try{text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes)}
  catch{fail('更新包清单不是有效的 UTF-8 文本。')}
  // 合法清单只有三个命名字段，允许任意字段顺序。计数时跳过字符串字面量，
  // 拒绝 JSON.parse 会无声覆盖的重复键，并在解析前约束对象数量和嵌套深度。
  let quoted=false,fields=0,depth=0,lists=0;
  const bad=()=>fail('更新包清单不是有效的 FATUPD01 数据。');
  for(let i=0;i<text.length;i++){
   const c=text[i];
   if(quoted){
    if(c==='\\')i++;
    else if(c==='"')quoted=false;
   }else if(c==='"')quoted=true;
   else if(c===':')fields++;
   else if(c==='['){if(++depth>3||++lists>34000)bad()}
   else if(c===']')depth--;
   else if(c==='{'&&fields||c==='\uFEFF'||c==='.'||c==='e'||c==='E')bad();
  }
  if(fields!==3)bad();
  try{return JSON.parse(text)}catch{bad()}
 }
 async function create(left,right,options={}){
  const {signal}=options;
  ready(signal);
  const a=directory(left,'旧版'),b=directory(right,'新版');
  const tooLong=()=>fail('两版清单超过 8 MiB，请减少文件数量或缩短路径。');
  if(a.minText+b.minText>maxText)tooLong();
  const next=meter(a.work+b.work+1,options);
  const manifest={base:[],target:[],add:[]},seen=new Set(),parts=[];
  for(const [directory,table,phase] of [[a,manifest.base,'索引旧版数据块'],[b,manifest.target,'提取新增数据块']]){
   await next(0,phase);
   for(const {path,size,file} of directory.files){
    const blocks=[];
    for(let pos=0;pos<size;pos+=block){
     const n=Math.min(block,size-pos),data=await read(file,path,pos,n,signal);
     const h=await hash(data,signal);
     blocks.push(h);
     if(directory===b&&!seen.has(h)){
      manifest.add.push([h,n]);parts.push(new Blob([data]));
     }
     seen.add(h);
     await next(n);
    }
    table.push([path,size,blocks]);
    await next(1);
   }
  }
  await next(0,'写入更新清单');
  const {payload}=validate(manifest);
  const bytes=encode.encode(JSON.stringify(manifest));
  if(bytes.length>maxText)tooLong();
  const head=new Uint8Array(header);
  head.set(magic);
  new DataView(head.buffer).setUint32(8,bytes.length,true);
  head.set(await digest(bytes,signal),12);
  const blob=new Blob([head,bytes,...parts],{type:'application/octet-stream'});
  if(blob.size!==header+bytes.length+payload)fail('生成的更新包长度不符，请缩小范围重试。');
  await next(1,'已生成更新包');
  return {blob,manifest};
 }
 function packageSize(blob){
  if(!blob||typeof blob.slice!=='function'||!Number.isSafeInteger(blob.size)||
     blob.size<=header||blob.size>header+maxText+maxBytes)
   fail('更新包大小异常，请选择完整的 .fupd 文件。');
  return blob.size;
 }
 async function unpack(blob,size,next,signal,cache){
  await next(0,'检查更新清单');
  const part=(pos,n)=>read(blob,'更新包',pos,n,signal);
  const head=await part(0,header);
  if(!magic.every((x,i)=>x===head[i]))fail('格式不支持，请选择 FAT Lab 生成的 .fupd 更新包。');
  const n=new DataView(head.buffer,head.byteOffset,head.byteLength).getUint32(8,true);
  if(!n||n>maxText||header+n>size)fail('清单长度异常，更新包可能被截断。');
  const text=await part(header,n),signature=await digest(text,signal);
  if(!signature.every((x,i)=>x===head[12+i]))fail('更新包清单校验失败，请重新获取原件。');
  const manifest=parse(text),{payload,used}=validate(manifest);
  let pos=header+n;
  if(pos+payload!==size)fail('更新包正文长度不符，文件可能被截断或含有多余数据。');
  await next(pos,'校验新增数据块');
  for(const [h,length] of manifest.add){
   const data=await part(pos,length);
   if(await hash(data,signal)!==h)fail('新增块校验失败，请重新获取更新包。');
   cache?.set(h,new Blob([data]));
   pos+=length;await next(length);
  }
  return {manifest,used};
 }
 async function inspect(blob,options={}){
  const {signal}=options;
  ready(signal);
  const size=packageSize(blob),next=meter(size+1,options);
  const {manifest}=await unpack(blob,size,next,signal);
  await next(1,'更新包校验通过');
  return manifest;
 }

 // 旧版要求完整匹配，连没有参与复用的文件也核对。多出的本地笔记不能无声丢失。
 async function match(base,expected,next,signal,cache,used){
  const remaining=new Map(expected.map(([p,n,blocks])=>[p,{n,blocks:blocks.slice()}]));
  const issues=[];
  await next(0,'核对旧版路径与内容');
  for(const {path,file,size} of base.files){
   const row=remaining.get(path);
   remaining.delete(path);
   let pos=0,kind=!row?'extra':row.n!==size?'changed':'';
   while(!kind&&pos<size){
    const n=Math.min(block,size-pos),data=await read(file,path,pos,n,signal);
    const h=await hash(data,signal);
    if(h!==row.blocks[pos/block])kind='changed';
    else if(cache&&used.has(h)&&!cache.has(h))cache.set(h,new Blob([data]));
    pos+=n;await next(n);
   }
   if(kind)issues.push({path,kind});
   await next(size-pos+1);
  }
  for(const path of remaining.keys())issues.push({path,kind:'missing'});
  return issues;
 }
 async function check(left,manifest,options={}){
  const {signal}=options;
  ready(signal);
  validate(manifest);
  const base=directory(left,'旧版',true),next=meter(base.work+1,options);
  const issues=await match(base,manifest.base,next,signal);
  await next(1,issues.length?'旧版不匹配':'旧版校验通过');
  return issues;
 }
 async function restore(left,blob,options={}){
  const {signal}=options;
  ready(signal);
  const size=packageSize(blob),base=directory(left,'旧版',true);
  const next=meter(size+base.work+1,options),cache=new Map();
  const {manifest,used}=await unpack(blob,size,next,signal,cache);
  const issues=await match(base,manifest.base,next,signal,cache,used);
  if(issues.length){
   const first=issues[0],why={extra:'多出',missing:'缺少',changed:'内容不同'}[first.kind];
   const e=Error('旧版有 '+issues.length+' 处不符。'+why+'：'+first.path);
   e.issues=issues;throw e;
  }
  // 只使用已验证字节生成的不可变 Blob，避免导出时重新读取可能已变化的源文件。
  const items=[],lastModified=new Date(1980,0,1).getTime();
  for(const [path,n,blocks] of manifest.target){
   await next(0,'重建新版文件');
   const pieces=blocks.map(h=>{
    if(!cache.has(h))fail('缺少重建所需的数据块。'+path);
    return cache.get(h);
   });
   const file=new File(pieces,path.split('/').pop(),{lastModified});
   if(file.size!==n)fail('重建文件的长度不符。'+path);
   items.push({path,file});
  }
  await next(1,'新版文件已重建');
  return {items,manifest};
 }
 return {create,inspect,check,restore};
})();


// 将输入与输出都限定在浏览器中。两个入口共用同一个控制器。
const Pair9=(()=>{
const icons={
 folder:'M2 19V5a2 2 0 0 1 2-2h5l3 3h8a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2ZM2 10h20', swap:'M3 7h18l-5-5M21 17H3l5 5',
 tip:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6M12 7v.1',
 doc:'M5 2h9l5 5v15H5zM14 3v5h5M8 12h8m-8 4h6',
 play:'M21 12A9 9 0 1 1 3 12a9 9 0 1 1 18 0ZM10 8l6 4-6 4Z',
 cross:'M6 6l12 12M18 6 6 18',check:'M3 13l6 6L21 5',csv:'M3 4h18v16H3zM3 9h18M3 14h18M10 4v16',
 save:'M4 16v4h16v-4M12 3v12l5-5M12 15l-5-5',search:'M18 11a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM16 16l5 5',
 diff:'M3 5h18v14H3zM12 5v14M6 12h3M15 10h3m-3 4h3',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3'
};
const svg=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>';
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const btn=(act,label,icon='',cls='',title=label)=>'<button type="button" data-c9="'+act+'" title="'+esc(title)+'" aria-label="'+esc(title)+'" class="'+cls+'">'+(icon?svg(icon):'')+label+'</button>';
const units=n=>n==null?'—':n>=1048576?(n/1048576).toFixed(2)+' MiB':n>9999?+(n/1024).toFixed(1)+' KiB':n+' B';
const sizes=list=>list.reduce((s,i)=>s+i.file.size,0);
const labels={all:'全部',edit:'已修改',new:'新增',move:'疑似移动',old:'仅旧版',same:'相同'};
const advice=p=>/(^|\/)(\.git|\.env(?:\..*)?|\.idea|\.work|node_modules|__pycache__|~\$[^/]*|[^/]*\.(tmp|key|pem|bak))($|\/)/i.test(p);
function save(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
const root=document.createElement('div'),find=sel=>root.querySelector(sel);
root.className='pair9';
root.innerHTML='<div class="c9top"><span>'+svg('lock')+'仅在本机读取，源文件保持不变</span><div>'+btn('sample','载入示例','play')+btn('clear','清空','cross')+btn('help','说明','tip')+'</div></div>'+
 '<div class="c9inputs"><div data-slot="left"></div>'+btn('swap','','swap','c9swap','交换新旧版')+'<div data-slot="right"></div></div>'+
 '<input type="file" webkitdirectory multiple hidden id="c9left"><input type="file" webkitdirectory multiple hidden id="c9right">'+
 '<div id="c9msg" role="status" hidden></div><div id="c9area"></div>'+
 '<dialog id="d9Modal" aria-labelledby="d9title"><div class="c9modalhead"><h2 id="d9title"></h2>'+btn('close','','cross','','关闭')+'</div><div id="d9Diff"></div></dialog>';
const modal9=find('#d9Modal'),panel=find('#c9area'),box=find('#c9msg');
let inputs={left:null,right:null},rows=null,mode='delta',filter='all',q='',page=0,confirming=false;
let controller=null,diffAbort=null,opts={full:new Map(),delta:new Map()},plan=[],max=40;
const map=()=>opts[mode],possible=r=>mode==='full'||['new','edit','move'].includes(r.kind);
const choice=r=>map().get(r.key)??(!possible(r)?'skip':r.kind==='old'?'left':mode==='full'&&r.kind==='edit'?'both':'right');
const changed=()=>opts.full.size+opts.delta.size;
function msg(s='',bad=false){box.textContent=s;box.hidden=!s;box.className=bad?'bad':''}
function sources(){
 for(const side of ['left','right']){
  const input=inputs[side],tag=side==='left'?'旧版':'新版';
  const zone=find('[data-slot='+side+']');zone.classList.toggle('ready',!!input);
  zone.innerHTML='<div class="c9icon">'+svg('folder')+'</div><div class="c9slot"><small>'+tag+'文件夹</small><strong title="'+esc(input?.name)+'">'+(input?esc(input.name):'拖入或选择'+tag+'目录')+'</strong>'+
   (input?'<small>'+input.items.length+' 个文件　'+units(sizes(input.items))+'</small>':'')+'</div>'+btn(side,input?'更换':'选择文件夹','','c9b');
 }
 for(const key of ['left','right','swap','sample','clear'])find('[data-c9="'+key+'"]').disabled=!!controller||(key==='swap'&&!inputs.left&&!inputs.right);
}
function cancel(){controller?.abort();job10?.abort()}
function reset(){
 sent10=null;sendNote10="";
 rows=null;opts={full:new Map(),delta:new Map()};q='';page=0;filter='all';mode='delta';plan=[];msg();
}
function empty(){
 if(tab10==='send')return sendView10();
 panel.innerHTML='<div class="c9blank">'+svg('diff')+'<h2>'+(inputs.left||inputs.right?'再选一份目录即可自动比对':'对照两版文件，找出需要补交的内容')+'</h2><p>按相对路径配对，逐字节检查同名文件。可以只导出变化的文件，也可以将两版合并为新的 ZIP。</p>'+btn('sample','试用课程样例','play','c9primary')+'<small>支持电脑和 U 盘中的文件夹，每侧最多 5,000 个文件。空目录不会写入 ZIP。</small></div>';
}
function promptReset(){return !changed()||confirm('重新比对会重置两种导出方式下的选择。要继续吗？')}
async function task(phase,fn){
 if(controller||job10)return;
 const ticket=controller=new AbortController();const signal=ticket.signal;msg();sources();lock10();
 panel.innerHTML='<div class="c9blank"><h2 id="c9phase"></h2><progress max="1" value="0"></progress><span id="c9number"></span>'+btn('cancel','取消','','c9b')+'</div>';
 const progress=({done=0,total=0,phase})=>{
  if(signal.aborted)return;
  find('#c9phase').textContent=phase;
  if(total>0){find('progress').value=done/total;find('#c9number').textContent=(100*done/total).toFixed(0)+'%'}else find('progress').removeAttribute('value')
 };
 progress({phase});
 try{await fn({signal,progress})}
 catch(e){msg(signal.aborted?'已取消。源文件没有变化。':e.name==='NotReadableError'?'源文件已变化或无法读取，请重新选择两侧目录。':e.message||'无法读取所选目录，请重新选择。',!signal.aborted)}
 finally{controller=null;lock10();sources();if(rows)results();else empty()}
}
function compare(){
 if(!inputs.left||!inputs.right){sources();empty();return}
 return task('正在比对两份目录',async options=>{
  const found=await Folder9.scan(inputs.left.items,inputs.right.items,options);
  options.signal.throwIfAborted();
  const order=['edit','new','move','old','same'];
  rows=found.sort((a,b)=>order.indexOf(a.kind)-order.indexOf(b.kind)||a.key.localeCompare(b.key,'zh-CN',{numeric:true}));
  if(rows.some(r=>advice(r.key)||advice(r.left?.path||'')))msg('发现可能包含密钥或临时文件的路径，请检查列表中标有“复核”的项目。',true)
 })
}
function accept(side,input){
 if(!input.items.length){msg('所选目录没有可读取的文件。',true);return}
 if(!promptReset())return;
 if(inputs.left?.sample||inputs.right?.sample)inputs={left:null,right:null};
 reset();inputs[side]=input;compare()
}
async function dropped(entry,signal){
 if(!entry?.isDirectory)throw Error('请拖入一个完整的文件夹。');
 const items=[];
 async function visit(dir,base,depth){
  if(depth>128)throw Error('目录层数超过 128。');
  const rd=dir.createReader();
  for(;;){
   signal.throwIfAborted();
   const part=await new Promise((resolve,reject)=>rd.readEntries(resolve,reject));
   if(!part.length)break;
   for(const x of part){
    signal.throwIfAborted();
    if(x.isFile){
     if(items.length>=5000)throw Error('每侧最多比对 5,000 个文件。');
     items.push({path:base+x.name,file:await new Promise((resolve,reject)=>x.file(resolve,reject))})
    }else if(x.isDirectory)await visit(x,base+x.name+'/',depth+1)
   }
  }
 }
 await visit(entry,'',1);signal.throwIfAborted();return {name:entry.name,items}
}
for(const side of ['left','right']){
 const el=find('#c9'+side),zone=find('[data-slot='+side+']');
 el.onchange=()=>{
  const files=Array.from(el.files);el.value='';if(!files.length||controller||job10)return;
  if(files.length>5000)return msg('每侧最多比对 5,000 个文件。',true);
  if(files.some(f=>!f.webkitRelativePath?.includes('/')))return msg('浏览器没有提供相对路径，请用 Edge 或 Chrome 选择文件夹。',true);
  accept(side,{name:files[0].webkitRelativePath.split('/')[0],items:files.map(file=>({file,path:file.webkitRelativePath.split('/').slice(1).join('/')}))})
 };
 zone.ondragover=e=>{e.preventDefault();zone.classList.add('over')};zone.ondragleave=()=>zone.classList.remove('over');
 zone.ondrop=async e=>{
  zone.classList.remove('over');e.stopPropagation();e.preventDefault();if(controller||job10)return;
  const a=Array.from(e.dataTransfer.items).filter(x=>x.kind==='file');let set;
  if(a.length!==1)return msg('每侧请拖入一个文件夹。',true);
  const ent=a[0].webkitGetAsEntry?.();
  await task('正在读取文件清单',async ({signal})=>{set=await dropped(ent,signal)});
  if(set)accept(side,set)
 };
}
function results(){
 if(tab10==='send')return sendView10();
 panel.innerHTML='<section class="c9card"><div class="c9tools"><div id="c9filters"></div>'+
 '<label class="c9find">'+svg('search')+'<input type="search" placeholder="筛选路径或文件名" aria-label="筛选路径或文件名" id="c9q" value="'+esc(q)+'"></label></div>'+
 '<div id="c9list"></div><div class="c9nav" id="c9nav"></div></section>'+
 '<section class="c9footer"><div class="c9modes">'+btn('delta','补交包')+btn('full','完整合并')+'</div><div id="c9total"></div><div class="c9exports">'+btn('csv','导出清单','csv','c9b','下载全部比对记录 CSV')+btn('zip','导出 ZIP','save','c9primary')+'</div></section>';
 find('#c9q').oninput=e=>{q=e.target.value;page=0;draw()};
 draw()
}
function draw(){
 const fs=rows.filter(r=>(filter==='all'||filter===r.kind)&&[r.left?.path,r.right?.path].some(p=>p?.toLowerCase().includes(q.toLowerCase().trim())));
 const count=Math.max(1,Math.ceil(fs.length/max));page=Math.min(page,count-1);
 find('#c9filters').innerHTML=Object.entries(labels).map(([k,t])=>'<button type="button" data-filter9="'+k+'" aria-pressed="'+(k===filter)+'">'+t+' <b>'+(k==='all'?rows.length:rows.filter(r=>r.kind===k).length)+'</b></button>').join('');
 const part=fs.slice(page*max,page*max+max);
 find('#c9list').innerHTML='<div class="c9row c9header"><span>状态</span><span>相对路径</span><span>旧版</span><span>新版</span><span>导出选择</span><span>内容</span></div>'+
 (part.map(r=>{
  const i=rows.indexOf(r),sel=choice(r),old=r.left?.file.size,current=r.right?.file.size;
  const items=mode==='delta'?[['right','包含'],['skip','跳过']]:[...(r.kind==='edit'?[['both','保留两版']]:[]),...(r.right?[['right',r.kind==='same'?'保留':'用新版']]:[]),...(r.left&&r.kind!=='same'?[['left','用旧版']]:[]),['skip','跳过']];
  return '<div class="c9row" data-no9="'+i+'"><span class="c9type '+r.kind+'">'+labels[r.kind]+'</span>'+
   '<button type="button" class="c9path" data-show9="'+i+'" title="'+esc(r.key)+'">'+svg('doc')+'<span>'+(r.kind==='move'?'<small>'+esc(r.left.path)+' →</small>':'')+'<b>'+esc(r.key)+'</b></span>'+((advice(r.key)||advice(r.left?.path||''))?'<em>复核</em>':'')+'</button>'+
   '<span class="c9num" title="'+(old??'—')+'">'+units(old)+'</span><span class="c9num" title="'+(current??'—')+'">'+units(current)+'</span>'+
   (possible(r)?'<select data-choice9="'+i+'" aria-label="'+esc(r.key)+' 导出选择">'+items.map(([v,t])=>'<option value="'+v+'" '+(v===sel?'selected':'')+'>'+t+'</option>').join('')+'</select>':'<small class="c9out">不补交</small>')+
   '<button type="button" class="c9view" data-show9="'+i+'" aria-label="查看 '+esc(r.key)+'">'+svg('diff')+'</button></div>'
 }).join('')||'<p class="c9none">没有符合条件的文件。</p>');
 find('#c9nav').innerHTML='<span>显示 '+fs.length+' / '+rows.length+' 项</span>'+(count>1?btn('prev','上一页')+'<span>'+(page+1)+' / '+count+'</span>'+btn('next','下一页'):'')+'<span class="c9spacer"></span>'+btn('undo','重置选择');
 if(count>1){find('[data-c9=prev]').disabled=!page;find('[data-c9=next]').disabled=page===count-1}
 find('[data-c9=undo]').disabled=!map().size;
 for(const k of ['delta','full'])find('[data-c9='+k+']').setAttribute('aria-pressed',mode===k);
 tally()
}
function tally(){
 let error='',n=0;
 plan=[];
 try{plan=Folder9.plan(rows,map(),mode);n=Archive9.measure(plan);if(sizes(plan)>536870912)error='超过 512 MiB，请减少文件。'}
 catch(e){error=e.message}
 const hint=mode==='delta'?'仅含新增、修改及移位的新版文件':'按选择合并，旧副本自动避让重名';
 find('#c9total').innerHTML=error?'<b class="bad">'+esc(error)+'</b>':'<b>将导出 '+plan.length+' 个文件　'+units(plan.length?n:0)+'</b><small>'+(plan.length?hint:mode==='delta'?'无待补交文件，可切换到完整合并。':'没有选择文件。')+'</small>';
 find('[data-c9=zip]').disabled=!!error||!plan.length;find('[data-c9=undo]').disabled=!map().size;
}
function dialog(title,body){
 find('#d9title').textContent=title;find('#d9Diff').innerHTML=body;
 if(!modal9.open)modal9.showModal();modal9.scrollTop=0;
}
modal9.onclose=()=>{diffAbort?.abort();find('#d9Diff').replaceChildren();confirming=false};
function csv(){
 const cell=v=>{let s=String(v??'');if(/^\s*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
 const out=[['比对结果','旧版路径','新版路径','旧版字节数','新版字节数',mode==='full'?'完整合并选择':'补交包选择']];
 for(const r of rows)out.push([labels[r.kind],r.left?.path,r.right?.path,r.left?.file.size,r.right?.file.size,({right:'新版',left:'旧版',both:'保留两版',skip:'跳过'})[choice(r)]]);
 save(new Blob(['\uFEFF'+out.map(a=>a.map(cell).join(',')).join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'}),'目录比对清单.csv')
}
function review(){
 const count=plan.filter(x=>advice(x.path)).length;
 confirming=true;
 dialog('核对导出内容','<div class="c9review"><p>'+(mode==='delta'?'补交包':'完整合并')+' · '+plan.length+' 个文件 · '+Archive9.measure(plan).toLocaleString('zh-CN')+' B</p><p>搜索和筛选只改变显示范围。下载包含下列全部文件，不会删除旧路径或改动原目录。</p>'+
  (count?'<p class="bad">有 '+count+' 个文件可能包含私密信息或临时数据，请先核实。</p>':'')+
  '<div class="c9reviewlist">'+plan.map(x=>'<div><span>'+esc(x.path)+'</span><small>'+units(x.file.size)+'</small></div>').join('')+'</div><div class="c9end">'+btn('close','返回调整','','c9b')+btn('build','确认下载','save','c9primary')+'</div></div>')
}
root.addEventListener('change',e=>{if(e.target.hasAttribute('data-choice9')){
 const r=rows[+e.target.dataset.choice9];map().set(r.key,e.target.value);tally()
}});
root.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;
 const k=b.dataset.c9;
 if(k==='close')return modal9.close();
 if(k==='cancel')return cancel();
 if(!k&&!b.hasAttribute('data-filter9')&&!b.hasAttribute('data-show9'))return;
 if(k==='help')return dialog('使用说明','<div class="c9help"><h3>需要精确还原一版目录时</h3><p>双方保留了相同旧版时，进入“制作更新包”。系统会按每块 64 KiB 核对两侧完整目录。用“接收更新包”打开旧版和 .fupd，核对通过后导出独立的新版 ZIP。旧版若多出、缺失或改动了文件，请用原始副本核对。没有旧版时请直接索取新版 ZIP。</p><p>更新包记录两版路径、大小、块摘要和新增内容，未加密也没有签名。只接收来源可信的文件。每侧正文上限 512 MiB，路径和块清单合计不超过 8 MiB。</p><h3>两份目录如何配对</h3><p>选择初稿和修订稿的文件夹，忽略最外层目录名。同路径先比较长度，等长时逐字节核对。仅在两侧各有唯一一个非空候选且内容相同时标记疑似移动，不能据此推断移动历史。</p><h3>选择交付范围</h3><p>补交包只放经选择的新增、修改和移位的新版文件。完整合并默认保留仅旧文件，改动项保留两版，旧件自动加“ (旧版)”后缀。两种模式的选择独立。下载前可逐项核对结果。</p><h3>使用限制</h3><p>每侧最多 5,000 个文件，每个 ZIP 最多 512 MiB 正文。仅收录文件。遇到不兼容路径会提示调整。若扫描后修改了源文件，请重新选择目录。CSV 记录全部比对结果，不含文件正文。</p><p>电脑文件只在此页处理。浏览器可能将授权提示写作“上传”。清空或刷新后需重新选择文件夹。</p></div>');
 if(controller||job10)return;
 if(b.hasAttribute('data-show9')){
  const r=rows[+b.dataset.show9];dialog(r.key,'');diffAbort=new AbortController();
  try{await showDiff9(find('#d9Diff'),r,diffAbort.signal)}catch(e){if(modal9.open)find('#d9Diff').textContent=e.message}return
 }
 if(k==='left'||k==='right')return find('#c9'+k).click();
 if(k==='clear'){if(!promptReset())return;inputs={left:null,right:null};reset();sources();empty();return}
 if(k==='sample'){if(!promptReset())return;reset();inputs=exampleFolders9();return compare()}
 if(k==='swap'){if(!promptReset())return;reset();[inputs.left,inputs.right]=[inputs.right,inputs.left];return compare()}
 if(k==='csv')return csv();
 if(k==='zip')return review();
 if(k==='build'&&confirming){
  modal9.close();const name=mode==='delta'?'补交包.zip':'完整合并.zip';
  return task('准备导出',async options=>{const blob=await Archive9.build(plan,options);options.signal.throwIfAborted();save(blob,name);msg('已生成 '+name+'，共 '+plan.length+' 个文件。')})
 }
 if(k==='delta'||k==='full')mode=k;
 else if(k==='undo')map().clear();
 else if(k==='prev'||k==='next')page+=k==='prev'?-1:1;
 else if(b.hasAttribute('data-filter9')){filter=b.dataset.filter9;page=0}
 else return;
 draw()
});
root.addEventListener('keydown',e=>{if(modal9.open)e.stopPropagation()});

// 分开保存接收材料和发送材料。跨页复用已读目录，用户的 ZIP 选择不随页签切换重置。
let tab10='compare',job10=null,sent10=null,sendNote10='';
let rx10={},focus10=-1,show10='all',page10=0;
const sizes10=n=>n.toLocaleString('zh-CN')+' B';
const unit10=n=>n>=1048576?(n/1048576).toFixed(2)+' MiB':n>=10240?(n/1024).toFixed(1)+' KiB':sizes10(n);
const total10=t=>t.reduce((n,f)=>n+f[1],0);
const ubtn=(k,t,i='',style='')=>`<button type="button" data-u10="${k}" class="${style}">${i?svg(i):''}${t}</button>`;
icons.into='M4 15v5h16v-5M12 15V3M7 8l5-5 5 5';
icons.cells='M3 4h7v7H3zM14 4h7v7h-7zM3 15h7v5H3zM14 15h7v5h-7z';
icons.bundle='M12 2 3 7v10l9 5 9-5V7ZM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5';
icons.next='M4 12h16m-7-7 7 7-7 7';
const nav10=document.createElement('nav');nav10.className='u10tabs';nav10.setAttribute('aria-label','目录工具');
nav10.innerHTML=ubtn('compare','对比文件','diff')+ubtn('send','制作更新包','into')+ubtn('receive','接收更新包','save');
root.prepend(nav10);
const rxHost10=document.createElement('div');
rxHost10.innerHTML=`<div class="c9top"><span>${svg('lock')}只读检查，另存为新的 ZIP</span><div>${ubtn('sample','载入示例','play')}${ubtn('clear','清空','cross')}${btn('help','说明','tip')}</div></div>
<div class="c9inputs u10pick"><div data-slot="base" data-recv="base"></div><span class="u10join">+</span><div data-slot="patch" data-recv="patch"></div></div>
<input id="u10base" type="file" webkitdirectory multiple hidden><input id="u10patch" type="file" accept=".fupd" hidden><section id="u10rx"></section>`;
rxHost10.hidden=true;panel.after(rxHost10);
const rxBox10=find('#u10rx'),normal10=[find('.c9top'),find('.c9inputs'),box,panel];
function lock10(){
 const busy=!!(controller||job10);
 for(const el of nav10.querySelectorAll('button'))el.disabled=busy;
 for(const el of root.querySelectorAll('.c9top button,.c9inputs button'))if(busy||el.dataset.c9!=='swap')el.disabled=busy;
}
function switch10(tab){
 if(job10||controller)return;
 const entering=tab!==tab10;tab10=tab;
 for(const b of nav10.children)b.setAttribute('aria-pressed',b.dataset.u10===tab);
 rxHost10.hidden=tab!=='receive';
 for(const n of normal10)if(n!==box)n.hidden=tab==='receive';
 if(entering){focus10=-1;page10=0;show10='all';msg()}
 if(tab==='receive'){panel.replaceChildren();rxView10();return}
 rxBox10.replaceChildren();
 sources();if(rows)results();else empty()
}
function rxSources10(){
 for(const k of ['base','patch']){
  const base=k==='base',obj=rx10[k],zone=find('[data-recv='+k+']');
  const title=obj?.name||(base?'选择原始旧版':'选择 .fupd 文件');
  zone.classList.toggle('ready',!!obj);
  zone.innerHTML=`<div class="c9icon">${svg(base?'folder':'bundle')}</div><div class="c9slot"><small>${base?'接收方的旧版目录':'收到的更新包'}</small><strong title="${esc(title)}">${esc(title)}</strong><small>${obj?(base?obj.items.length+' 个文件　'+unit10(sizes(obj.items)):sizes10(obj.size)):base?'支持拖入文件夹':'可直接拖入'}</small></div>${ubtn(k,obj?'更换':base?'选择文件夹':'选择更新包','','c9b')}`;
 }
}
function notice10(s,bad=false){
 return s?`<div class="u10msg ${bad?'u10bad':''}" role="${bad?'alert':'status'}" ${bad?'id="u10error"':''}>${esc(s)}</div>`:''
}
async function run10(phase,fn){
 if(job10||controller)return;
 const out=tab10==='receive'?rxBox10:panel;
 const signal=(job10=new AbortController()).signal;
 lock10();msg();sendNote10='';rx10.error='';rx10.note='';
 out.innerHTML=`<div class="c9blank"><h2></h2><progress max="1"></progress><span></span>${ubtn('cancel','取消','','c9b')}</div>`;
 const progress=({phase,done,total})=>{
  const prog=out.querySelector('progress');if(!prog||signal.aborted)return;
  out.querySelector('h2').textContent=phase;
  if(total>0){prog.value=done/total;out.querySelector('span').textContent=Math.round(100*done/total)+'%'}
 };
 progress({phase});
 try{await fn({signal,progress})}
 catch(e){
  const s=signal.aborted?'已取消。源文件保持不变。':e.name==='NotReadableError'?'文件不可读或已变更，请重新选择。':e.message||'未能完成核对，请重选文件。';
  if(tab10==='receive'){
   if(e.issues?.length){rx10.issues=e.issues;rx10.ok=false}
   if(signal.aborted)rx10.note=s;else rx10.error=s
  }else msg(s,!signal.aborted)
 }finally{job10=null;lock10();switch10(tab10)}
}
// 仅按本次核对的完整目录生成更新包。现有补交、合并方式仍使用各自的选择。
function intro10(send){
 const ready=send?!!rows:!!(rx10.patch&&rx10.base);
 return `<div class="u10intro">
 <div><h2>${send?'只传变化的块，保留新版目录结构':'用原始旧版还原完整目录'}</h2>
 <p>${send?'选择两个完整目录，按 64 KiB 分块比对。接收方需要相同的旧版，才能用更新包还原所有新版文件。':'先选更新包可以查看所需旧版和目标文件。两份材料都选好后，系统自动检查旧版是否匹配。'}</p>
 <div class="u10actions">${ready?(send?ubtn('create','计算更新包','cells','c9primary'):ubtn('retry','重新核对','check','c9primary')):send?btn('sample','载入课程样例','play','c9primary'):ubtn('sample','试用课程样例','play','c9primary')}</div>
 <small>${send?'会包含两版路径和全部新版内容所需的差异，忽略对比页的筛选和跳过项。':'只处理可信来源的更新包。校验可以发现文件不一致，无法证明发送者身份。'}</small></div>
 <div class="u10example"><strong>分块示意</strong><div class="u10strip"><span>旧版</span><i>A</i><i>B</i><i>C</i><i>D</i></div><div class="u10strip"><span>新版</span><i>A</i><i class="u10new">E</i><i>C</i><i>D</i></div>
 <small>只需发送 E 块和清单，其他三块从旧版读取。</small></div></div>
 <div class="u10limits">每侧最多 5,000 个文件、512 MiB 正文。仅恢复路径及文件内容，空目录、权限与时间戳不随包传递。</div>`
}
// 试验使用与 Python 校核程序相同的可复现数据，三种变化都从相同的文件出发。
function lab10(which){
 const original=new Uint8Array(2097152);
 let x=2026;
 for(let i=0;i<original.length;i++){
  x=(Math.imul(x,1664525)+1013904223)>>>0;original[i]=x>>>24;
 }
 const next=original.slice();
 if(which==='one')next[1048608]^=1;
 function folder(name,path,pieces){
  return {sample:true,name,items:[{path,file:new File(pieces,'轨迹.bin',{lastModified:1704067200000})}]}
 }
 return {left:folder('原始轨迹','轨迹.bin',[original]),right:Object.assign(folder(
  {one:'修改一个字节',move:'仅移动文件',shift:'开头插入一字节'}[which],
  which==='move'?'归档/轨迹.bin':'轨迹.bin',which==='shift'?['X',original]:[next]),{experiment:which})}
}
function experiments10(){
 const active=inputs.right?.experiment;
 const pick=(key,t)=>`<button type="button" data-exp10="${key}" aria-pressed="${key===active}">${t}</button>`;
 return `<div class="u10lab"><strong>${svg('cells')} 2 MiB 分块实验</strong><div>${pick('one','改一字节')+pick('move','移动文件')+pick('shift','开头插入')}</div><small>${({one:'第 17 块内偏移 32 的字节改变',move:'只更换相对路径，复用全部 32 块',shift:'首字节插入 X，后续分块边界错开'})[active]||'使用独立样例，选择变化方式即可计算'}</small></div>`
}
function sendView10(){
 panel.innerHTML=(inputs.left&&!inputs.left.sample||inputs.right&&!inputs.right.sample?"":experiments10())+notice10(sendNote10)+(sent10?report10(sent10.manifest,sent10.blob,true):intro10(true));grid10()
}
function issues10(){
 const all=rx10.issues||[];
 if(!all.length)return '';
 return `<div class="u10alert" id="u10issues" role="alert"><h3>旧版有 ${all.length} 处不符，已停止还原</h3><p>请使用发送方制作更新包时的原始目录。若手头只有改过的版本，请向对方索取新版 ZIP。</p>
 <div class="u10ilist">${all.map(x=>`<div><b>${({extra:'本地多出',missing:'本地缺少',changed:'内容不同'})[x.kind]}</b><span>${esc(x.path)}</span></div>`).join('')}</div></div>`
}
function rxView10(){
 rxSources10();
 rxBox10.innerHTML=notice10(rx10.error,true)+notice10(rx10.note)+issues10()+(rx10.manifest?report10(rx10.manifest,rx10.patch,false):intro10(false));grid10();
}
function list10(m){
 const base=new Map(m.base.map(a=>[a[0],a])),target=new Set(m.target.map(a=>a[0])),seen=new Map(),old=new Map();
 for(const [path,n,hs] of m.base)hs.forEach((h,j)=>{if(!old.has(h))old.set(h,{path,j})});
 const info=m.target.map(([path,n,hs])=>{
  let bytes=0,kept=0;
  const parts=hs.map((h,j)=>{
   const ref=old.get(h)||seen.get(h),size=Math.min(65536,n-j*65536);
   if(!ref){seen.set(h,{path,j});bytes+=size}else if(old.has(h))kept+=size;
   return {ref,size,type:!ref?'add':old.has(h)?'old':'copy',h}
  });
  const before=base.get(path),state=!before?'新增':before[1]===n&&before[2].every((h,i)=>h===hs[i])?'相同':'修改';
  return {path,n,parts,bytes,kept,state}
 });
 return info.concat(m.base.filter(a=>!target.has(a[0])).map(([path,n])=>({path,n,state:'仅旧版',parts:[],bytes:0,kept:0})))
}
const type10={add:'随包发送',old:'从旧版读取',copy:'包内重复'};
function detail10(f){
 if(!f)return '';
 const title=`<div class="u10focus"><b>${esc(f.path)}</b><small>${sizes10(f.n)} · ${f.state}</small></div>`;
 if(!f.parts.length)return title+`<p class="u10hint">${f.state==='仅旧版'?'这个路径不写入新版 ZIP。旧目录中的文件仍保留在原处。':'空文件保留路径，无需数据块。'}</p>`;
 const selected=Math.max(0,f.parts.findIndex(p=>p.type==='add'));
 const grid=f.parts.map((part,j)=>`<button type="button" data-block10="${j}" class="u10_${part.type}" aria-pressed="${j===selected}" aria-label="第 ${j+1} 块，${type10[part.type]}">${j+1}</button>`).join('');
 return title+`<div class="u10legend"><span>旧版复用</span><span>随包发送</span><span>包内重复</span></div><div class="u10grid">${grid}</div><div class="u10where" aria-live="polite">${block10(f,selected)}</div>`
}
function block10(f,j){
 const part=f.parts[j],r=part.ref;
 return `<b>第 ${j+1} 块　${type10[part.type]}</b><div>字节 ${j*65536} – ${j*65536+part.size-1}${r?'　来自 '+esc(r.path)+' 的第 '+(r.j+1)+' 块':''}</div><small title="${part.h}">SHA-256　${part.h.slice(0,16)}…</small>`
}
let current10=[];
function report10(m,blob,sender){
 const files=current10=list10(m),all=total10(m.target),added=total10(m.add),kept=files.reduce((t,f)=>t+f.kept,0);
 const bytesZip=22+m.target.reduce((n,[p,b])=>n+76+2*new TextEncoder().encode(p).length+b,0);
 const extra=bytesZip-blob.size;
 const caution=m.target.some(a=>advice(a[0]))||m.base.some(a=>advice(a[0]));
 const msg=extra>0?'比新版 ZIP 少 '+sizes10(extra)+'，节省 '+(extra*100/bytesZip).toFixed(2)+'%':extra<0?'更新包比新版 ZIP 大 '+sizes10(-extra)+'，建议直接发送新版 ZIP':'两种文件大小相同，可直接发送新版 ZIP';
 const head=sender?'更新包已就绪':rx10.ok?'旧版与更新包匹配':rx10.base?'请更换旧版或重新核对':'还需选择旧版目录';
 const hint=sender?'接收方有相同旧版时可下载更新包。直接发送完整材料请选新版 ZIP。':rx10.ok?'导出时将再次核对两份材料。新版 ZIP 只包含目标路径。':'请选择制作更新包时的旧版，共 '+m.base.length+' 个文件、'+sizes10(total10(m.base))+'。';
 const actions=sender?ubtn('try','试还原','check')+ubtn('exact','新版 ZIP','save',extra<=0?'c9primary':'c9b')+ubtn('download','下载更新包','save',extra>0?'c9primary':'c9b'):
 rx10.ok?ubtn('restore','导出新版 ZIP','save','c9primary'):ubtn(rx10.base?'retry':'base',rx10.base?'重新核对':'选择旧版目录','folder','c9b');
 const facts=`<div class="u10facts">
 <div><small>新版正文 · ${m.target.length} 个文件</small><strong>${sizes10(all)}</strong></div>
 <div><small>旧版复用 · ${files.reduce((n,f)=>n+f.parts.filter(p=>p.type==='old').length,0)} 块</small><strong>${sizes10(kept)}</strong></div>
 <div><small>新增数据 · ${m.add.length} 块</small><strong>${sizes10(added)}</strong></div>
 <div><small>更新包 · 含清单与包头</small><strong>${sizes10(blob.size)}</strong></div></div>`;
 const notice=(caution?'含需复核的路径。请检查密钥、临时文件和私人资料。':'')+(sender&&changed()?' 本页包括完整新版。对比页中的“跳过”选择仅用于补交包和完整合并。':'');
 return `<section class="u10result">
 <div class="u10bar"><div><h2>${head}</h2><p>${hint}</p></div><div class="u10actions">${actions}</div></div>
 ${facts}
 <div class="u10cost">${svg('tip')}<span>${msg}。包头与清单 ${sizes10(blob.size-added)}。${all-kept-added>0?'包内重复块另省 '+sizes10(all-kept-added)+'。':''}${sender?'打包范围为完整新版。':'还原不会改动旧目录。'}</span></div></section>
 ${notice10(notice,!!notice).replace('id="u10error"','')}
 <div class="u10split ${files.length===1&&!caution?'solo10':''}"><section id="u10list"></section><section id="u10detail"></section></div>
 <div class="u10limits">${sender?'更新包中含有两版的全部相对路径和块摘要，未加密。请先复核再分享。':'请核对发送方和清单。摘要只用于检查一致性，不验证来源。'}　只还原文件路径和内容，不含空目录、时间戳与权限。</div>`
}
function grid10(reset=false){
 const host=(tab10==='receive'?rxBox10:panel),list=host.querySelector('#u10list'),detail=host.querySelector('#u10detail');
 if(!list||host.hidden)return;
 const files=current10,group=files.map((f,i)=>i).filter(i=>show10==='all'||(show10==='diff'&&files[i].state!=='相同')||(show10==='verify'&&advice(files[i].path)));
 const pages=Math.max(1,Math.ceil(group.length/50));page10=Math.min(pages-1,page10);
 const ids=group.slice(50*page10,50*page10+50);
 if(reset||!ids.includes(focus10))focus10=ids.reduce((x,i)=>x===-1||(files[i].state!=='仅旧版'&&(files[x].state==='仅旧版'||files[x].n<files[i].n))?i:x,-1);
 const button=(key,t)=>`<button type="button" data-view10="${key}" aria-pressed="${show10===key}">${t}</button>`;
 list.innerHTML=`<div class="u10view">${button('all','新旧路径')+button('diff','有变动')+(files.some(f=>advice(f.path))?button('verify','需复核'):'')}<small>${group.length} 项</small></div>
 <div class="u10lines">${ids.map(i=>{
 const f=files[i];
 return `<button type="button" class="u10line" data-file10="${i}" aria-pressed="${focus10===i}">
 <span class="c9type ${({'修改':'edit','新增':'new','仅旧版':'old'})[f.state]||''}">${f.state}</span><span title="${esc(f.path)}">${esc(f.path)}</span><small>${f.state==='仅旧版'?'不写入':unit10(f.n)}</small></button>`
 }).join('')}</div>${pages>1?`<div class="u10pages">${ubtn('prev','上一页')}${page10+1} / ${pages}${ubtn('next','下一页')}</div>`:''}`;
 detail.innerHTML=detail10(files[focus10]);
 if(pages>1){list.querySelector('[data-u10=prev]').disabled=!page10;list.querySelector('[data-u10=next]').disabled=page10===pages-1}
 const initial=detail.querySelector('button[aria-pressed=true]');
 if(initial)initial.parentElement.scrollTop=Math.max(0,initial.offsetTop-initial.parentElement.clientHeight/2);
 const section=list.querySelector('.u10lines'),chosen=section.querySelector('[aria-pressed=true]');
 if(chosen)section.scrollTop=Math.max(0,chosen.offsetTop-section.clientHeight+chosen.offsetHeight);
}
async function inspect10(options){
 rx10.ok=false;rx10.issues=[];rx10.manifest=undefined;
 if(!rx10.patch)return;
 rx10.manifest=await Update10.inspect(rx10.patch,options);
 if(rx10.base){
  rx10.issues=await Update10.check(rx10.base.items,rx10.manifest,options);
  rx10.ok=!rx10.issues.length
 }
}
function pick10(k,value){
 if(job10||controller)return;
 page10=0;show10='all';focus10=-1;
 rx10[k]=value;rx10.ok=false;rxSources10();
 return run10('核对材料',inspect10)
}
for(const k of ['base','patch']){
 const el=find('#u10'+k),zone=find('[data-recv='+k+']');
 el.onchange=()=>{
  const fs=Array.from(el.files);el.value='';if(!fs.length||job10||controller)return;
  if(k==='patch')return pick10(k,fs[0]);
  if(fs.some(f=>!f.webkitRelativePath.includes('/'))){rx10.error='请用 Edge 或 Chrome 选择完整目录。';rx10.ok=false;rxView10();return}
  pick10(k,{name:fs[0].webkitRelativePath.split('/')[0],items:fs.map(file=>({file,path:file.webkitRelativePath.split('/').slice(1).join('/')}))})
 };
 zone.ondragover=e=>{e.preventDefault();zone.classList.add('over')};zone.ondragleave=()=>zone.classList.remove('over');
 zone.ondrop=async e=>{
  e.stopPropagation();e.preventDefault();zone.classList.remove('over');if(job10||controller)return;
  const a=Array.from(e.dataTransfer.items).filter(x=>x.kind==='file'),entry=a[0]?.webkitGetAsEntry?.(),f=a[0]?.getAsFile();
  rx10.ok=false;rx10.issues=[];rx10[k]=undefined;rxSources10();if(k==='patch')rx10.manifest=undefined;
  await run10('读取材料',async options=>{
   if(a.length!==1||k==='patch'&&(!f||entry?.isDirectory))throw Error(k==='patch'?'请拖入单个 .fupd 更新包。':'请拖入单个旧版文件夹。');
   rx10[k]=k==='patch'?f:await dropped(entry,options.signal);
   focus10=-1;page10=0;show10='all';await inspect10(options)
  })
 }
}
root.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;
 const k=b.dataset.u10;
 if(k==='cancel'){job10?.abort();return}
 if(job10||controller)return;
 if(['compare','send','receive'].includes(k))return switch10(k);
 if(k==='prev'||k==='next'||b.hasAttribute('data-view10')){
  if(k==='prev')page10--;else if(k==='next')page10++;else{page10=0;show10=b.dataset.view10}
  return grid10(true)
 }
 if(b.hasAttribute('data-file10')){
  focus10=+b.dataset.file10;
  for(const item of b.parentElement.children)item.setAttribute('aria-pressed',item===b);
  const dt=b.closest('.u10split').querySelector('#u10detail');dt.innerHTML=detail10(current10[focus10]);
  const initial=dt.querySelector('button[aria-pressed=true]');
  if(initial)initial.parentElement.scrollTop=Math.max(0,initial.offsetTop-initial.parentElement.clientHeight/2);
  return
 }
 if(b.hasAttribute('data-block10')){
  b.parentElement.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
  b.setAttribute('aria-pressed','true');
  b.closest('#u10detail').querySelector('.u10where').innerHTML=block10(current10[focus10],+b.dataset.block10);return
 }
 if(k==='base'||k==='patch')return find('#u10'+k).click();
 if(k==='clear'){rx10={};current10=[];rxView10();return}
 if(b.dataset.exp10){
  if(!promptReset())return;
  reset();inputs=lab10(b.dataset.exp10);sources();focus10=-1;page10=0;show10='all';
  return run10('计算分块实验',async options=>{
   rows=await Folder9.scan(inputs.left.items,inputs.right.items,options);
   sent10=await Update10.create(inputs.left.items,inputs.right.items,options)
  })
 }
 if(k==='create'&&rows){
  return run10('检查所有新版文件',async options=>{
   sent10=await Update10.create(inputs.left.items,inputs.right.items,options);
   focus10=-1;page10=0;show10='all';
  })
 }
 if(k==='try'||k==='sample'){
  switch10('receive');rx10={};rxSources10();focus10=-1;page10=0;show10='all';
  return run10('准备还原',async options=>{
   const src=k==='sample'?exampleFolders9():inputs;
   const pack=k==='sample'?await Update10.create(src.left.items,src.right.items,options):sent10;
   rx10.base=src.left;rx10.patch=new File([pack.blob],'目录更新.fupd');
   await inspect10(options)
  })
 }
 if(k==='retry')return run10('核对旧版',inspect10);
 if(k==='download'&&sent10){
  save(sent10.blob,'目录更新.fupd');sendNote10='已生成更新包。对方可在“接收更新包”中选择原始旧版和刚下载的文件。';sendView10();return
 }
 if(k==='exact'||k==='restore'&&rx10.ok){
  const receiver=k==='restore',base=receiver?rx10.base:inputs.left,patch=receiver?rx10.patch:sent10.blob;
  return run10('重新核对并生成新版 ZIP',async options=>{
   if(receiver)rx10.ok=false;
   const fixed=await Update10.restore(base.items,patch,options);
   const zip=await Archive9.build(fixed.items,options);options.signal.throwIfAborted();
   save(zip,'新版目录.zip');
   const note='已生成新版目录.zip，包含 '+fixed.items.length+' 个文件。请解压到新的空文件夹。';
   if(receiver){rx10.ok=true;rx10.note=note}else sendNote10=note
  })
 }
});
nav10.children[0].setAttribute('aria-pressed','true');



sources();empty();
return {mount(host){if(root.parentElement!==host)host.replaceChildren(root)},cancel};
})();
