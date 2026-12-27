# Flowdoc Agent Report 设计方案（Draft）

> 状态：讨论稿 v0.1（Phase 0 `check`、Phase 1 `report`（HTML/PDF/DOCX）/`init`、Phase 2 `serve`/`mcp`/`details`/`evidence`/`datatable`/`chart`/`llms.txt`、单文件报告预览、`risk`/`assumption`/`limitation`、图表编号与交叉引用、审阅/审批回传、版本 diff、raw HTML 默认清理与 `--allow-raw-html`、报告 CSP/`--no-script`、报告目录导航、输出 manifest、品牌字段（organization/logo/footer）、Slides 输出、progress/heatmap 图表、自定义 block 插件 API、分节审阅批注、`--redact` 源码脱敏、不安全 URL 渲染兜底、`flowdoc build --manifest`、公开 TypeScript 库 API、报告 DOCX 目录、chart/datatable 内联 Markdown 表格数据、`--offline` 远程图片阻断、serve `--open` 与最近审阅回显、slides manifest、MCP `preview_report`/`stop_preview`、本地资源根目录限制、raw HTML 图片内联/限制、`check --strict` 与 Logo 元数据校验、站点构建 `--offline`、报告/差异页/Slides 明暗主题切换、MCP 内联 `markdown` 输入、可配置 HTML `lang`、serve 安全/语言选项对齐、sources 引用 `[@source:id]`、chart `width`/`height` 属性、审阅过期检测（stale）、报告/Slides/Diff 主题预设圆点切换、MCP `get_template`、Slides Sources 页与 sources 元数据校验、库 API 内联 `{ markdown }` 输入、自定义主题内嵌字体文件、`--version` 与模板校验/渲染测试已实现）
> 目标：让 Agent 把 Markdown 变成专家可以直接阅读、审阅、决策和归档的报告；HTML、PDF、DOCX 共用同一份内容模型，并保持现有 `flowdoc build` 文档站能力兼容。

## 1. 愿景与边界

### 1.1 产品定位

**Flowdoc 是 Agent-to-Human 的排版与交付层。**

典型链路：

```text
Agent 执行任务 / 调研 / 分析
        ↓
生成结构化 Markdown（可带报告元数据）
        ↓
flowdoc check     机器可读检查，Agent 可自动修复
        ↓
flowdoc report    单文件 HTML / PDF / DOCX
        ↓
专家阅读、审阅、决策、归档
```

核心价值不是“把 Markdown 转成 HTML”，而是：

- **快**：Agent 写完即可渲染，不要求人工调版
- **清楚**：结论、状态、证据、风险、行动项有稳定的视觉语言
- **可信**：来源、生成信息、版本和审阅状态明确
- **可交付**：单文件 HTML 可离线转发；PDF/DOCX 可正式归档
- **可校验**：结构化诊断和输出清单方便 Agent 工具调用

### 1.2 非目标（初版）

- 不做在线协同编辑器
- 不做通用 BI / 交互式仪表盘平台
- 不承诺 DOCX 与 HTML 像素级一致，保证语义和层级一致
- 不强制替换现有 `flowdoc build` 文档站工作流

## 2. 用户场景与核心对象

### 2.1 典型场景

| 场景 | 输入 | 期望输出 |
| --- | --- | --- |
| 阶段汇报 | 进展、完成项、风险、下一步 | 状态摘要 + 指标 + 任务列表 + 时间线 |
| 方案评审 | 多个方案、对比矩阵、推荐结论 | 决策摘要 + 对比表 + 待确认问题 |
| 调研报告 | 资料、引用、结论 | 摘要 + 正文 + 证据/引用 + 附录 |
| 数据分析 | 指标、表格、图表 | KPI 卡片 + 数据表 + 图表 + 结论 |
| 代码/实验评审 | diff、日志、实验指标 | 代码块 + 指标表 + 结论 + 风险 |
| 正式交付 | 完整报告 | 单文件 HTML / PDF / DOCX |

### 2.2 要新增的“报告对象”

报告不是一篇文章加样式，而是一个有元数据的交付物：

