/* 范围检查：本次改动文件必须落在允许清单，且不触碰禁止清单
 * 运行：node scripts/check_scope.js
 * 依据：AGENTS.md 规则 1 / 规则 2
 * 违反时以非 0 退出并打印原因。
 */
const { execFileSync } = require('child_process');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');

const ALLOW_FILES = ['index.html', 'README.md', 'CONTEXT.md', 'limitations.md', 'AGENTS.md', '.gitignore'];
const ALLOW_DIRS = ['docs/', '测试/', '工具/', '报告/', 'scripts/', '产出/', '图示/'];
const DENY_DIRS = ['.workbuddy/', '源码/', '许光寅/'];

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

function inDeny(f) {
  if (f === '.git' || f.startsWith('.git/')) return true;
  if (f === '.env' || f.startsWith('.env.')) return true;
  return DENY_DIRS.some((d) => f.startsWith(d));
}
function inAllow(f) {
  if (ALLOW_FILES.includes(f)) return true;
  return ALLOW_DIRS.some((d) => f.startsWith(d));
}

const files = changedFiles();
const denied = files.filter(inDeny);
const unknown = files.filter((f) => !inDeny(f) && !inAllow(f));

if (denied.length) {
  console.log('拒绝：禁止改动的路径 → ' + denied.join('、'));
  process.exit(1);
}
if (unknown.length) {
  console.log('拒绝：不在允许清单的路径 → ' + unknown.join('、') + '（见 AGENTS.md 规则1/规则2）');
  process.exit(1);
}
console.log('PASS 范围检查：' + (files.length ? files.length + ' 个改动文件' : '无改动') + '均在允许清单');
process.exit(0);
