# 自习图书馆学习界面改版 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将所有登录后学习页面统一为暖纸色与森林绿的「自习图书馆」体验，并让总览优先呈现今日任务和下一步行动。

**Architecture:** 复用项目现有 Tailwind、shadcn 和语义 CSS 变量，在全局主题层定义一致的纸面色、文字、边框和状态色；保留现有页面与业务数据获取方式，按页面职责调整布局与组件层次。桌面与移动端共享相同信息优先级，只有排列和收纳方式不同。

**Tech Stack:** Next.js 16 App Router、React 19、TypeScript、Tailwind CSS 4、shadcn/ui、现有 CSS 主题变量、Vitest、ESLint。

## Global Constraints

- 保留现有业务规则、数据库字段、服务端数据获取和 AI 行为。
- 复用现有 Tailwind/shadcn 组件和语义主题令牌；不要在页面散落重复的硬编码颜色。
- 登录后统一暖纸白、森林绿、浅鼠尾草绿和低饱和琥珀色的语义映射。
- 主要状态必须同时通过文字或图标表达，不能只依赖颜色。
- 桌面与手机的核心学习操作都必须可直接找到；移动端不使用悬停作为唯一交互。
- 尊重 `prefers-reduced-motion`，避免增加远程字体或不必要的依赖。
- 本项目 Next.js 版本存在 breaking changes；如需使用 Next.js API，先查 `node_modules/next/dist/docs/` 对应指南。

---

## File Map

- `src/app/globals.css`：全局语义颜色和纸面主题视觉令牌。
- `src/app/(dashboard)/layout.tsx`：登录后页面的共享容器/背景框架（如现有结构允许，优先小改）。
- `src/components/layout/top-nav.tsx`：主导航名称、当前页状态、桌面与移动端信息层级。
- `src/app/(dashboard)/dashboard/page.tsx`：学习总览页面入口。
- `src/components/focus-room/rainforest-focus-room.tsx`、`src/components/focus-room/focus-timer.tsx`、`src/components/focus-room/local-todo-panel.tsx`、`src/components/focus-room/pomodoro-station.tsx`：现有计时、自习待办和环境能力；仅在总览/专注职责拆分必需时调整。
- `src/app/(dashboard)/plans/page.tsx`、`src/components/plans/plan-list.tsx`、`plan-card.tsx`、`plan-form.tsx`、`plan-detail.tsx`、`plan-drawer.tsx`：计划列表、详情和编辑布局。
- `src/app/(dashboard)/checkin/page.tsx`、`src/app/(dashboard)/statistics/page.tsx`、`src/components/statistics/stats-summary.tsx`、`src/components/calendar/heatmap.tsx`：打卡与复盘视图。
- `src/app/(dashboard)/docs/page.tsx`、`src/app/(dashboard)/docs/docs-client.tsx`、`src/app/(dashboard)/statistics/page.tsx`、`src/components/profile/profile-header.tsx`、`src/components/profile/avatar-picker.tsx`、`src/components/settings/profile-form.tsx`、`src/components/settings/password-form.tsx`：资料和个人设置主题一致性。`/profile` 当前只是重定向到 `/statistics`，不应在该路由虚构设置页面。
- 对应既有组件测试；新增布局行为测试时放在 `tests/`，不为纯样式类名编写脆弱快照测试。

## Task 1: 建立统一的自习图书馆语义主题

**Files:**
- Modify: `src/app/globals.css`
- Test: `tests/` 中现有主题/场景测试（先检查是否已有；仅在存在可测语义行为时补测试）

**Interfaces:**
- Consumes: 现有 `--theme-*` 与 `--surface-*` CSS 自定义属性、`data-scene` 页面属性。
- Produces: 可供仪表盘组件使用的一组语义颜色和表面令牌，保留组件对 `--background`、`--card`、`--primary` 等 shadcn 变量的依赖。

- [ ] **Step 1: 盘点登录后页面实际使用的主题令牌**

运行：`rtk rg -n "data-scene|--theme-|--surface-|bg-background|text-foreground" src/app src/components`

记录仍依赖雨林深色/玻璃表面的组件，确定要统一替换的语义层，避免只改全局背景却留下不可读的半透明卡片。

- [ ] **Step 2: 在语义变量层定义暖纸主题**

在 `globals.css` 的主题语义区设置暖纸白背景、深墨绿正文、纸白卡片、森林绿主操作、鼠尾草绿次级状态、轻暖提示、低对比边线和轻阴影。所有组件色彩映射继续引用语义变量，不在页面局部重复定义色值。

- [ ] **Step 3: 清理全局动效和可读性边界**

