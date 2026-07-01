import { cli, Strategy } from '@jackwener/opencli/registry';

// 叮当OKR — 编辑某个目标的标题 + 各 KR 标题
// 机制（逆向自实测）：
//   1. 目标标题是 Slate 富文本，平时 contenteditable=false，直接 fill 会被拒(not_editable)；
//   2. 点目标标题 → 目标卡右上角浮出操作工具栏(ObjectiveOperate)；
//   3. 该工具栏第一个 AppIcon(前缀 7647bd9f8a9e) = 编辑铅笔，点它 → 整个目标进入编辑表单；
//   4. 编辑态下，标题字段变 contenteditable=true，可用 fillText 可靠写入；
//      字段顺序：[0]=目标标题 [1]=备注 [2]=KR1 [3]=KR2 ...
//   5. 底部「取消 / 提交主管确认」。提交=发给主管审批(对外动作)，本命令不自动提交。
const BASE = 'https://dingokr.dingteam.com';

cli({
  site: 'dingokr',
  name: 'edit-objective',
  description: '编辑第N个目标的标题+各KR标题(填好编辑表单,不自动提交,留你审后点提交主管确认)',
  access: 'write',
  example: 'opencli dingokr edit-objective --index 1 --title "新目标" --krs "新KR1||新KR2||新KR3"',
  domain: 'dingokr.dingteam.com',
  strategy: Strategy.COOKIE,
  browser: true,
  args: [
    { name: 'index', type: 'int', default: 1, help: '第几个目标(1起)' },
    { name: 'title', help: '新目标标题(留空=不改)' },
    { name: 'krs', help: '新KR标题，用 || 分隔，顺序对应 KR1,KR2,…(留空=不改)' },
    { name: 'view', default: 'mine', help: 'mine(默认)|leader' },
  ],
  func: async (page, kwargs) => {
    const i = Number(kwargs.index || 1) - 1;
    await page.goto(`${BASE}/web/okr/pc/#/okr/cycle`, { waitUntil: 'load', settleMs: 1500 });
    await page.wait(3);
    const navText = kwargs.view === 'leader' ? '直属上级' : '我的OKR';
    await page.evaluate(
      `(function(){var t=${JSON.stringify(navText)};var els=document.querySelectorAll('[data-testid^="MenuItem"]');for(var k=0;k<els.length;k++){if((els[k].textContent||'').trim()===t){els[k].click();return;}}})()`
    );
    await page.wait(2.5);
    // 1) 点第 i 个目标标题，浮出工具栏
    await page.evaluate(
      `(function(){var o=document.querySelectorAll('[data-testid^="ObjOItem"]')[${i}];if(o){var e=o.querySelector('[data-testid^="Editable"]');if(e)e.click();}})()`
    );
    await page.wait(1.5);
    // 2) 点该目标工具栏的编辑铅笔(第一个 7647bd9f8a9e 图标)，进入编辑表单
    const opened = await page.evaluate(
      `(function(){var ops=document.querySelectorAll('[data-testid^="ObjectiveOperate"]');var op=ops[${i}];if(!op)return 'no-toolbar';var icon=op.querySelector('[data-testid^="AppIcon-7647bd9f8a9e"]');if(!icon)return 'no-edit-icon';icon.click();return 'opened';})()`
    );
    await page.wait(2);
    // 3) 编辑态下填标题：contenteditable=true 的 Editable 顺序 = [目标, 备注, KR1, KR2, ...]
    const result = { opened, filled: [] };
    const SEL = '[data-testid^="Editable"][contenteditable="true"]';
    if (kwargs.title) {
      const r = await page.fillText(SEL, kwargs.title, { nth: 0 });
      result.filled.push({ field: '目标', verified: r.verified, actual: r.actual });
    }
    if (kwargs.krs) {
      const krs = String(kwargs.krs).split('||').map((s) => s.trim()).filter(Boolean);
      for (let k = 0; k < krs.length; k++) {
        const r = await page.fillText(SEL, krs[k], { nth: 2 + k }); // 跳过 nth=1(备注)
        result.filled.push({ field: 'KR' + (k + 1), verified: r.verified, actual: r.actual });
      }
    }
    result.note = '已填好编辑表单但未提交。请到页面核对后点「提交主管确认」(发给主管审批) 或「取消」放弃。';
    return result;
  },
});