- **Report metadata**：标题、受众、作者/Agent、生成时间、版本、状态
- **Sections**：摘要、正文、证据、风险、行动项、附录
- **Evidence/Sources**：引用来源与可追溯链接
- **Review state**：草稿 / 待审阅 / 需要决策 / 已批准 / 已阻塞
- **Outputs**：HTML、PDF、DOCX 及它们的清单和 hash

## 3. 命令行与 API 设计

### 3.1 CLI 命令

保留现有文档站命令：

```sh
flowdoc build ./content --out ./dist
```

新增报告命令：

```sh
# 渲染一个报告文件或目录
flowdoc report ./report.md --out ./report-out
flowdoc report ./reports/ --out ./report-out --format html,pdf,docx

# 单文件 HTML（默认 report 的 html 输出即为单文件）
flowdoc report ./report.md --out ./report.html --format html --single-file

# 检查，返回结构化诊断
flowdoc check ./report.md --json

# 实时预览（SSE 自动刷新）
flowdoc serve ./content --port 3000 --watch
```

建议 `report` 支持的参数：

```text
flowdoc report <input> [options]

  -o, --out <path>        输出文件或目录
  -f, --format <list>     html,pdf,docx (default: html)
  --single-file           生成可离线转发的单文件 HTML（report 默认开启）
  --theme <name|file>     主题，支持主题文件
  --name <name>           输出文件名（默认 report 或输入文件名）
  --metadata <key=value>  覆盖报告元数据（可选）
  --strict                有 error 诊断时停止生成
  --json                  输出机器可读结果清单
  --no-remote-assets      禁止加载远程资源（默认开启）
```

### 3.2 机器可读输出

`flowdoc check --json` / `flowdoc report --json` 的输出应稳定、可被 Agent 解析：

```json
{
  "ok": false,
  "diagnostics": [
    {
      "severity": "error",
      "code": "BROKEN_LINK",
      "file": "report.md",
      "line": 42,
      "column": 3,
      "message": "Unresolved link ./data.csv",
      "hint": "Create the file or fix the relative path"
    }
  ],
  "outputs": [
    {
      "format": "html",
      "path": "report-out/report.html",
      "bytes": 123456,
      "sha256": "..."
    }
  ]
}
```

建议诊断码至少覆盖：

- `INVALID_FRONTMATTER`
- `BROKEN_LINK` / `BROKEN_ANCHOR`
- `MISSING_IMAGE` / `UNSAFE_URL`
- `INVALID_MERMAID` / `INVALID_MATH`
- `INVALID_TABLE`
- `BROKEN_XREF` / `DUPLICATE_XREF`
- `MISSING_ALT`
- `UNCLOSED_CONTAINER`
- `INVALID_REPORT_BLOCK`

退出码约定：`0` 无 error，`1` 有 error/构建失败，`2` 参数错误。

### 3.3 库 API 与 MCP

长期拆出稳定 API — 已暴露 ESM 入口与 TypeScript 声明（`src/index.ts`，package `exports`）：

```ts
import { renderReport, checkReport, renderSlides, buildProject, diffReports } from '@flowdoc/flowdoc';

const result = await renderReport('./report.md', {
  out: './report-out',
  formats: ['html', 'pdf', 'docx'],
  manifest: true,
  theme: 'classic-serif',
});
const checked = checkReport('./report.md');
```

MCP 工具（已实现：`check_report`、`render_report`、`render_slides`、`preview_report`、`stop_preview`、`list_templates`、`diff_reports`、`read_review`）：

- `render_report(input, formats, outDir, theme?)`
- `check_report(input)`
- `preview_report(input, port?)` / `stop_preview(url?)`
- `get_outputs(jobId)`

## 3.4 社区项目与差异化

截至设计稿编写时，相关社区项目可以分为几类：

- **传统出版/转换**：Pandoc、Quarto、Typst、Paged.js、WeasyPrint，多格式能力成熟，但不是 Agent-native
- **Agent 文档工具/MCP**：agent-reader、agent-html、mcp-docgen、ArtifactSmith、md-exporter、genoffice
- **决策/报告生成器**：briefkit、patrakit、briefing、plotleaf
- **审阅与反馈**：slashdocs