为新增或调整的过渡设置短时长，并在 `prefers-reduced-motion: reduce` 下移除非必要动画。确保正文、 muted 文本、边框和状态标记的对比度满足可读要求。

- [ ] **Step 4: 检查主题变量在核心组件中的实际效果**

运行：`rtk npm run typecheck` 与 `rtk npm run lint`

人工检查总览、计划、专注、复盘各一处代表组件；如组件仍使用雨林专属背景，通过主题变量替换，而不是扩大重构。

## Task 2: 统一登录后导航和页面容器

**Files:**
- Modify: `src/components/layout/top-nav.tsx`
- Modify: `src/app/(dashboard)/layout.tsx`
- Test: `tests/` 中导航/布局相关测试（若现有测试未覆盖当前页状态，增加纯函数级测试）

**Interfaces:**
- Consumes: 现有 pathname、`STATIC_NAV` / `STATIC_FULL_NAV`、通知/聊天室/头像菜单组件。
- Produces: 一致的「学习总览、学习计划、专注自习、学习复盘」导航标签与当前页状态，保持既有路由和工具组件接口。

- [ ] **Step 1: 核对导航标签与对应路由**

运行：`rtk sed -n '1,260p' src/components/layout/top-nav.tsx`，并读取 `src/app/(dashboard)/layout.tsx`。保持每个链接指向已有路由；不要新增未实现的“专注”或“复盘”路由。

- [ ] **Step 2: 将桌面导航视觉映射到纸面主题**

保留品牌和右侧工具入口，使用低噪声导航底色、清晰的 active 状态和可读文字；移除对 `text-white`、白色半透明边框的硬依赖，改用语义令牌。

- [ ] **Step 3: 调整移动导航的主次关系**

确保四个主要学习入口在菜单中靠前，通知/聊天室/个人菜单仍可访问但不与主导航混排；页面变更时保持菜单正常关闭。

- [ ] **Step 4: 统一内容宽度与页面起始间距**

调整共享 dashboard 容器，建立统一的最大宽度、横向留白和标题起始间距。不要给文档编辑器、沉浸式专注页施加会破坏其专属宽度的全局限制。

- [ ] **Step 5: 验证路由和窄屏布局**

运行：`rtk npm run typecheck` 与 `rtk npm run lint`。检查桌面导航 active 状态，以及 375px 宽视口下无横向溢出、菜单可点击。

## Task 3: 重排学习总览，突出今天与下一步

**Files:**
- Modify: `src/app/(dashboard)/dashboard/page.tsx`
- Modify: `src/components/focus-room/rainforest-focus-room.tsx`
- Modify: `src/components/focus-room/local-todo-panel.tsx`
- Modify: `src/components/focus-room/focus-timer.tsx`
- Test: `tests/` 中与 focus room/todo 数据交互相关的既有测试

**Interfaces:**
- Consumes: 现有 dashboard loader、待办数据、专注会话和 `RainforestFocusRoom` 交互接口。
- Produces: 总览首屏的今日任务列表与下一项专注入口；保持计时器启动/暂停、待办完成、场景选择及声音控制的现有行为。

- [ ] **Step 1: 追踪 `RainforestFocusRoom` 的 props、数据来源与交互**

读取 dashboard 页面和专注房组件，列出计时、待办、声音、背景/场景、退出操作及其状态所有者。复用当前数据，不添加新的 API 或数据库字段。

- [ ] **Step 2: 先组织页面区块**

把总览内容按以下顺序组合：问候/日期、今日清单及完成数、下一项任务与主按钮、本周计划进度、连续学习记录、辅助工具。桌面主内容与行动卡并列；手机按相同顺序单列。

- [ ] **Step 3: 保持自习室能力并降低其首屏权重**

将现有沉浸场景和完整计时控制保留为快捷入口或下方专注模块；总览只显示启动下一项所需的最少信息。计时状态和待办完成状态仍使用原有组件/回调。

- [ ] **Step 4: 用可读纸面卡片替换深色玻璃样式**

将硬编码的白字、半透明深背景和强模糊改为主题语义样式。完成状态同时保留勾选图标/状态文案。

- [ ] **Step 5: 验证今日任务行为和窄屏顺序**

运行相关 Vitest 文件、`rtk npm run typecheck` 与 `rtk npm run lint`。手工确认点击完成仍更新原待办，开始专注仍进入原计时流程。

## Task 4: 统一计划列表、详情和工作台

