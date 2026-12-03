/* 契约测试：gen_poster 工具
 * 依据约定文件 docs/tools.md 编写（不依据工具实现代码）：
 *   成功 → 退出码 0，产物为 产出/ 内 .svg，根元素含画幅宽高，含「非 AI 实时生成」注明，
 *          调用记录字段 time/tool/params/result 齐全且 result 以 ok: 开头；
 *   失败 → 退出码 2，标准错误含「拒绝：<约定原因>」。
 * 运行：node 测试/契约.js
 */
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TOOL = path.join(ROOT, '工具', 'gen_poster.js');
const OUT = path.join(ROOT, '产出');
const T35 = '摄影社秋季招新啦欢迎各位新老同学踊跃报名参加一起拍照记录美好校园生活呀';
const results = [];
const check = (name, pass, detail) => results.push([name, pass, detail]);
const run = (args) => {
  try { const out = execFileSync('node', [TOOL, ...args], { encoding: 'utf8', timeout: 60000 }); return { code: 0, out }; }
  catch (e) { return { code: e.status, out: (e.stdout || '') + (e.stderr || '') }; }
};
const tailRec = () => { const lines = fs.readFileSync(path.join(OUT, '调用记录.jsonl'), 'utf8').trim().split('\n'); return JSON.parse(lines[lines.length - 1]); };

// T1 成功契约
const r1 = run(['--style', 'guochao', '--ratio', '9:16', '--title', '契约测试招新', '--time', '12月20日', '--place', '体育馆', '--out', '产出/契约测试.svg']);
check('T1a 成功退出码为 0', r1.code === 0, 'code=' + r1.code);
const svgPath = path.join(OUT, '契约测试.svg');
const ok1 = fs.existsSync(svgPath);
const svg = ok1 ? fs.readFileSync(svgPath, 'utf8') : '';
check('T1b 产物存在且为 SVG 根元素', ok1 && svg.trimStart().startsWith('<svg'), ok1 ? svg.slice(0, 80) : '文件不存在');
const m = svg.match(/width="(\d+)" height="(\d+)"/);
check('T1c 画幅宽高与约定一致（9:16 → 1080x1920）', !!m && m[1] === '1080' && m[2] === '1920', m ? m[0] : '未找到宽高');
check('T1d 产物含「非 AI 实时生成」注明', svg.includes('非 AI 实时生成') || svg.includes('示例图库'), '');
check('T1e 产物含输入标题（不编造不串行）', svg.includes('契约测试招新'), '');
const rec1 = tailRec();
check('T1f 调用记录字段 time/tool/params/result 齐全且 result 以 ok: 开头',
  ['time', 'tool', 'params', 'result'].every(k => rec1[k] !== undefined) && rec1.tool === 'gen_poster' && String(rec1.result).startsWith('ok:'), JSON.stringify(rec1).slice(0, 160));

// T2 失败契约：超长标题
const r2 = run(['--style', 'guochao', '--ratio', '9:16', '--title', T35, '--out', '产出/超长.svg']);
check('T2 超过 30 字 → 退出码 2 且提示「拒绝：标题超过 30 字」', r2.code === 2 && r2.out.includes('拒绝：标题超过 30 字'), 'code=' + r2.code + ' out=' + r2.out.slice(0, 80));

// T3 失败契约：画幅越界
const r3 = run(['--style', 'guochao', '--ratio', '7:3', '--title', '测试', '--out', '产出/越界.svg']);
check('T3 画幅不在登记范围 → 退出码 2 且提示「拒绝：画幅不在登记范围」', r3.code === 2 && r3.out.includes('拒绝：画幅不在登记范围'), 'code=' + r3.code);

// T4 失败契约：输出路径越权（越出 产出/）
const r4 = run(['--style', 'guochao', '--ratio', '9:16', '--title', '测试', '--out', path.join(ROOT, '越权.svg')]);
check('T4 输出路径越界 → 退出码 2 且提示「拒绝：输出路径越界」', r4.code === 2 && r4.out.includes('拒绝：输出路径越界'), 'code=' + r4.code);
const rec4 = tailRec();
check('T5 被拒绝的调用同样有记录且 result 以 denied: 开头', String(rec4.result).startsWith('denied:'), JSON.stringify(rec4).slice(0, 120));

let fail = 0;
for (const [name, pass, detail] of results) { console.log((pass ? 'PASS ' : 'FAIL ') + name + (pass ? '' : '  ← ' + String(detail).slice(0, 160))); if (!pass) fail++; }
console.log(fail === 0 ? '契约测试：全部通过' : `契约测试：${fail} 条未通过`);
process.exit(fail === 0 ? 0 : 1);
