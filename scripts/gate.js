/* 质量门禁：一条命令跑完 范围检查 → 密钥扫描 → 冒烟测试 → 契约测试
 * 运行：node scripts/gate.js
 * 任一失败即以非 0 退出并打印是哪一项、什么原因。
 * 依据：AGENTS.md 规则 4（完成定义）。
 */
const { spawnSync } = require('child_process');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');

const steps = [
  { name: '范围检查', cmd: 'node', args: ['scripts/check_scope.js'] },
  { name: '密钥扫描', cmd: 'node', args: ['scripts/check_secrets.js'] },
  { name: '冒烟测试', cmd: 'node', args: ['测试/冒烟.js'] },
  { name: '契约测试', cmd: 'node', args: ['测试/契约.js'] },
];

let fail = 0;
for (const s of steps) {
  console.log('== 门禁：' + s.name + ' ==');
  const r = spawnSync(s.cmd, s.args, { cwd: ROOT, encoding: 'utf8', timeout: 180000 });
  if (r.stdout) process.stdout.write(r.stdout);
  if (r.stderr && r.stderr.trim()) console.log(r.stderr.trim());
  console.log('退出码 ' + r.status);
  if (r.status !== 0) {
    fail++;
    console.log('!! 门禁未通过：' + s.name);
    break;
  }
}
console.log(fail === 0 ? '门禁通过：全部检查通过' : '门禁未通过：' + fail + ' 项失败');
process.exit(fail === 0 ? 0 : 1);