**Files:**
- Modify: `src/app/(dashboard)/plans/page.tsx`
- Modify: `src/app/(dashboard)/plans/[id]/page.tsx`
- Modify: `src/components/plans/plan-list.tsx`
- Modify: `src/components/plans/plan-card.tsx`
- Modify: `src/components/plans/plan-form.tsx`
- Modify: `src/components/plans/plan-detail.tsx`
- Modify: `src/components/plans/plan-drawer.tsx`
- Modify: `src/app/(dashboard)/plans/[id]/studio/studio-client.tsx`（仅主题适配确有需要时）
- Test: 计划/任务相关现有 route、sync 和组件测试

**Interfaces:**
- Consumes: 现有 Prisma 页面数据、计划/任务 actions 与组件 props。
- Produces: 当前计划优先、阶段进度可见、任务状态/日期/时长易读的布局；所有创建、编辑、完成和 drawer 交互签名保持不变。

- [ ] **Step 1: 读取计划列表、详情和任务现有交互**

确认活动计划排序、空状态、新建入口、阶段数据、任务完成和详情抽屉的真实数据结构。实现时只重排已有信息。

- [ ] **Step 2: 调整计划列表层级**

顶部放页面标题和创建入口；当前进行中的计划优先，卡片显示计划名、阶段、进度和下一任务；已完成/暂停计划降低权重并放入后续区块。

- [ ] **Step 3: 调整计划详情阅读顺序**

按目标、阶段、任务展示；每项任务把状态、计划日期和预计投入时间放在一组；任务完成操作仍使用既有 action。

- [ ] **Step 4: 调整表单和抽屉的纸面样式**

统一 label、输入、错误信息、按钮和抽屉间距。保留表单字段与校验规则，不在创建流程加入新统计。

- [ ] **Step 5: 验证计划变更**

运行计划/任务相关 Vitest 文件、`rtk npm run typecheck` 与 `rtk npm run lint`。检查空计划、长标题、任务较多的详情和手机单列任务行。

## Task 5: 让专注页保持单一主任务

**Files:**
- Modify: `src/components/focus-room/rainforest-focus-room.tsx`
- Modify: `src/components/focus-room/focus-timer.tsx`
- Modify: `src/components/focus-room/pomodoro-station.tsx`
- Modify: `src/components/focus-room/local-todo-panel.tsx`
- Test: `tests/` 中计时/专注会话相关既有测试

**Interfaces:**
- Consumes: 现有计时器状态、专注 session API、待办面板和环境声音/场景控制。
- Produces: 当前任务、计时器和开始/暂停/结束作为视觉中心；次要设置和待办可折叠，所有计时与持久化行为不变。

- [ ] **Step 1: 标记计时器状态机及结束流程**

确认初始、运行、暂停、结束各状态对应的现有回调和 session 写入，避免样式重排改动计时语义。

- [ ] **Step 2: 突出计时器和当前任务**

在专注视图中把当前任务标题、简短目标、剩余时间和主控件放在中心区域；提供清晰的开始/暂停/结束按钮层级。

- [ ] **Step 3: 收纳待办、声音和场景控制**

待办面板默认折叠或位于主控件下方；环境音和场景控制置于边缘/二级面板，确保键盘与触屏都可操作。

- [ ] **Step 4: 添加温和的结束反馈表现**

复用现有结束状态展示完成反馈和返回入口；不新增打卡奖励、惩罚或统计规则。

- [ ] **Step 5: 验证计时与移动端**

运行相关 Vitest 文件、`rtk npm run typecheck` 与 `rtk npm run lint`。手工验证开始、暂停、继续、结束、异常退出行为和 375px 视口。

## Task 6: 统一打卡和学习复盘

**Files:**
- Modify: `src/app/(dashboard)/checkin/page.tsx`
- Modify: `src/app/(dashboard)/statistics/page.tsx`
- Modify: `src/components/statistics/stats-summary.tsx`
- Modify: `src/components/calendar/heatmap.tsx`
- Modify: `src/app/(dashboard)/checkin/checkin-button.tsx`
- Test: `tests/checkin-streak.test.ts` 及现有 statistics/checkin 页面测试

**Interfaces:**
- Consumes: 现有打卡 action、streak 计算、学习时长/任务统计和热力图数据 props。
- Produces: 轻量打卡操作、优先级清晰的周/月摘要和可读趋势图；不改变统计口径与打卡规则。

- [ ] **Step 1: 盘点指标来源和统计口径**

读取两个页面的 server data query 和 summary/heatmap props，记录字段与定义，禁止在视觉改版中重算或改名导致口径漂移。

- [ ] **Step 2: 建立复盘摘要层级**

顶部优先展示本周/本月学习时长、完成任务数和连续天数；选择一个主指标，其余为辅助指标；保留现有筛选周期。

