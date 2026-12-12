/**
 * read_dom.js — 从 --dump-dom 结果里提取测试结论
 * 用法: node read_dom.js [dom文件路径，默认 dom.txt]
 */
const fs = require('fs');

const file = process.argv[2] || 'dom.txt';
const s = fs.readFileSync(file, 'utf8');
const m = s.match(/<pre id="testlog"[^>]*>([\s\S]*?)<\/pre>/);

if (m) {
  console.log(m[1].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'));
} else {
  const t = s.match(/<title>([^<]*)<\/title>/);
  console.log('NO TESTLOG');
  console.log('title:', t ? t[1] : '(none)');
  console.log('html length:', s.length);
  console.log('lamps:', (s.match(/class="lamp/g) || []).length);
  console.log('bets:', (s.match(/class="bet"/g) || []).length);
}
