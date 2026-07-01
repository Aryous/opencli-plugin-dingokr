# opencli-plugin-dingokr

把 **叮当OKR**（dingokr.dingteam.com）的读写沉淀成 [opencli](https://github.com/jackwener/opencli) 命令：查 / 改 / 增 目标与 KR，在命令行里填 OKR。

逆向自实测，2026-06。**填好不自动提交**——提交主管审批那一步永远留给你在页面上点。

## 它安全吗（先看这个）

- **不含任何凭证**：命令文件里没有 cookie / token / 账号。鉴权走 `Strategy.COOKIE + browser`——它驱动的是**你自己已登录的 Chrome**。
- **各改各的**：你跑命令 → 改的是**你自己的 OKR**；你同事跑 → 改他自己的。没有谁的登录态被打包进来。
- **不替你提交**：所有「改/增」默认只把表单填好，**不点「提交主管确认」**（`update-progress` 可显式 `--submit yes`）。

## 前提（三样，装一次）

1. **opencli 本体**：`npm i -g @jackwener/opencli`
2. **opencli 浏览器桥 + Chrome 扩展**：到 [releases](https://github.com/jackwener/opencli/releases) 下载安装，`opencli doctor` 自检通过
3. 在那个 Chrome 里登录 **dingokr.dingteam.com**

## 安装

```bash
opencli plugin install github:Aryous/opencli-plugin-dingokr
opencli dingokr list        # 验证：应打印你的 OKR 目标+KR
```

更新 / 卸载：

```bash
opencli plugin update dingokr
opencli plugin uninstall dingokr
```

## 命令清单（CRUD）

| 类 | 命令 | 状态 |
|---|---|---|
| 查 R | `list` | ✅ |
| 改 U | `edit-objective`（目标+各KR标题） | ✅ |
| 改 U | `update-progress`（KR 进度%+状态+更新说明） | ✅ |
| 增 C | `add-kr`（给目标加一条KR） | ✅ |
| 增 C | `add-objective`（新建目标+若干KR，季度高频） | ✅（多KR加槽偶有抖动，见下） |
| 删 D | `delete-kr` / `delete-objective` | ⛔ 未建（破坏性，建议手动） |

```bash
opencli dingokr list                       # 读我的OKR
opencli dingokr list --view leader         # 读直属上级

# 改目标+各KR标题（填好不提交）
opencli dingokr edit-objective --index 1 --title "新目标" --krs "KR1||KR2||KR3"

# 改某条KR的进度/状态/更新说明（--submit yes 才提交）
opencli dingokr update-progress --kr 1 --progress 65 --status 正常 --note "本季…" --submit yes

# 给第N个目标加一条KR
opencli dingokr add-kr --index 1 --text "新的关键结果"

# 新建目标 + 若干KR（季度高频）
opencli dingokr add-objective --title "把数据集做成资产" --krs "完成行研||产出3份pitch证据||1个Use Case"
```

## 鉴权（为什么走 UI 而非 API）

dingokr 的 `/data/okr/*` API 是 **token 鉴权**（请求头带 token，登录后 SPA 注入），**非纯 cookie**：单靠 cookie 直接 `fetch` 会 `code=103「未登录」`。
→ 本 adapter **不调 API、不碰 token/凭证**，走 opencli 对 token-auth SPA 的标准姿势：**驱动已登录 UI + 抓渲染 DOM**（同 chatgpt/trae 那类 app adapter）。

## 编辑机制（逆向出来的核心资产）

**改目标/KR 标题**：
1. 标题是 Slate 富文本，平时 `contenteditable=false`，直接 `fill` 被拒(`not_editable`)。
2. 点目标标题 → 目标卡浮出工具栏 `[data-testid^="ObjectiveOperate"]`。
3. 工具栏**第一个** `[data-testid^="AppIcon-7647bd9f8a9e"]` = 编辑铅笔，点它 → 进入编辑表单。
4. 编辑态下标题变 `contenteditable=true`，`fillText` 可靠写入(带 verified)。
   字段序：`[data-testid^="Editable"][contenteditable="true"]` 的 nth = `[0]目标 [1]备注 [2]KR1 [3]KR2 …`。
5. 加KR：点 `span.txtAddKr___tTidg`，新字段追加到末尾。
6. 底部「取消 / 提交主管确认」。

**改 KR 进度**：
1. 点 KR 行右侧进度圈格 `.flexTxtValue___Zk07w` → 弹「更新进度」框。
2. 进度=`input.ant-input-number-input`；状态=`.ant-radio-wrapper`(按文字 超预期/正常/风险/逾期)；
   更新说明=框内唯一 `[contenteditable=true][data-testid^="Editable"]`(Slate)；提交=button「更新进度」。

**新建目标（add-objective）**：
- 入口：我的OKR 列表**底部** `.operateItem___nloay`(文字「添加目标」)，需先滚到底。
- 字段(contenteditable)顺序：`nth0=标题 nth1=备注 nth2=KR1 …`，末尾两个是评论框。
- 多KR：点 `.krAddArea___hlS0T`（与编辑表单的 `.txtAddKr___tTidg` 不同）。
- **草稿坑**：dingokr 保留一份未提交的新目标草稿——再点「添加目标」会恢复上次草稿。故本命令按 **nth 定位覆盖式**填。草稿是客户端态、不进已提交 OKR。

## DOM 选择器速查

| 用途 | 选择器 |
|---|---|
| 左侧导航(我的OKR/直属上级) | `[data-testid^="MenuItem"]`（按 textContent） |
| 目标头 / 关键结果 | `[data-testid^="ObjOItem"]` / `[data-testid^="KrItem"]` |
| 标题文本(Slate) | `[data-testid^="Editable"]`（编辑态 `contenteditable=true`） |
| 目标工具栏 / 编辑铅笔 | `[data-testid^="ObjectiveOperate"]` / 内首个 `[data-testid^="AppIcon-7647bd9f8a9e"]` |
| 加KR | `span.txtAddKr___tTidg`（编辑表单）/ `.krAddArea___hlS0T`（新建表单） |
| KR进度触发 | KR 行内 `.flexTxtValue___Zk07w` |
| 进度/完成度 | `[role="progressbar"]` 的 `aria-valuenow` |

## 坑

- **别在命令跑的时候手动操作那个 Chrome**：同一标签页会被重置成 about:blank。每条命令自带 `goto` 重建状态。
- **填了不提交会丢**：编辑表单/进度框填好后不及时提交，页面一刷新就没了。
- **打开编辑表单偶发抖动**：焦点偶尔落到评论框，重跑命令即可。
- dingokr 页面结构（`data-testid` 前缀、className hash）随版本会变；变了用 `opencli browser` 重新定位、改对应选择器即可。

## 常见提示

- 安装时若看到 `⚠ esbuild not found. TS plugin files will not be transpiled` —— **无视**。本插件命令文件全是 `.js`（无需转译/构建），该警告只对 `.ts` 插件生效。

## 待补（删，低频 + 破坏性）

`delete-kr` / `delete-objective`：在目标「…」更多菜单 / KR 行尾删除图标。delete-objective 破坏性，建议手动，或加二次确认参数后再做。

## License

MIT
