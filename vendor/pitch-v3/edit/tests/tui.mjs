/* HUD: record, then Play (overlay), Download (real extension), Remove (two taps), mixer panel, layout screenshots */
import { boot, openStage, sl, OUT } from './lib.mjs';
const S = await boot(); const { p } = S;
try {
  await openStage(S);
  await p.evaluate(() => { HZRec.setOptions({ fmt: '9:16', narration: true }); document.getElementById('bRec').click(); });
  await S.until(() => HZRec.state === 'RECORDING', 40000); await sl(1500);
  await p.screenshot({ path: OUT + '/ui-recording.png' });
  console.log('chip while recording', JSON.stringify(await p.evaluate(() => ({ st: document.getElementById('rcSt').textContent, tm: document.getElementById('rcTm').textContent, mic: document.getElementById('rcMic').textContent, stor: document.getElementById('rcStor').textContent, btn: document.getElementById('recT').textContent, rec: document.getElementById('bRec').classList.contains('rec') }))));
  await sl(4000); await p.evaluate(() => document.getElementById('bRec').click());
  await S.until(() => HZRec.state === 'READY', 40000); await sl(800);
  console.log('after stop', JSON.stringify(await p.evaluate(() => ({ st: document.getElementById('rcSt').textContent, open: document.getElementById('rcp').classList.contains('open'), takes: document.querySelectorAll('#rcTk .tk').length, msg: document.getElementById('rcMsg').textContent }))));
  await p.evaluate(() => document.getElementById('rcMixB').click()); await sl(300); await p.screenshot({ path: OUT + '/ui-ready-mixer.png' });
  await p.evaluate(() => document.querySelector('#rcTk .tk .tb button').click()); await sl(2500);
  console.log('play overlay', JSON.stringify(await p.evaluate(() => { const v = document.querySelector('#rcv video'); return { on: document.getElementById('rcv').classList.contains('on'), ready: v.readyState, t: +v.currentTime.toFixed(2), paused: v.paused, w: v.videoWidth, h: v.videoHeight, d: v.duration, info: document.getElementById('rcvI').textContent }; })));
  await p.screenshot({ path: OUT + '/ui-play.png' });
  await p.evaluate(() => document.getElementById('rcvX').click());
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.evaluate(() => document.querySelectorAll('#rcTk .tk .tb button')[1].click())]);
  console.log('download button saved as', dl.suggestedFilename());
  await p.evaluate(() => { const b = document.querySelectorAll('#rcTk .tk .tb button')[2]; b.click(); }); await sl(300);
  console.log('remove, first tap', await p.evaluate(() => [document.querySelectorAll('#rcTk .tk').length, document.querySelectorAll('#rcTk .tk .tb button')[2].textContent]));
  await p.evaluate(() => document.querySelectorAll('#rcTk .tk .tb button')[2].click()); await sl(1200);
  console.log('remove, second tap: takes left', await p.evaluate(() => HZRec.takes().then(l => l.length)));
} catch (e) { console.log('EXC', e.stack); }
console.log('page errors', S.errs.length ? S.errs : 'none'); await S.close();