它们验证了几个方向：单文件 HTML、Markdown 中间层、MCP 工具、报告语义组件、人机审阅闭环。但普遍存在单点能力问题（只做 HTML、只做 Office 文件、缺少主题体系、缺少多格式一致性、缺少结构化 check 诊断）。

flowdoc 的差异化应固定在：

1. **HTML/PDF/DOCX 风格统一的多格式排版引擎**
2. **主题和图表质量**（@flowdoc/pele、中文排版、书籍/文档站能力）
3. **报告语义层**（状态、摘要、指标、决策、证据、风险、行动项）
4. **Agent 可校验工作流**（`check --json` → 修复 → `report` → 预览/交付）
5. **本地优先、离线可复现、可审计的安全默认值**

## 4. 报告元数据 Schema

在现有 front matter 上扩展（保持向后兼容）：

```yaml
---
title: 数据库迁移方案评估
description: 对三种迁移路径的风险与成本分析
order: 1
unnumbered: true

agent:
  name: coding-agent
  model: claude-sonnet-5
  runId: run-20261227-001
generatedAt: 2026-12-27T10:00:00+08:00
status: needs-review        # draft | needs-review | needs-decision | approved | blocked
audience: 架构评审组
version: v3
confidence: medium
sources:
  - id: benchmark
    title: Benchmark 原始结果
    href: ./benchmark.csv
    kind: data
  - id: adr-12
    title: ADR-12 架构决策记录
    href: ./adr-12.md
    kind: doc
---
```

字段校验策略：

- 未知字段：默认 warning，不阻塞构建
- `status` / `confidence`：枚举校验
- `sources[].id`：用于正文引用，例如 `[证据][^source-benchmark]`
- `generatedAt`：ISO 8601 校验；不自动使用当前时间，保证确定性构建

## 5. 报告语义组件

原则：**语法保持 Markdown 友好，HTML 增强，PDF/DOCX 降级。**

| 组件 | 建议语法 | HTML | PDF/DOCX |
| --- | --- | --- | --- |
| Summary | `:::summary` | 顶部摘要卡 | 摘要标题 + 段落/面板 |
| Status | `:::status state="needs-review"` | 状态条/标签 | 状态条/彩色段落 |
| Metrics | `:::metrics` + Markdown 表格 | KPI 卡片 | 表格 |
| Decision/Ask | `:::decision owner="..."` | 决策卡 + 待确认标记 | 带标题段落/表格 |
| Risk | `:::risk` / `:::assumption` / `:::limitation` | 语义 callout | 语义 callout |
| Actions | `:::actions` + task list | 复选框卡片 | 任务列表 |
| Evidence | `:::evidence` 或 front matter sources | 来源卡/引用列表 | 来源列表 |
| Details | `:::details title="..."` | 可折叠 | 展开内容 |
| Data table | `:::datatable` + Markdown/CSV/JSON | 可排序/筛选表格 | 普通表格 |
| Chart | `:::chart` + CSV/JSON/表格 | 内联 SVG 图表 | SVG/PNG + 数据说明 |
| Figure / Table | `:::figure` / `:::table` + `id` / `caption` | 编号图/表 + `<figcaption>` | 编号说明 + 内容 |
| Cross-reference | `[@fig:id]` / `[@tab:id]` | 指向图表的链接 | `Figure N` / `Table N` |
| Review | front matter `review: true` | Approve / Request changes + 分节批注，`serve` 写入 review JSON | 打印隐藏 |
| Version diff | `flowdoc diff <old> <new>` | 元数据/区块/行级 diff，自包含 HTML | 复用 HTML/文本 |
| Branding | `organization` / `logo` / `footer` | 封面 Logo/组织名 + 页脚 | 封面/页脚 + DOCX Logo |
| Slides | `flowdoc slides` + `---` 分页 | 自包含 HTML 演示（键盘导航/进度） | 16:9 横向 PDF |
| Plugin blocks | `--plugin <file.mjs>` + `:::kind` | 注册 `renderHtml`，支持属性/子 Markdown | label/title + 子内容降级 |

首批建议只实现：

1. `:::summary`
2. `:::status state="..."`
3. `:::metrics`（内部 Markdown 表格）
4. `:::actions`（Markdown task list）
5. `:::decision owner="..."`

