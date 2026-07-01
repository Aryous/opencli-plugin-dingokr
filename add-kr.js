import { cli, Strategy } from '@jackwener/opencli/registry';

// 叮当OKR — 给第N个目标新增一条 KR
// 机制：进目标编辑表单(同 edit-objective) → 点「添加关键结果」span.txtAddKr___tTidg
//      → 末尾新增一个空 KR 字段(最后一个 contenteditable Editable) → fillText 填入。
//      不自动提交，留人审后点「提交主管确认」。
const BASE = 'https://dingokr.dingteam.com';

cli({
  site: 'dingokr',
  name: 'add-kr',
  description: '给第N个目标新增一条KR(填好不提交,留你审后点提交主管确认)',
  access: 'write',
  example: 'opencli dingokr add-kr --index 1 --text "新的关键结果"',
  domain: 'dingokr.dingteam.com',
  strategy: Strategy.COOKIE,
  browser: true,
  args: [
    { name: 'index', type: 'int', default: 1, help: '第几个目标(1起)' },
    { name: 'text', help: '新KR文本', required: true },
    { name: 'view', default: 'mine', help: 'mine|leader' },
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
    // 开第 i 个目标编辑表单
    await page.evaluate(
      `(function(){var o=document.querySelectorAll('[data-testid^="ObjOItem"]')[${i}];if(o){var e=o.querySelector('[data-testid^="Editable"]');if(e)e.click();}})()`
    );
    await page.wait(1.5);
    const opened = await page.evaluate(
      `(function(){var op=document.querySelectorAll('[data-testid^="ObjectiveOperate"]')[${i}];if(!op)return 'no-toolbar';var ic=op.querySelector('[data-testid^="AppIcon-7647bd9f8a9e"]');if(!ic)return 'no-icon';ic.click();return 'opened';})()`
    );
    await page.wait(2);
    // 点「添加关键结果」
    const before = await page.evaluate(`document.querySelectorAll('[data-testid^="Editable"][contenteditable="true"]').length`);
    await page.evaluate(`(function(){var a=document.querySelector('.txtAddKr___tTidg');if(a)a.click();})()`);
    await page.wait(1.5);
    const after = await page.evaluate(`document.querySelectorAll('[data-testid^="Editable"][contenteditable="true"]').length`);
    // 新 KR 是最后一个可填字段
    const r = await page.fillText('[data-testid^="Editable"][contenteditable="true"]', String(kwargs.text), { nth: Number(after) - 1 });
    return {
      opened,
      fieldsBefore: before,
      fieldsAfter: after,
      added: { verified: r.verified, actual: r.actual },
      hint: '已新增KR并填好，未提交。页面核对后点「提交主管确认」或「取消」。',
    };
  },
});
