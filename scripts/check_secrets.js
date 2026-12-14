/* 密钥扫描：对本次改动文件扫描密钥/口令/私钥等模式
 * 运行：node scripts/check_secrets.js
 * 依据：AGENTS.md 规则 3
 * 违反时以非 0 退出并打印原因。
 */
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');

const PATTERNS = [
  ['疑似密钥(sk-)', /sk-[A-Za-z0-9]{16,}/i],
  ['疑似API Key赋值', /api[_-]?key\s*[:=]\s*\S{4,}/i],
  ['疑似口令赋值', /(password|passwd|pwd)\s*[:=]\s*\S{4,}/i],
  ['疑似令牌赋值', /(token|secret)\s*[:=]\s*\S{4,}/i],
  ['疑似私钥', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['疑似AWS密钥', /AKIA[0-9A-Z]{16}/],
];
const SKIP = ['scripts/', '产出/'];
const SKIP_EXT = /\.(png|jpg|jpeg|gif|zip|svg|webp|ico|jsonl)$/i;

const norm = (p) => p.replace(/\\/g, '/');

function changedFiles() {
  let out;
  try {
    out = execFileSync('git', ['status', '--porcelain', '-z', '--untracked-files=all'], { cwd: ROOT, encoding: 'utf8' });
  } catch (e) {
    console.error('无法读取 git status：', e.message);
    process.exit(2);
  }
  const files = new Set();
  for (const it of out.split('\0')) {
    if (!it) continue;
    const p = norm((it.slice(3).split(' -> ').pop() || '').trim());
    if (p) files.add(p);
  }
  return [...files];
}

const files = changedFiles().filter((f) => !SKIP.some((s) => f.startsWith(s)));
const hits = [];
for (const f of files) {
  const full = path.join(ROOT, f);
  let st;
  try { st = fs.statSync(full); } catch (e) { continue; }
  if (st.isDirectory()) continue;
  if (SKIP_EXT.test(f)) continue;
  let text;
  try { text = fs.readFileSync(full, 'utf8'); } catch (e) { continue; }
  if (/\.env(\.|$)/.test(f)) { hits.push(f + ' 命中 环境变量文件(.env)'); continue; }
  for (const [name, re] of PATTERNS) {
    if (re.test(text)) { hits.push(f + ' 命中 ' + name); break; }
  }
}
if (hits.length) {
  console.log('拒绝：密钥扫描命中 →\n  ' + hits.join('\n  '));
  process.exit(1);
}
console.log('PASS 密钥扫描：' + files.length + ' 个改动文件无命中');
process.exit(0);