示例：

```markdown
:::status state="needs-review"
等待架构评审组确认迁移窗口。
:::

:::summary
- 推荐方案 B，预计节省 32% 迁移时间
- 风险集中在旧数据校验，需要人工确认
:::

:::metrics
| 指标 | 当前值 | 变化 |
| --- | ---: | ---: |
| 测试通过率 | 98.4% | +1.2% |
| 平均响应时间 | 142ms | -18ms |
| 覆盖率 | 87% | +4.2% |
:::

:::actions
- [ ] @alice：确认迁移窗口（高优先级）
- [ ] @bob：复核备份恢复演练
- [x] @carol：完成压测报告
:::

:::decision owner="架构评审组"
是否批准在周六 02:00-04:00 执行迁移？
:::
```

### 5.1 渲染降级矩阵

| 特性 | Web/单文件 HTML | PDF | DOCX |
| --- | --- | --- | --- |
| 折叠 Details | 可折叠 | 全部展开 | 全部展开 |
| Tabs | 可切换 | 全部展示 | 全部展示 |
| Metrics | 卡片 | 紧凑网格/表格 | 表格 |
| 状态条 | 彩色状态条 | 打印色条 | 段落底纹/边框 |
| 文件卡片 | 可点击卡片 | 可点击卡片 | 内联链接样式的卡片段落 |
| 脚注 | 文末脚注区 | 每篇文末脚注 | 每篇文末 Notes |
| 图表 | SVG | SVG | PNG |

## 6. 架构设计

### 6.1 管线

```text
Markdown source
  ↓
preprocess: front matter / directives / containers / inline tokens
  ↓
remark AST + custom nodes
  ↓
semantic normalization + report metadata
  ↓
Document IR（AST + metadata + assets + diagnostics）
  ↓
render target adapter
  ├── HTML (site / single-file report)
  ├── PDF (print HTML via Chromium)
  └── DOCX (docx library + rasterizer)
```

当前 `src/extensions.ts`、`src/html.ts`、`src/docx.ts` 已有雏形，但扩展节点在两套渲染器中重复手写。建议分两步：

**第一步（低风险重构）**：在不改变输出的情况下引入扩展声明表：

```ts
interface BlockExtension {
  name: string;
  parse?: ...;
  renderHtml: (node, ctx) => string;
  renderDocx: (node, ctx) => ParagraphChild[];
  renderPdf?: (node, ctx) => string; // 默认复用 renderHtml
  fallback?: 'admonition' | 'paragraph' | 'table';
}
```

渲染上下文显式携带目标能力：

```ts
interface RenderContext {
  target: 'web' | 'single-html' | 'pdf' | 'docx';
  theme: Theme;
  metadata: ReportMetadata;
  diagnostics: Diagnostic[];
  assets: AssetResolver;
  capabilities: {
    interactive: boolean;
    details: boolean;
    tabs: boolean;
    scripts: boolean;
    remoteAssets: boolean;
  };
}
```

**第二步（按需拆包）**：如果 MCP/Server 需要独立进程，再拆：

```text
src/core/        parser, extensions, diagnostics, report metadata
src/render/      html, pdf, docx
src/server/      serve / watch / SSE
src/mcp/         MCP tools
src/cli.ts
```

暂不急于 monorepo；先把边界在模块内整理清楚，保证 `flowdoc build` 回归测试不变。

### 6.2 单文件 HTML 设计

目标：一个 HTML 文件可离线打开、可邮件转发、可直接打印。

实现要点：

1. 渲染 report 的 HTML body/template
2. 内联 `site.css`、必要 JS、`theme.css`（只包含当前主题或内联全部主题 CSS 变量）
3. 内联图片为 data URL（本地图片）、Mermaid SVG 直接 inline
4. 内联字体？默认使用系统字体；如果主题指定字体且是本地资产，提供 `--inline-fonts` 选项
5. 移除/内联外链资源，默认不请求网络
6. 添加 CSP meta：
   ```html
   <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data: blob: https: http: 'self' file:; font-src data:; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'">
   ```
   `--no-script` 模式移除全部脚本和审阅表单，并使用 `script-src 'none'`。 — 已实现
