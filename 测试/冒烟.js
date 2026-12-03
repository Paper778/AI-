/* 冒烟测试：主路径 1 条 + 失败路径 2 条
 * 运行：node 测试/冒烟.js   （自动确保本地服务器 8765 已启动）
 * 依据：docs/api.md 与第 2 次报告工作流程步骤 1/2/3/5
 */
const { spawn } = require('child_process');
const http = require('http');
const EDGE = process.env.EDGE || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const ROOT = require('path').resolve(__dirname, '..');
const URL = 'http://localhost:8765/index.html';
const T35 = '摄影社秋季招新啦欢迎各位新老同学踊跃报名参加一起拍照记录美好校园生活呀';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];

async function ensureServer() {
  const ok = await new Promise((res) => { http.get('http://localhost:8765/index.html', r => res(r.statusCode === 200)).on('error', () => res(false)); });
  if (!ok) {
    spawn('python', ['-m', 'http.server', '8765', '--directory', ROOT], { stdio: 'ignore', detached: true }).unref();
    await sleep(2000);
  }
}

async function run() {
  await ensureServer();
  const browser = spawn(EDGE, ['--headless=new', '--remote-debugging-port=9231', `--user-data-dir=${process.env.TEMP}\\edge-smoke-${Date.now()}`, '--no-first-run', '--window-size=1440,1000', 'about:blank'], { stdio: 'ignore' });
  await sleep(3000);
  const list = await (await fetch('http://localhost:9231/json/list')).json();
  const ws = new WebSocket(list.find(t => t.type === 'page').webSocketDebuggerUrl);
  const errors = [];
  let id = 0; const pending = new Map();
  ws.onmessage = (ev) => { const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') errors.push((m.params.exceptionDetails.exception || {}).description || m.params.exceptionDetails.text); };
  await new Promise(r => (ws.onopen = r));
  const send = (method, params = {}) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
  const evalJs = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    return (r.result && r.result.exceptionDetails) ? 'JS_ERR' : (r.result ? r.result.result.value : '?'); };
  await send('Runtime.enable'); await send('Page.enable');
  await send('Page.navigate', { url: URL }); await sleep(2500);

  const check = (name, pass, detail) => results.push([name, pass, detail]);

  // S1 主路径（第 2 次报告步骤 1→5）：启动完整 → 生成 → 文案正确 → 历史存档
  const s1a = await evalJs(`JSON.stringify({scene:document.querySelectorAll('#scenePick button').length,style:document.querySelectorAll('#stylePick button.style-card').length,ratio:document.querySelectorAll('#ratioRow button').length,fields:document.querySelectorAll('#formFields .field').length})`);
  const o = JSON.parse(s1a);
  check('S1a 启动完整（7场景/14风格/5画幅/5字段）', o.scene === 7 && o.style === 14 && o.ratio === 5 && o.fields === 5, s1a);
  const s1b = await evalJs(`(function(){
    document.getElementById('in_title').value='田径队招新';document.getElementById('in_title').dispatchEvent(new Event('input'));
    document.getElementById('in_time').value='10月15日 14:00';document.getElementById('in_place').value='体育馆一楼';
    document.getElementById('in_slogan').value='在田径场挥洒青春';document.getElementById('in_target').value='全体学生';
    document.getElementById('genBtn').click();
    const recs=JSON.parse(localStorage.getItem('mondo_poster_history_v1')||'[]');
    return JSON.stringify({title:document.getElementById('outTitle').textContent,body:document.getElementById('outBody').textContent.slice(0,20),badge:document.getElementById('histBadge').textContent,recCopy:recs[0]&&recs[0].copy?recs[0].copy.title:null});
  })()`);
  const b = JSON.parse(s1b);
  check('S1b 生成后文案正确并自动存历史', b.title === '田径队招新' && b.body.includes('【招新时间】') && b.badge === '1' && b.recCopy === '田径队招新', s1b);

  // S2 失败路径：空标题
  const s2 = await evalJs(`(function(){
    document.getElementById('resetBtn').click();
    document.getElementById('in_title').value='';document.getElementById('in_title').dispatchEvent(new Event('input'));
    document.getElementById('genBtn').click();
    return JSON.stringify({err:document.getElementById('errBox').textContent.trim(),poster:getComputedStyle(document.getElementById('posterSvg')).display,badge:document.getElementById('histBadge').textContent});
  })()`);
  const c = JSON.parse(s2);
  check('S2 空标题被拒绝且不进历史', c.err === '失败：标题不能为空，请填写后重试。' && c.poster === 'none' && c.badge === '1', s2);

  // S3 失败路径：35 字超长
  const s3 = await evalJs(`(function(){
    document.getElementById('in_title').value=${JSON.stringify(T35)};document.getElementById('in_title').dispatchEvent(new Event('input'));
    document.getElementById('genBtn').click();
    return JSON.stringify({err:document.getElementById('errBox').textContent.trim(),poster:getComputedStyle(document.getElementById('posterSvg')).display});
  })()`);
  const d = JSON.parse(s3);
  check('S3 超过 30 字被拒绝', d.err === '失败：标题不能超过 30 字（当前 35 字），请精简后重试。' && d.poster === 'none', s3);

  check('控制台无异常', errors.length === 0, errors.join(' | ') || '0 条');
  ws.close(); browser.kill();

  let fail = 0;
  for (const [name, pass, detail] of results) {
    console.log((pass ? 'PASS ' : 'FAIL ') + name + (pass ? '' : '  ← ' + String(detail).slice(0, 160)));
    if (!pass) fail++;
  }
  console.log(fail === 0 ? '冒烟测试：全部通过' : `冒烟测试：${fail} 条未通过`);
  process.exit(fail === 0 ? 0 : 1);
}
run().catch(e => { console.error('运行失败', e); process.exit(1); });
