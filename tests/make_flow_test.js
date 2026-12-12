/**
 * make_flow_test.js — 完整旋转流程验证页生成器（跑真实一局，核对账目）
 * 用法: node make_flow_test.js
 *         然后: msedge --headless --virtual-time-budget=40000 --dump-dom arcade-slot/_flow_test.html > dom2.txt
 *               node read_dom.js dom2.txt
 */
const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, '..');
let html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
const js = fs.readFileSync(path.join(dir, 'game.js'), 'utf8');

const head = `<script>
window.__errs = [];
window.onerror = function(m, s, l, c){ window.__errs.push(m + ' @' + l + ':' + c); };
</script>
<script>
`;

const test = `
<script>
(function(){
  var log = [], fails = 0;
  function ok(c, m){ log.push((c?'PASS':'FAIL')+' | '+m); if(!c) fails++; }
  function dump(t){
    var pre = document.createElement('pre');
    pre.id = 'testlog';
    pre.style.cssText = 'font-size:11px;padding:8px;white-space:pre-wrap';
    pre.textContent = t + '\\nERRORS: ' + JSON.stringify(window.__errs) + '\\n' + log.join('\\n');
    document.body.appendChild(pre);
    document.title = t;
  }
  setTimeout(async function(){
    try {
      /* 押满 8 种，保证无论如何都命中 */
      S.credit = 5000; S.chip = 1; S.bets = {};
      ORDER.forEach(function(id){ S.bets[id] = 1; });
      renderBets(); refreshSpinBtn();
      var before = S.credit, tb = totalBet();
      ok(tb === 8, 'all-8 bet total 8');

      await play();

      var credits = S.credit, winVal = S.win;
      ok(winVal > 0, 'always wins betting all 8, win=' + winVal);
      ok(credits === before - tb + winVal,
         'ledger exact: ' + before + '-' + tb + '+' + winVal + '=' + (before - tb + winVal) + ' got ' + credits);
      ok(!S.spinning, 'spinning flag released');

      var lit = document.querySelectorAll('.lamp.on, .lamp.sent').length;
      ok(lit > 0, 'lamps lit after spin, count=' + lit);
      ok(document.getElementById('overlay').classList.contains('show'), 'win popup shown');

      document.getElementById('overlay').classList.remove('show');
      S.bets = {}; renderBets(); refreshSpinBtn();
      ok(document.getElementById('spinBtn').disabled === true, 'spin disabled with no bet');

      dump(fails === 0 ? 'SMOKE-ALL-PASS' : 'SMOKE-FAIL-' + fails);
    } catch (e) {
      log.push('EXCEPTION: ' + e.message + ' @ ' + (e.stack || '').split('\\n')[1]);
      dump('SMOKE-EXCEPTION');
    }
  }, 700);
})();
</script>
`;

html = html.replace('<script src="game.js"></script>', head + js + '\n</script>');
html = html.replace('</body>', test + '</body>');
fs.writeFileSync(path.join(dir, '_flow_test.html'), html, 'utf8');
console.log('flow test written:', path.join(dir, '_flow_test.html'));