- [ ] **Step 3: 重排热力图与趋势图**

把日历/热力图放在趋势分析主区域，支持已有的日期详情交互；图表色阶使用语义变量，tooltip/图例显示文字数值。

- [ ] **Step 4: 统一打卡按钮和完成反馈**

使用主色按钮和明确的已打卡状态，提供鼓励性短反馈，不强调断签惩罚。

- [ ] **Step 5: 验证统计显示与窄屏图表**

运行 streak 与页面相关测试、`rtk npm run typecheck` 与 `rtk npm run lint`。手工核对零数据、长周期和窄屏日期轴。

## Task 7: 适配资料、知识库和个人设置

**Files:**
- Modify: `src/app/(dashboard)/docs/page.tsx`
- Modify: `src/app/(dashboard)/docs/docs-client.tsx`
- Modify: `src/app/(dashboard)/statistics/page.tsx`（仅当个人资料/能量设置实际在此页面展示）
- Modify: `src/components/profile/profile-header.tsx`
- Modify: `src/components/profile/avatar-picker.tsx`
- Modify: `src/components/settings/profile-form.tsx`
- Modify: `src/components/settings/password-form.tsx`
- Modify: `src/components/settings/actions.ts`（仅当现有保存反馈组件样式或状态需要配合）
- Modify: `src/components/agent/knowledge-base.tsx`（若它承载登录后知识库页面主题）
- Test: 现有 docs、profile、knowledge route/组件测试

**Interfaces:**
- Consumes: 现有资料列表、上传/检索入口、用户资料与密码表单 props/actions。
- Produces: 统一的纸面阅读、列表和分组表单布局；保持上传、检索、头像和保存接口不变。

- [ ] **Step 1: 识别资料列表与阅读区域的主要操作**

确认最近使用、分类、搜索/上传和知识库操作当前入口；把常用操作置于标题附近，列表和正文沿用统一主题。

- [ ] **Step 2: 建立资料列表与正文阅读宽度**

列表突出标题、最近使用和分类；正文采用适合阅读的最大行宽和段落间距；编辑工作台保留其双栏所需的专属空间。

- [ ] **Step 3: 分组个人设置表单**

按个人资料、头像和安全设置分组；每组有标题、字段说明和清晰保存状态，复用 `src/components/settings/` 中现有 form state 与 action。`/profile` 是到 `/statistics` 的重定向，只调整统计页面中实际承载的个人信息入口，不改变重定向行为。

- [ ] **Step 4: 验证上传、保存和窄屏阅读**

运行 docs/profile/knowledge 相关测试、`rtk npm run typecheck` 与 `rtk npm run lint`。检查表单错误、保存成功反馈和长文阅读。

## Task 8: 跨页面一致性与响应式验收

**Files:**
- Modify: 本计划中尚未统一的登录后页面与共享 UI 组件
- Test: 现有全部 UI/route 测试

**Interfaces:**
- Consumes: Tasks 1–7 完成后的主题令牌、共享导航和页面组件。
- Produces: 所有登录后主页面一致的排版、色彩、按钮优先级、响应式顺序和可访问状态表达。

- [ ] **Step 1: 搜索残留雨林/玻璃硬编码样式**

运行：`rtk rg -n "text-white|bg-white/|border-white/|backdrop-blur|#0c1f19|#d7ef83" 'src/app/(dashboard)' src/components/layout src/components/focus-room src/components/plans src/components/profile src/components/statistics`

逐项判断是否为刻意保留的品牌/沉浸状态；登录后普通页面不应遗留导致明暗冲突的硬编码样式。

- [ ] **Step 2: 检查所有登录后入口和空状态**

逐页打开 `/dashboard`、`/plans`、`/plans/[id]`、`/checkin`、`/statistics`、`/docs`、`/profile`，检查加载、空数据、错误、成功和主要交互状态。

- [ ] **Step 3: 完成响应式与无障碍检查**

在 375px 手机、768px 平板和桌面宽度检查无横向溢出、焦点可见、触控目标可用、文字对比和减少动态效果。

- [ ] **Step 4: 运行项目验证命令**

运行：`rtk npm run typecheck`、`rtk npm run lint`、`rtk npm test`

修复由改版引起的问题；若已有无关失败，记录失败名称和复现结果，不扩大到无关修复。

- [ ] **Step 5: 复核验收标准**

对照 `docs/superpowers/specs/2026-12-09-learning-library-ui-design.md` 的验收标准逐项确认：主题一致、总览先行动、页面职责清晰、原能力入口保留、手机可用且状态不只依赖颜色。
