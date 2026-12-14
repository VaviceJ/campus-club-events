import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = fileURLToPath(new URL('../', import.meta.url));
const files = [];
for (const folder of ['src', 'scripts', 'tests', 'public', 'docs']) {
  const directory = join(root, folder);
  const entries = await readdir(directory, { recursive: true });
  files.push(...entries.filter(name => /\.(js|mjs|html|css|md)$/.test(name)).map(name => join(directory, name)));
}
files.push(join(root, 'README.md'), join(root, 'package.json'));

let failures = 0;
for (const file of files) {
  const text = await readFile(file, 'utf8');
  if (!text.endsWith('\n') || text.split(/\r?\n/).some(line => /[\t ]+$/.test(line))) {
    console.error(`格式问题（末尾换行或行尾空白）：${file}`);
    failures += 1;
  }
  if (/\.m?js$/.test(file)) {
    const result = spawnSync(process.execPath, ['--check', file], { stdio: 'inherit' });
    if (result.status !== 0) failures += 1;
  }
}
if (failures) process.exitCode = 1;
else console.log(`已检查 ${files.length} 个源文件，语法和基础格式通过。`);
