/* gen_poster.js —— 海报生成 CLI（边界约定见 docs/tools.md）
 * 复用网站同一套绘制代码：无头浏览器加载 index.html，走真实「生成海报方案」管线取 SVG。
 * 退出码：0 成功 / 2 拒绝 / 1 异常；每次调用追加记录到 产出/调用记录.jsonl
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUTDIR = path.join(ROOT, '产出');
const REC = path.join(OUTDIR, '调用记录.jsonl');
const INDEX = 'file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/');
const EDGE = process.env.EDGE || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

const ALLOWED = {
  scene: ['club'],
  ratio: ['9:16', '3:4', '1:1', '4:3', '16:9'],
  style: ['saul-bass', 'negative-space', 'swiss-grid', 'bauhaus', 'guochao', 'vaporwave', 'press', 'journal', 'academy', 'neon', 'watercolor', 'collage', 'concept', 'geo-future'],
};

function args(argv) {
  const m = {}; let k = null;
  for (const a of argv) { if (a.startsWith('--')) { k = a.slice(2); m[k] = ''; } else if (k) { m[k] = (m[k] ? m[k] + ' ' : '') + a; k = null; } }
  return m;
}
function record(params, result) {
  const line = JSON.stringify({ time: new Date().toLocaleString('zh-CN'), tool: 'gen_poster', params, result });
  fs.mkdirSync(OUTDIR, { recursive: true });
  fs.appendFileSync(REC, line + '\n', 'utf8');
  console.log('[记录] ' + line);
}
function deny(reason, params) { console.error('拒绝：' + reason); record(params, 'denied:' + reason); process.exit(2); }

const a = args(process.argv.slice(2));
const KNOWN = ['scene', 'style', 'ratio', 'title', 'time', 'place', 'slogan', 'target', 'out', 'list'];
const unknown = Object.keys(a).filter((k) => !KNOWN.includes(k));
const brief = { scene: a.scene || 'club', style: a.style || '', ratio: a.ratio || '', title: a.title || '', out: a.out || '', list: ('list' in a) };

if (unknown.length) deny('不支持的参数：' + unknown.join('、') + '（工具不接收输入文件路径等未知参数）', brief);

if ('list' in a) {
  console.log('场景: ' + ALLOWED.scene.join(', '));
  console.log('画幅: ' + ALLOWED.ratio.join(', '));
  console.log('风格: ' + ALLOWED.style.join(', '));
  record(brief, 'ok:--list');
  process.exit(0);
}

// ---- 边界校验（依据 docs/tools.md）----
const style = a.style || 'guochao', ratio = a.ratio || '9:16', scene = a.scene || 'club';
if (!ALLOWED.scene.includes(scene)) deny('场景不在登记范围（仅支持 club）', brief);
if (!ALLOWED.style.includes(style)) deny('风格不在登记范围', brief);
if (!ALLOWED.ratio.includes(ratio)) deny('画幅不在登记范围', brief);
const title = (a.title || '').trim();
if (!title) deny('标题不能为空', brief);
if ([...title].length > 30) deny(`标题超过 30 字（当前 ${[...title].length} 字）`, brief);
if (!a.out) deny('缺少 --out 输出路径', brief);
const outAbs = path.resolve(a.out);
if (!outAbs.startsWith(OUTDIR + path.sep) || !outAbs.toLowerCase().endsWith('.svg')) deny('输出路径越界（必须在 产出/ 目录内且为 .svg）', brief);

// ---- 生成（复用网站管线）----
(async () => {
  const browser = spawn(EDGE, ['--headless=new', '--remote-debugging-port=9233', `--user-data-dir=${process.env.TEMP}\\edge-gen-${Date.now()}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  try {
    await sleep(3000);
    const list = await (await fetch('http://localhost:9233/json/list')).json();
    const ws = new WebSocket(list.find(t => t.type === 'page').webSocketDebuggerUrl);
    let id = 0; const pending = new Map();
    ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
    await new Promise(r => (ws.onopen = r));
    const send = (method, params = {}) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
    const evalJs = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
      if (r.result && r.result.exceptionDetails) throw new Error('页面执行失败');
      return r.result.result.value; };
    await send('Page.enable');
    await send('Page.navigate', { url: INDEX }); await sleep(2500);
    const svg = await evalJs(`(function(){
      state.scene=${JSON.stringify(scene)}; state.style=${JSON.stringify(style)}; state.ratio=${JSON.stringify(ratio)};
      renderScenePick(); renderRatioRow();
      document.getElementById('in_title').value=${JSON.stringify(title)};
      document.getElementById('in_time').value=${JSON.stringify(a.time || '')};
      document.getElementById('in_place').value=${JSON.stringify(a.place || '')};
      document.getElementById('in_slogan').value=${JSON.stringify(a.slogan || '')};
      document.getElementById('in_target').value=${JSON.stringify(a.target || '')};
      document.getElementById('genBtn').click();
      return document.getElementById('posterSvg').innerHTML;
    })()`);
    fs.mkdirSync(OUTDIR, { recursive: true });
    fs.writeFileSync(outAbs, svg, 'utf8');
    const rel = path.relative(ROOT, outAbs);
    record(brief, 'ok:' + rel);
    console.log('已生成: ' + rel + ' (' + Math.round(svg.length / 1024) + ' KB)');
    ws.close(); browser.kill(); process.exit(0);
  } catch (e) {
    try { browser.kill(); } catch (_) {}
    console.error('运行异常: ' + e.message);
    record(brief, 'denied:运行异常');
    process.exit(1);
  }
})();