7. 保持打印分页样式：封面、摘要、目录不会在打印时被异常拆分

### 6.3 Live Preview Server

```text
flowdoc serve <content-dir> --port 3000 --watch
```

- 本地绑定 `127.0.0.1`（默认，不暴露公网）
- 启动静态服务器并监听文件变更
- 通过 SSE `/__flowdoc/events` 触发浏览器刷新
- 复用现有 `buildProject`：变更后增量/全量重建 web 输出
- 仅服务允许目录内文件，防止路径穿越
- 记录 `revision` hash，页面显示当前版本和构建时间
- 可选 `--open` 自动打开浏览器

### 6.4 MCP Server

`flowdoc mcp`（stdio）或独立包，工具应返回 JSON：

```json
{
  "ok": true,
  "outputs": {
    "html": "/tmp/flowdoc/report.html",
    "pdf": "/tmp/flowdoc/report.pdf",
    "docx": "/tmp/flowdoc/report.docx"
  },
  "diagnostics": []
}
```

工具设计原则：

- 小而稳定，不要求 Agent 记复杂 CLI 参数
- 输入支持 `path` 或 `markdown` 字符串
- 返回 JSON 而非仅 stdout 文本
- 错误包含诊断码和修复提示
- 资源输出放在可控工作目录

## 7. 校验与诊断层

`check` 应尽量复用渲染前的解析结果，而不是重复实现：

1. front matter schema 校验
2. 本地图片/附件存在性
3. 链接与锚点解析（复用 `rewriteLink` / 标题 slug 规则）
4. 脚注引用/定义一致性
5. Mermaid 解析（调用 Pele parse/render，捕获错误位置）
6. LaTeX 渲染检查（Temml 错误识别）
7. 扩展容器闭合检查（`:::note` / `:::tabs` / `:::status`）
8. 表格列数/对齐检查
9. 图片 alt 检查（warning）
10. URL scheme 安全检查（复用 `src/util/url.ts` / 安全测试）

诊断应带位置（file/line/column，可行时）和修复建议；不要输出模糊堆栈。

## 8. 安全与可信

Agent 生成内容属于“半可信输入”，需要明确默认安全策略：

- 原始 HTML：
  - 默认清理危险标签/属性，保留有限的排版标签（`kbd`、`br`、`details` 等）— 已实现（`src/sanitize.ts`，`check` 输出 `UNSAFE_RAW_HTML`）
  - 提供 `--allow-raw-html` / `docs.config.json` 的 `allowRawHtml` 显式放开 — 已实现
- 链接：
  - 默认仅允许 `http/https/mailto/相对路径/#锚点` — 已实现（渲染时降级为纯文本标签，`check` 报 `UNSAFE_URL`）
  - 单文件 HTML 中外部链接 `rel="noopener noreferrer"` — 已实现
- 资源：
  - 默认不加载远程图片/字体（PDF/DOCX 同样）— 已提供可选 `--offline`（阻断远程图片 + 收紧 CSP + `REMOTE_IMAGE` 警告）
  - 本地资源限制在输入目录/配置允许目录内 — 已实现（`assetRoot` 默认输入/报告目录，支持 `--asset-root` 放宽）
  - 单文件 HTML 只内联本地资源
- 敏感信息：
  - 支持 `--redact` 规则/占位符 — 已实现（`report`/`slides`，默认占位符 `[REDACTED]`，可配置）
  - 诊断中不要回显疑似密钥值
- 来源可追溯：
  - 报告页脚/metadata 显示 `Generated by flowdoc · Agent · Run ID · Version`
  - 输出 manifest 记录 hash 和生成参数 — 已实现（`flowdoc report --manifest`、`flowdoc build --manifest`，`--json` 输出包含 `sha256`）

## 9. 文档体系规划

### 9.1 现有文档的完善

