// CommonJS 兼容 loader（供 ESM 测试与脚本用）
const fs = require('fs');
function loadGlobal(file, names) {
  const src = 'const window = { GAME_DATA: {} };\n' + fs.readFileSync(file, 'utf8');
  const ret = names.map(n => `${n}: (typeof ${n} !== 'undefined' ? ${n} : undefined)`).join(', ');
  const fn = new Function(src + ';\nreturn {' + ret + '};');
  return fn();
}
module.exports = { loadGlobal };
