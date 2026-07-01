import { cli, Strategy } from '@jackwener/opencli/registry';

// 叮当OKR — 更新某条 KR 的「进度% + 状态 + 更新说明」
// 机制（逆向自实测）：
//   触发：点 KR 行右侧进度圈所在格 `.flexTxtValue___Zk07w` → 弹出「更新进度」框。
//   字段：进度=`input.ant-input-number-input`；状态=`.ant-radio-wrapper`(按文字)；
//        更新说明=框内唯一 `[contenteditable=true][data-testid^="Editable"]`(Slate)；
//        提交=button「更新进度」，取消=button「取消」。
const BASE = 'https://dingokr.dingteam.com';

cli({
  site: 'dingokr',
  name: 'update-progress',
  description: '更新第N条KR的 进度%+状态+更新说明(默认填好不提交; --submit yes 才点更新进度)',
  access: 'write',
  example: 'opencli dingokr update-progress --kr 1 --progress 65 --status 正常 --note "本季已完成…" --submit yes',
  domain: 'dingokr.dingteam.com',
  strategy: Strategy.COOKIE,
  browser: true,
  args: [
    { name: 'kr', type: 'int', default: 1, help: '第几条KR(全局1起, 按 list 顺序)' },
    { name: 'progress', type: 'int', help: '进度% 0-100' },
    { name: 'status', default: '正常', choices: ['超预期', '正常', '风险', '逾期'], help: '状态' },
    { name: 'note', help: '更新说明(必填才能提交; Slate富文本)' },
    { name: 'submit', default: 'no', choices: ['no', 'yes'], help: 'yes=点更新进度提交; no=只填(默认)' },
    { name: 'view', default: 'mine', help: 'mine|leader' },
  ],
  func: async (page, kwargs) => {
    const n = Number(kwargs.kr || 1) - 1;
    await page.goto(`${BASE}/web/okr/pc/#/okr/cycle`, { waitUntil: 'load', settleMs: 1500 });
    await page.wait(3);
    const navText = kwargs.view === 'leader' ? '直属上级' : '我的OKR';
    await page.evaluate(
      `(function(){var t=${JSON.stringify(navText)};var els=document.querySelectorAll('[data-testid^="MenuItem"]');for(var k=0;k<els.length;k++){if((els[k].textContent||'').trim()===t){els[k].click();return;}}})()`
    );
    await page.wait(2.5);
    // 打开第 n 条 KR 的更新进度框
    const opened = await page.evaluate(
      `(function(){var krs=document.querySelectorAll('[data-testid^="KrItem"]');var kr=krs[${n}];if(!kr)return 'no-kr';var t=kr.querySelector('.flexTxtValue___Zk07w');if(!t)return 'no-trigger';t.click();return 'opened';})()`
    );
    await page.wait(2);
    const out = { kr: kwargs.kr, opened, set: {} };
    if (kwargs.progress !== undefined && kwargs.progress !== '') {
      const r = await page.fillText('input.ant-input-number-input', String(kwargs.progress));
      out.set.progress = { verified: r.verified, actual: r.actual };
    }
    if (kwargs.status) {
      await page.evaluate(
        `(function(){var ws=document.querySelectorAll('.ant-radio-wrapper');for(var i=0;i<ws.length;i++){if((ws[i].textContent||'').trim()===${JSON.stringify(kwargs.status)}){ws[i].click();return;}}})()`
      );
      out.set.status = kwargs.status;
    }
    if (kwargs.note) {
      const r = await page.fillText('[contenteditable="true"][data-testid^="Editable"]', String(kwargs.note));
      out.set.note = { verified: r.verified };
    }
    if (String(kwargs.submit) === 'yes') {
      const ok = await page.evaluate(
        `(function(){var bs=document.querySelectorAll('button');for(var i=0;i<bs.length;i++){if((bs[i].textContent||'').replace(/\\s/g,'')==='更新进度'){bs[i].click();return 'submitted';}}return 'no-button';})()`
      );
      await page.wait(1.5);
      out.submitted = ok;
    } else {
      out.hint = '已填好未提交。页面点「更新进度」提交或「取消」放弃；或加 --submit yes 自动提交。';
    }
    return out;
  },
});
