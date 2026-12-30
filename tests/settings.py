"""Offline smoke test of the built settings page using a volatile host."""
from pathlib import Path
import json, subprocess, tempfile
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parents[1]
host="""import {harness} from './tests/product-host.mjs'
import{createInterface} from 'node:readline'
const h=await harness()
for await(const line of createInterface({input:process.stdin})){
 const {action,args}=JSON.parse(line)
 try{console.log(JSON.stringify({ok:true,result:await h.lib.dispatch(action,args)}))}
 catch(e){if(e.code!=='PROMPT_RULES_VALIDATION')console.error(e);console.log(JSON.stringify({ok:false,error:{code:e.code}}))}
}
await h.close()"""
html="""<!doctype html><meta charset=utf-8><style>body{margin:20px auto;max-width:1024px}</style>
<div id="box"></div><script>
window.__ModuleLoader__={load({factory}){
 let effect
 const React={createElement(){},useRef(){return {current:document.getElementById("box")}},useEffect(f){effect=f}}
 factory(()=>React).apply({slots:{inject(k,f){f()},register(spec,App){App();effect()}}})
}}
</script><script src="/client.js"></script>"""
with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
    b=pw.chromium.launch(channel='msedge',headless=True,args=['--disable-background-networking'])
    proc=subprocess.Popen(['node','--input-type=module','-e',host],cwd=base,encoding='utf-8',stdin=subprocess.PIPE,stdout=subprocess.PIPE)
    p=b.new_page(viewport={'width':1090,'height':820})
    p.set_default_timeout(3500)
    errors=[]
    p.on('pageerror',lambda e: (errors.append(str(e)),print(e)))
    def route(r):
        if r.request.url=='http://localhost/':
            return r.fulfill(content_type='text/html;charset=utf-8',body=html)
        if r.request.url=='http://localhost/client.js':
            return r.fulfill(content_type='text/javascript;charset=utf-8',path=base/'client.js')
        if r.request.url.endswith('/dsh-prompt-rules/api'):
            print(r.request.post_data_json['action'],end=' ',flush=True)
            proc.stdin.write(r.request.post_data+'\n');proc.stdin.flush()
            return r.fulfill(content_type='application/json',body=proc.stdout.readline())
        r.abort()
    p.route('**/*',route)
    def a(key):return p.locator(f'[data-act="{key}"]:visible').first
    def click(k):a(k).click()
    def wait():p.wait_for_timeout(425)
    def text(t):p.get_by_text(t,exact=False).first.wait_for()
    def save(name,value):
        p.locator('.rp-name').fill(name);p.locator('.rp-copy').fill(value);click('commit');wait()
    try:
        p.goto('http://localhost/')
        text('暂无规则')
        click('newgroup')
        p.locator('[data-input=gName]').fill("格式约定")
        click('groupOK');click('add')
        save('标题 <span>','一行说明')
        click('scope');p.locator('[data-ch=scopeKind][value="1"]').check()
        p.locator('[data-ch="ws:0"]').check();click('scopeOK')
        click('priority');click('rank:0');click('commit');wait()
        p.locator('.rp-copy').fill('草稿内容');wait();p.reload()
        p.locator('.rp-copy').wait_for()
        assert p.locator('.rp-copy').input_value()=='草稿内容'
        click('preview');click('space');click('useSpace:0')
        text('预计追加 1 条');click('view:1');text('草稿内容')
        click('view:2');text('＋ 草稿')
        click('mode');click('useMode:1');text('聊天模式保留宿主')
        click('back');click('commit');wait()
        click('files');p.locator('[data-ch="exportType"]').select_option("2")
        with p.expect_download() as event:click('exportNow')
        file=Path(tmp)/'rules.json';event.value.save_as(file)
        data=json.loads(file.read_text(encoding='utf8'))
        assert data['rs'][0]['t']=='草稿内容' and data['rs'][0]['w']==['w1']
        assert data['rs'][0]['p']==0 and data['rs'][0]['g']!=3
        click('history');click('histTab:1');click('restorePlan');click('yes');wait()
        assert p.locator('.rp-copy').input_value()=='一行说明'
        def upload():
            click('files');click('ioTab:0');p.locator('[data-ch=importFile]').set_input_files(file)
            a('readFile').wait_for()
        upload();click('readFile');click('chooseConflict:2');click('nextConflict');click('applyImport');wait()
        assert p.locator('.rp-item').count()==2
        upload();p.locator('[data-ch=merge][value="1"]').check();click('readFile');click('applyImport');wait()
        p.reload();p.locator('.rp-copy').wait_for();assert p.locator('.rp-copy').input_value()=='草稿内容' and p.locator('.rp-item').count()==1
        click('files');click('ioTab:0');a('beforeRestore').wait_for();click('close')
        click('health');click('healthTab:1');text('暂无异常记录');click('close')
        # Partial restore with a distinct ID must not associate unrelated history.
        data.pop('history',None)
        data['rs'][0].update(uid='other',n='未匹配',w=['old'],t='测试文本')
        data['workspaceNames']=[['old','<em>已移除</em>']]
        file.write_text(json.dumps(data),encoding='utf8')
        upload();p.locator('[data-ch=merge][value="1"]').check();click('readFile')
        assert p.locator('.rp-box em').count()==0
        click('scan');click('applyImport');wait();text('所有关联工作区均已失效')
        click('scope');click('remap:0');click('mapOK');click('scopeOK')
        wait();p.reload();p.locator('.rp-copy').wait_for()
        assert p.locator('.rp-copy').input_value()=='测试文本'
        assert '工作区甲' in a('scope').inner_text()
        click('history');click('histTab:2');text('已删除规则');click('close')
        file.write_text('{"broken":true}',encoding='utf8')
        click('files');click('ioTab:0');p.locator('[data-ch=importFile]').set_input_files(file)
        text('无法导入');click('close')
        assert p.locator('.rp-copy').input_value()=='测试文本'
        p.set_viewport_size({'width':564,'height':800})
        assert p.locator('.rp-nav').bounding_box()['x'] < p.locator('.rp-main').bounding_box()['x']
        assert p.locator('#pr-design').evaluate('e=>e.scrollWidth<=e.clientWidth+2')
        p.set_viewport_size({'width':520,'height':800})
        assert p.locator('#pr-design').evaluate('e=>e.scrollWidth<=e.clientWidth+2')
        assert not errors,errors
        print('OK')
    except:
        print(p.locator('body').inner_text()[:490])
        raise
    finally:
        proc.stdin.close();proc.wait(timeout=5);b.close()
