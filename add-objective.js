import { cli, Strategy } from '@jackwener/opencli/registry';

// 叮当OKR — 新建一个目标(季度高频)
// 机制：我的OKR 列表底部 `.operateItem___nloay`(文字「添加目标」) → 冒出新目标编辑表单。
//   表单可填字段(contenteditable)顺序：nth0=目标标题, nth1=备注, nth2=KR1, …, 末尾两个=评论框。
//   多KR：点 `.krAddArea___hlS0T`(新建表单的「添加关键结果」)生成新 KR 槽。
//   注意：dingokr 会保留一份**未提交的新目标草稿**——再点「添加目标」会恢复上次草稿(字段已有内容、无占位)。
//        故按 nth 定位填(覆盖式)，而非按占位文字。KR 槽 = 排除 标题/备注/评论框 的可填字段。
//   不自动提交，留人审后点「提交主管确认」。
const BASE = 'https://dingokr.dingteam.com';
const SEL = '[data-testid^="Editable"][contenteditable="true"]';

// 返回 KR 槽的 nth 列表(排除标题nth0、备注nth1、评论框)
async function krSlotNths(page) {
  return await page.evaluate(
    `(function(){var eds=document.querySelectorAll(${JSON.stringify(SEL)});var r=[];eds.forEach(function(e,i){var t=(e.textContent||'');if(i>=2 && t.indexOf('评论并@')<0 && t.indexOf('填写备注')<0){r.push(i);}});return r;})()`
  );
}

cli({
  site: 'dingokr',
  name: 'add-objective',
  description: '新建一个目标 + 若干KR(季度高频; 填好不提交, 留你审后点提交主管确认)',
  access: 'write',
  example: 'opencli dingokr add-objective --title "把数据集做成资产" --krs "完成行研||产出3份pitch证据||1个Use Case"',
  domain: 'dingokr.dingteam.com',
  strategy: Strategy.COOKIE,
  browser: true,
  args: [
    { name: 'title', help: '目标标题', required: true },
    { name: 'krs', help: 'KR文本，用 || 分隔', required: true },
  ],
  func: async (page, kwargs) => {
    await page.goto(`${BASE}/web/okr/pc/#/okr/cycle`, { waitUntil: 'load', settleMs: 1500 });
    await page.wait(3);
    await page.evaluate(
      `(function(){var els=document.querySelectorAll('[data-testid^="MenuItem"]');for(var i=0;i<els.length;i++){if((els[i].textContent||'').trim()==='我的OKR'){els[i].click();return;}}})()`
    );
    await page.wait(2.5);
    await page.scroll('down', 1600);
    await page.wait(1);
    await page.scroll('down', 1600);
    await page.wait(1);
    const opened = await page.evaluate(
      `(function(){var its=document.querySelectorAll('.operateItem___nloay');for(var i=0;i<its.length;i++){if((its[i].textContent||'').trim()==='添加目标'){its[i].click();return 'opened';}}return 'no-entry';})()`
    );
    await page.wait(2.5);
    const out = { opened, title: null, krs: [] };
    // 标题 = nth 0(覆盖草稿)
    const rt = await page.fillText(SEL, String(kwargs.title), { nth: 0 });
    out.title = { verified: rt.verified, actual: rt.actual };
    // KRs：逐个填 KR 槽，不够就点添加生成新槽
    const krs = String(kwargs.krs).split('||').map((s) => s.trim()).filter(Boolean);
    for (let k = 0; k < krs.length; k++) {
      let slots = await krSlotNths(page);
      if (k >= slots.length) {
        await page.evaluate(
          `(function(){var a=document.querySelector('.krAddArea___hlS0T')||document.querySelector('.txtAddKr___tTidg');if(a)a.click();})()`
        );
        await page.wait(1.2);
        slots = await krSlotNths(page);
      }
      if (k < slots.length) {
        const r = await page.fillText(SEL, krs[k], { nth: slots[k] });
        out.krs.push({ i: k + 1, nth: slots[k], verified: r.verified, actual: r.actual });
      } else {
        out.krs.push({ i: k + 1, error: '加不出新KR槽' });
        break;
      }
    }
    out.hint = '新目标已填好但未提交。页面核对后点「提交主管确认」或「取消」。';
    return out;
  },
});
