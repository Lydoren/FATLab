"""在临时工作目录验证 Studio 的本机接口、试分配、撤销与持久化。请使用普通模式运行。"""
import subprocess, tempfile, pathlib, json, urllib.parse, http.client, time, socket

if not __debug__:
    raise RuntimeError("请关闭 Python 优化模式，确保执行全部断言")

here=pathlib.Path(__file__).resolve().parent
exe=here.parent/'Studio.exe'
def assertx(a,*args):
    if not a: raise AssertionError(args)
with tempfile.TemporaryDirectory(dir=here) as root:
    disk = pathlib.Path(root)/'vdisk.dat'
    p = None
    def start(*args):
        global p, host
        p=subprocess.Popen([exe,'--no-open',*args],cwd=root,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
        host=urllib.parse.urlsplit(p.stdout.readline().decode().strip()).netloc
        assertx(host.startswith('127.0.0.1:'),host)
    def req(get=None,headers=None,code=200,**fields):
        c=http.client.HTTPConnection(host,timeout=8)
        c.request('GET' if get else 'POST',get or '/api/action',None if get else urllib.parse.urlencode(fields),headers if headers is not None else {'X-VFS':'1','Content-Type':'application/x-www-form-urlencoded;charset=UTF-8','Origin':'http://'+host})
        r=c.getresponse()
        data=r.read()
        c.close()
        assertx(r.status==code,r.status,data)
        if code==200 and (not get or get.startswith('/api/')): return json.loads(data)
        return data
    def op(name,ok=True,**f):
        res=req(op=name,**f)
        assertx(res['ok']==ok,res)
        return res
    def cmd(s,ok=True): return op('cmd',line=s,ok=ok)
    def state(): return req('/api/state')
    try:
        start('--example')
        # 预连接不应引起可见停顿。
        c=socket.create_connection(('127.0.0.1',int(host.split(':')[-1])))
        t=time.perf_counter()
        assert req('/') and req('/?foo=bar')
        assertx(time.perf_counter()-t<4)
        st=state()
        c.close()
        assert st['mode']=='sandbox' and not st['canUndo']
        assert not disk.exists() and not (pathlib.Path(root)/'vdisk.lock').exists()
        print('example:',len(st['entries']),sum(len(e['blocks']) for e in st['entries']))
        a=op('preview',size='10')
        print('10 blocks: FIRST', a['first'], 'BEST', a['best'])
        assert a['first']==list(range(24,30))+list(range(94,98))
        assert a['best']==list(range(94,104))
        op('preview',size='999',ok=False)
        op('preview',size='256',ok=False)
        op('preview',size='-1',ok=False)
        assert state()==st
        assert req(headers={},op='quit',code=403)
        assert req(headers={'Host':'example.org','X-VFS':'1'},op='quit',code=403)
        assert req(headers={'Origin':'https://example.org','X-VFS':'1'},op='quit',code=403)
        # 拒绝不合规的请求时，即使表单稍后才到达，仍可读取拒绝状态和提示。
        split=http.client.HTTPConnection(host,timeout=5)
        try:
            split.putrequest('POST','/api/action')
            split.putheader('Content-Length','7')
            split.endheaders()
            time.sleep(0.01)
            split.send(b'op=quit')
            denial=split.getresponse()
            assert denial.status==403 and '仅接受本地' in denial.read().decode()
        finally:
            split.close()
        assert state()==st
        assert not cmd('EXIT',False)['ok']
        assert 'EXIT' not in cmd('HELP')['output']
        assert req('/foo',code=404)
        op('live')
        assert disk.exists() and not state()['entries']
        assert subprocess.run([exe, '--no-open'],cwd=root,timeout=5,capture_output=True).returncode!=0
        cmd('MD "日记 档"')
        cmd('CD "日记 档"')
        cmd('MK todo.txt 2')
        cmd('MD 子文件夹')
        cmd('CD 子文件夹')
        assert op('undo')['path']=='/日记 档'
        assert op('redo')['path']=='/日记 档/子文件夹'
        assert op('undo')['canRedo']
        assert cmd('DIR')['canRedo']
        assert cmd('DEL abc',False)['canRedo']
        text='你好，$ %&*\\\\ "小行星" + =\n🍓' * 12
        w=cmd('WRITE todo.txt "'+text.replace('"','""')+'"')
        assert w['entries'][-1]['text']==text
        assert not w['canRedo']
        cmd('APPEND todo.txt "新增"')
        op('undo')
        assert state()['entries'][-1]['text']==text
        before=disk.read_bytes()
        assert len(op('preview',size=0)['best'])==0
        assert before==disk.read_bytes()
        cmd('DEFRAG')
        assert state()['entries'][-1]['text']==text
        livebytes=disk.read_bytes()
        op('empty')
        # 从本地盘切到沙盒后，其他入口应能立即打开原盘。
        def check_released():
            child=subprocess.run([exe.parent/'FileSystem.exe'],cwd=root,timeout=5,
                                 input=b'CHECK\nEXIT\n',capture_output=True)
            assert child.returncode==0 and '一致性检查通过' in child.stdout.decode()
        check_released()
        disk.write_bytes(b'broken-image')
        op('live',ok=False)
        assert state()['mode']=='sandbox' and not state()['entries']
        disk.write_bytes(livebytes)
        check_released()
        for i in range(23): cmd('MK f%d 1'%i)
        for i in range(20): op('undo')
        assert not state()['canUndo']
        assert len(state()['entries'])==3
        op('undo',ok=False)
        op('example')
        assert state()['entries'][0]['name']=='项目资料'
        assert disk.read_bytes()==livebytes
        op('quit')
        assert p.wait(5)==0
        start()
        assert state()['mode']=='live'
        assert state()['entries'][-1]['name']=='todo.txt'
        assert state()['entries'][-1]['text']==text
        op('practiceImage',ok=False)
        op('quit')
        assert p.wait(5)==0
        # 以演练脚本相同参数启动。两份副本均从实际备份读取，核对四项恢复条件。
        start('--practice')
        initial=state()
        assert initial['practice'] and initial['mode']=='sandbox' and initial['path']=='/实验一'
        def files(v):return {e['name']:e for e in v['entries'] if not e['dir']}
        before=files(op('contents',image=op('practiceImage')['image']))
        assert len(before)==5 and state()==initial
        old=before['分配记录.txt']['text']
        sample=before['数据标本.bin']['hex']
        assert 'FIRST' in old and bytes.fromhex(sample)==bytes(range(256))+b'\0'
        after=files(op('import',count=2,name0='数据标本.bin',binary0=1,hex0=sample,
                       name1='分配记录 (2).txt',binary1=0,hex1=old.encode().hex()))
        assert len(after)==7 and after['数据标本.bin']['hex']==sample
        assert after['分配记录.txt']['text']==old.replace('FIRST','BEST')
        assert after['分配记录 (2).txt']['text']==old
        assert after['结论.txt']==files(initial)['结论.txt']
        assert files(op('undo'))==files(initial) and files(op('redo'))==after
        op('empty')
        op('practiceImage',ok=False)
        assert disk.read_bytes()==livebytes and not (pathlib.Path(root)/'vdisk.history').exists()
        op('quit')
        assert p.wait(5)==0
        print('HTTP validations OK')
    finally:
        if p and p.poll() is None:p.terminate();p.wait()
