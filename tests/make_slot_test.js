/**
 * make_slot_test.js — 水果机单元测试页生成器
 * 用法: node make_slot_test.js
 *         然后: msedge --headless --dump-dom arcade-slot/_smoke_test.html > dom.txt && node read_dom.js
 * 覆盖: 盘面渲染 / 跑道分布 / 跑灯步数 / 送灯概率分布 / 押注交互 / 上限 / 投币 / 赔付数学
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
  function dump(title){
    var pre = document.createElement('pre');
    pre.id = 'testlog';
    pre.style.cssText = 'font-size:11px;padding:8px;white-space:pre-wrap';
    pre.textContent = title + '\\nERRORS: ' + JSON.stringify(window.__errs) + '\\n' + log.join('\\n');
    document.body.appendChild(pre);
    document.title = title;
  }
  setTimeout(function(){
    try {
      var lamps = document.querySelectorAll('.lamp');
      ok(lamps.length === 24, '24 lamps rendered, got ' + lamps.length);
      ok(document.querySelectorAll('.bet').length === 8, '8 bet tiles');
      ok(document.querySelectorAll('.chip').length === 5, '5 chips');
      ok(/translate\\(/.test(lamps[0].style.transform), 'lamp positioned by translate: ' + lamps[0].style.transform);

      var cnt = {};
      LAYOUT.forEach(function(s){ cnt[s] = (cnt[s] || 0) + 1; });
      ok(cnt.apple===5 && cnt.orange===5 && cnt.mango===4 && cnt.bell===3 &&
         cnt.melon===3 && cnt.star===2 && cnt.s77===1 && cnt.bar===1,
         'layout counts: ' + JSON.stringify(cnt));

      S.credit = 10000; S.bets = {}; S.chip = 5;
      S.bets.apple = 10; S.bets.bar = 5;
      ok(totalBet() === 15, 'totalBet 15, got ' + totalBet());

      ok(stepsTo(0, 0, 2) === 48, 'stepsTo(0,0,2)=48, got ' + stepsTo(0, 0, 2));
      ok(stepsTo(23, 0, 1) === 1, 'stepsTo(23,0,1)=1, got ' + stepsTo(23, 0, 1));
      ok(stepsTo(5, 5, 1) === 24, 'stepsTo(5,5,1)=24 full lap, got ' + stepsTo(5, 5, 1));

      var dist = {}, tot = 0;
      for (var i = 0; i < 40000; i++) { var n = rollSentCount(); dist[n] = (dist[n] || 0) + 1; tot++; }
      var p0 = (dist[0] || 0) / tot, p3 = (dist[3] || 0) / tot;
      var p9 = (dist[9] || 0) / tot, p24 = (dist[24] || 0) / tot;
      ok(p0 > 0.42 && p0 < 0.48, 'P(sent=0)~0.45 got ' + p0.toFixed(3));
      ok(p3 > 0.06 && p3 < 0.10, 'P(sent=3)~0.08 got ' + p3.toFixed(3));
      ok(p9 > 0.0003 && p9 < 0.0012, 'P(sent=9)~0.0007 got ' + p9.toFixed(5));
      ok(p24 > 0.0001 && p24 < 0.0006, 'P(sent=24)~0.0003 got ' + p24.toFixed(5));
      ok(Object.keys(dist).some(function(k){ return +k >= 4 && +k <= 8; }),
         'train 4-8 present: ' + Object.keys(dist).sort(function(a, b){ return a - b; }).join(','));

      S.bets = {}; S.chip = 5; S.credit = 100000;
      var el = document.querySelector('.bet[data-id="melon"]');
      el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
      ok(betOf('melon') === 5, 'click melon +5, got ' + betOf('melon'));

      clearBets();
      ok(totalBet() === 0, 'clearBets -> 0');

      S.bets = {}; S.bets.apple = 95; S.credit = 100000;
      var el2 = document.querySelector('.bet[data-id="apple"]');
      el2.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      el2.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
      ok(betOf('apple') === 95, 'cap 99 blocks +5 from 95, got ' + betOf('apple'));

      var c0 = S.credit; coinIn();
      ok(S.credit === c0 + 100, 'coinIn +100, got ' + (S.credit - c0));

      S.bets = {}; S.bets.apple = 4; setCredit(1000);
      ok(totalBet() === 4, 'bet 4');
      ok(4 * SYM.apple.mult === 8, 'apple 4 x mult2 = 8');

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
fs.writeFileSync(path.join(dir, '_smoke_test.html'), html, 'utf8');
console.log('test page written:', path.join(dir, '_smoke_test.html'));