- 新增 `Guide / Agent reporting`：场景、推荐报告结构、元数据 schema
- 新增 `Guide / Agent integration`：CLI JSON、MCP、serve、自动修复循环
- 新增 `Reference / Report blocks`：每个报告组件的语法、示例、HTML/PDF/DOCX 效果
- 丰富 `Outputs`：单文件 HTML、报告输出目录布局、清单格式
- 在首页增加 “Built for Agent-to-Human reporting” 定位说明
- 文档站生成 `llms.txt` / `llms-full.txt`，方便 Agent 检索
- 提供可直接复制给 Agent 的 `AGENTS.md` / skill 片段
- 当前文档示例补齐每个报告组件的 rendered + source 示例

### 9.2 模板库

在 `fixtures/` 或 `templates/` 下提供：

```text
templates/
  status-report/
  research-report/
  decision-memo/
  code-review-report/
  incident-postmortem/
  experiment-report/
```

每个模板包含：

- `report.md` 示例
- 推荐 front matter
- 渲染效果（由测试或站点展示）
- README 说明适合什么场景

## 10. 测试策略

新增测试类别：

- **Diagnostics 契约测试**：稳定错误码、JSON 结构、退出码
- **Single-file HTML 测试**：无外部 `href/src` 依赖、包含 inline SVG、可离线打开
- **Report 组件渲染测试**：每个组件在 HTML/DOCX 中各有一组测试；PDF 做 smoke test
- **模板 golden/snapshot 测试**：模板渲染产物结构稳定
- **安全测试**：原始 HTML、危险 URL、路径穿越、远程资源拦截
- **Server/MCP 测试**：启动端口、SSE 刷新、工具返回 JSON、拒绝越界目录
- **回归**：现有文档站 `flowdoc build` 行为不变；`ai-agent-book/flowdoc-content` 可继续作为大型真实样例测试

## 11. 分阶段实施计划

### Phase 0：基础整理（无行为破坏）

- 抽出 `Diagnostic` 类型和诊断收集器
- 将扩展渲染能力表/目标能力显式化
- 为 `check` 准备可复用的解析入口
- 保证现有测试、文档站和 book 输出不回归

### Phase 1：Agent Report MVP

- `flowdoc report` 单文件 HTML
- 报告 front matter schema + 封面/元数据/状态条
- `summary`、`status`、`metrics`、`actions`、`decision` 五个 block
- `flowdoc check --json`
- `flowdoc init --template`（至少 2 个模板：status-report、decision-memo）
- 文档：Agent reporting、Agent integration、Report blocks
- 安全默认值：sanitize、CSP、本地资源限制

### Phase 2：实时工作流

- `flowdoc serve --watch` + SSE 刷新
- MCP server（render/check/preview）
- `details`、`evidence`、`datatable`
- CSV/JSON 数据表支持
- 版本快照与简单 diff

### Phase 3：可视化与生态

- 轻量 SVG 图表（柱状/折线/饼/热力/进度）
- 图/表编号与交叉引用
- 插件扩展注册 API
- 审阅批注/审批状态回传
- 自定义报告品牌主题
- 可选 Slides 输出

## 12. 待讨论的关键问题

1. **`report` 输入是单文件还是目录/多文件章节？** 两者都支持还是首版先单文件？
2. **报告组件语法是否采用 `:::name key="value"`？** 需要统一属性解析与嵌套规则。
3. **MCP server 放主包还是单独包？** 建议主包内 `flowdoc mcp` 起步，后续可拆。
4. **单文件 HTML 是否包含交互脚本？** 建议第一版保留极少量必要脚本（主题/折叠），提供 `--no-script` 严格离线模式。
5. **远程资源默认策略**：默认禁止还是 warning + 允许 flag？建议默认禁止，保证离线可复现。
6. **报告元数据字段命名**：`agent` / `generatedAt` / `status` / `sources` 是否作为首个稳定 schema？
7. **DOCX 报告样式**：是否需要专门的 `report` 封面与状态条主题，还是复用现有主题系统？

## 13. 成功标准（MVP）

- Agent 只需提供 Markdown + front matter，无需手工排版即可得到单文件 HTML/PDF/DOCX
- Agent 可通过 `flowdoc check --json` 自动发现并修复至少 80% 常见文档错误
- 专家打开单文件 HTML 无需服务器、无外部依赖，5 秒内看清结论、状态、风险、行动项
- PDF/DOCX 保持相同的信息结构和主题风格
- 现有 `flowdoc build` 文档站功能零回归
