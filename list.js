import { cli, Strategy } from '@jackwener/opencli/registry';

// 叮当OKR (dingokr.dingteam.com) — 列出 OKR
// 鉴权说明：dingokr 的 /data/okr API 是 token 鉴权（请求头带 token，非纯 cookie），
// 单靠 cookie 直接 fetch 会 code=103「未登录」。故本 adapter 走 UI/DOM 路线：
// 驱动已登录页面 + 抓取渲染后的 DOM（免 token、不碰凭证）。
const BASE = 'https://dingokr.dingteam.com';

cli({
  site: 'dingokr',
  name: 'list',
  description: '列出叮当 OKR 的目标+KR（标题/进度），DOM 抓取免 token。view=mine|leader',
  access: 'read',
  example: 'opencli dingokr list --view mine',
  domain: 'dingokr.dingteam.com',
  strategy: Strategy.COOKIE,
  browser: true,
  args: [
    { name: 'view', help: '视图：mine(我的OKR,默认) | leader(直属上级)', default: 'mine' },
  ],
  columns: ['level', 'progress', 'title'],
  func: async (page, kwargs) => {
    await page.goto(`${BASE}/web/okr/pc/#/okr/cycle`, { waitUntil: 'load', settleMs: 1500 });
    await page.wait(3);
    const navText = kwargs.view === 'leader' ? '直属上级' : '我的OKR';
    // 切到目标视图（点左侧导航 MenuItem）
    await page.evaluate(
      `(function(){var t=${JSON.stringify(navText)};var els=document.querySelectorAll('[data-testid^="MenuItem"]');for(var i=0;i<els.length;i++){if((els[i].textContent||'').trim()===t){els[i].click();return 'clicked';}}return 'notfound';})()`
    );
    await page.wait(2.5);
    // 按文档顺序遍历目标头(ObjOItem)与关键结果(KrItem)，分组扁平输出
    const rows = await page.evaluate(`(function(){
      function txt(el){return el?(el.textContent||'').trim():'';}
      function prog(n){var pb=n.querySelector('[role="progressbar"]');return pb?(pb.getAttribute('aria-valuenow')||''):'';}
      var nodes=document.querySelectorAll('[data-testid^="ObjOItem"], [data-testid^="KrItem"]');
      var out=[];var oi=0;
      nodes.forEach(function(n){
        var tid=n.getAttribute('data-testid')||'';
        var ed=n.querySelector('[data-testid^="Editable"]');
        var title=txt(ed);
        if(tid.indexOf('ObjOItem')===0){oi++;out.push({level:'O'+oi,progress:prog(n),title:title});}
        else if(tid.indexOf('KrItem')===0){out.push({level:'  KR',progress:prog(n),title:title});}
      });
      return out;
    })()`);
    return rows;
  },
});
