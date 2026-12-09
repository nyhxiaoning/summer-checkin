# Summer Checkin：AI Agent 项目学习与面试说明

> 用途：从真实代码理解项目的 AI Agent 技术链路，建立从前端交互、后端编排、模型接入、RAG、记忆、数据服务到评测与面试表达的学习地图。本文描述的是仓库当前实现与证据边界，不把规划中的能力写成已上线事实。
>
> JD 适配说明：本仓库没有找到独立 JD 文件。因此“岗位能力映射”先按常见 AI Agent / RAG 应用工程岗位整理；拿到目标 JD 后，应逐条补充关键词、优先级和对应项目证据。

## 1. 项目定位：面试时怎么定义它

**一句话定位**：Summer Checkin 是一个全栈学习成长平台；我在其中把模型接入扩展成一套有工具执行、用户上下文、知识检索、长期记忆、流式交互、持久化和成本控制的 AI Agent 应用链路。

**它解决的问题**：学习计划、专注、任务、打卡和资料原本分散。AI 既需要理解用户当前学习状态，也需要查询个人资料，并在权限范围内帮助用户创建计划、拆分任务、管理待办和追踪进度。

**不要把项目说成**：自研基础模型、通用多 Agent 平台、生产级企业知识中台或已证明达到某个线上准确率。当前证据支持的是面向个人学习场景的 Agent 应用工程；线上规模、用户效果与 SLA 数据缺失。

### 当前项目事实与边界

| 能力 | 当前实现 | 证据位置 | 状态边界 |
|---|---|---|---|
| Agent 对话 | 一个统一 AI API，支持 agent/plan/doc 场景，流式 UI 消息、工具调用与持久化 | `src/app/api/ai/route.ts`、`src/components/agent/rainforest-explorer.tsx` | 代码与测试存在；生产质量指标缺失 |
| 学习 Agent(经典Agent循环范式,也叫做ReAct 类流程) | Observe(观察) → Analyze(分析) → Plan(目标) → Execute(执行)，记录运行和步骤 | `src/lib/agent/runtime.ts`、`src/lib/agent/types.ts`、`AgentRun/AgentStep` | 具备规则兜底；线上定时运行稳定性资料缺失 |
| RAG | 上传文档、切片、embedding、pgvector 召回、cross-encoder 重排 | `src/lib/knowledge-upload.ts`、`src/lib/rag/` | 有评测脚本；没有可引用的正式基线结果 |
| 记忆/上下文 | 会话状态与滚动摘要、相关历史检索、长期记忆抽取/检索/生命周期 | `src/lib/context/`、`src/lib/memory/` | 代码及验证脚本存在；长期运行运维数据缺失 |
| 模型集成 | HIGH/LOW/Embedding/Rerank 分链，错误分类、降级、用量记录 | `src/lib/model-pool.ts` | 状态主要在进程内；真实 provider 端到端证据有限 |
| 数据服务 | Next.js Route Handlers、Prisma、PostgreSQL/pgvector；WebSocket sidecar | `src/app/api/`、`src/lib/prisma.ts`、`server/` | 部署配置存在；生产备份、告警和容量报告缺失 |

## 2. 架构总览：一次 Agent 对话怎么走

```text
浏览器 Agent UI
  ├─ useChat：消息状态、乐观展示、流式接收
  ├─ 会话列表/历史加载/知识库上传交互
  └─ Markdown 与工具调用过程渲染
        │ POST /api/ai（Better Auth Cookie）
        ▼
统一 AI Route
  ├─ 身份校验、surface/protocol 识别、会话归属校验
  ├─ 写入用户消息、额度前置检查
  ├─ buildConversationContext
  │    ├─ 最近原始消息 + AgentState 摘要/工作记忆/todo
  │    ├─ 当前计划/文档等 scene context
  │    └─ 长期记忆检索与历史搜索能力
  ├─ 按 surface 选择 prompt 组和工具白名单（fail-closed）
  └─ 模型池 HIGH 流式调用，最多 10 步
        ├─ 普通文本 → 流式返回
        ├─ tool call → 服务端工具执行 → tool result 回模型
        └─ searchKnowledgeBase → RAG：Embedding → pgvector → Rerank
        ▼
结束/持久化
  ├─ assistant message 的文本、parts/rawParts
  ├─ TokenUsage 用量记录
  └─ 长期记忆候选异步抽取
```

学习 Agent 的后台分析是另一种编排形态：`runLearningAgent()` 聚合学习数据与长期记忆，调用模型生成结构化分析和行动，再逐项执行可控 action，并写入 `AgentRun`/`AgentStep`。不要把它和对话中的 tool loop 混为同一条运行时。

## 3. 从前端到后端：交互、协议与数据服务

### 3.1 前端 Agent 交互

重点阅读：

- `src/app/agent/page.tsx`：Agent 页面入口和组件装配。
- `src/components/agent/rainforest-explorer.tsx`：`useChat`、发送请求、会话加载/切换、失败提示与流式消息状态。
- `src/components/ai/message-bubble.tsx`、`tool-call-box.tsx`、`markdown-renderer.tsx`：消息、工具状态和 Markdown 展示。
- `src/components/agent/knowledge-base.tsx`：上传、列表、删除/覆盖等知识管理交互。

前端不应该决定权限或可信数据。它负责交互状态和展示；身份、会话所有权、工具可用范围、参数校验和数据隔离都必须由服务端执行。流式 UI 消息协议保留 text/tool parts，工作台旧链路还支持纯文本协议，因此排查问题时先确认请求的 `protocol` 与 `surface`。

### 3.2 API 与数据服务

- **身份与权限**：Route Handler 通过 `getAuthUser()` 获取 session 用户；查询和写入把 `userId` 放到数据库条件中。工具工厂闭包注入 `userId` 只是便利，工具内部仍应执行 owner 条件。
- **服务边界**：`/api/ai` 负责编排；`/api/knowledge/documents` 管上传与文档列表；`/api/conversations` 管会话；领域逻辑沉淀在 `src/lib/`，避免把模型调用和数据库规则散进 React 组件。
- **持久化**：Prisma 管业务实体；pgvector 向量列通过 raw SQL 写入/检索；AI 对话、记忆、Agent 运行轨迹和 TokenUsage 均有各自数据模型。
- **并发与一致性**：知识库同一用户同名覆盖使用事务级 advisory lock；Embedding 在事务外完成，删除旧 chunks、写入新 chunks 和原文更新在同一事务里。这样慢外部调用失败时旧版本仍保留，提交时读者只见完整旧版或新版。
- **后台任务边界**：Memory 候选写入后异步处理并带重试/幂等；当前没有独立消息队列/worker 的证据，补偿依赖应用流程。回答时应称“异步候选处理”，不要称为 Kafka/Celery 队列。

## 4. Agent 设计：从“会聊天”到“能完成任务”

### 4.1 交互式工具 Agent

核心代码：`src/app/api/ai/route.ts`、`src/lib/tools/*`、`src/lib/tools/router.ts`。

1. 根据登录身份、会话和场景构造上下文。
2. 各工具工厂用 Zod 定义输入，闭包绑定用户 ID。
3. `pickTools(surface)` 依据 `agent`、`plan`、`doc` 场景筛选工具，新增工具默认不会自动暴露。
4. 模型可在最多 10 步中选择工具；工具运行后将结构化结果交给模型继续回答。
5. 前端展示工具过程；服务端保留 parts 并持久化完整消息。

**设计取舍**：工具调用赋予模型真实副作用能力，所以“模型决定做什么”和“服务端允许做什么”必须分离。工具白名单、schema、所有权校验、幂等/事务和执行步数上限共同形成护栏。副作用发生后不能因流中断就盲目重放整轮，否则可能重复创建任务。

### 4.2 学习 Agent 工作流

核心代码：`src/lib/agent/runtime.ts`、`types.ts`、`service.ts`、`report.ts`。

```text
Observe（聚合计划、任务、打卡、专注等数据）
  → Analyze（LLM 分析，Zod 校验；失败走规则兜底）
  → Plan（生成结构化行动）
  → Execute（按 action 类型调用明确业务函数）
  → AgentRun / AgentStep 留痕并生成通知/报告
```

这是一种有明确边界的 workflow agent：模型参与分析与提出行动，但执行阶段由应用代码按 action 类型裁决，而不是让模型直接执行任意 SQL 或任意代码。面试要准备说明每种 action 的允许副作用、校验规则、失败状态和是否可重试。

### 4.3 Agent 质量和安全检查点

- 工具参数：必填、范围、枚举、长度、关联对象归属。
- 工具授权：按场景最小暴露，读写能力分离；危险写操作是否需要用户确认，应以实际产品流程为准。
- 执行安全：超步数停止、幂等、事务边界、重试预算、流中断处理。
- 输出校验：结构化结果做 schema parse；无效模型 JSON 进入可观测 fallback。
- 用户数据：提示词中的内容视为不可信输入；文档可能包含 prompt injection，工具授权不能由文档或模型输出改变。
- 质量闭环：记录模型、工具、错误类别和运行轨迹；准备代表性任务集，比较成功率、人工评分、工具参数正确率、延迟和成本。

## 5. RAG 与知识管理：端到端数据链路

### 5.1 入库链路

```text
用户上传 md/txt/pdf/docx 或粘贴文本
  → GET/POST /api/knowledge/documents（登录校验、大小/格式校验）
  → PDF/DOCX 文本抽取（Python 子进程，有超时）
  → Markdown 按标题切片；普通文本按长度/重叠切片
  → Embedding 模型批处理（每批最多 10 条，维度 1024）
  → 事务级锁 + 事务写入 chunks 向量与原文记录
```

证据：`src/app/api/knowledge/documents/route.ts`、`src/lib/knowledge-upload-guard.ts`、`src/lib/knowledge-upload.ts`、`src/lib/rag/chunk.ts`、`src/lib/rag/client.ts`、`prisma/schema.prisma`。

约束包括请求/文件大小、文本长度、chunk 数、Embedding 数量和向量维度。重传同一用户同名文档定义为覆盖。务必解释事务为何不包住 Embedding：网络请求慢且可能失败，放入事务会长时间占连接；Embedding 成功后再短事务替换数据，旧版本在失败时不丢。

### 5.2 查询链路

```text
Agent 决定调用 searchKnowledgeBase
  → createRAGTool(userId) 固定用户边界
  → query embedding
  → pgvector cosine distance 检索候选（默认至少 20 条候选）
  → cross-encoder rerank
  → 返回 Top-K chunk、来源、分数来源与召回信息
  → tool result 回到模型，模型组织带上下文的答案
```

证据：`src/lib/tools/rag-tools.ts`、`src/lib/rag/search.ts`、`retriever.ts`、`rerank.ts`、`src/lib/model-pool.ts`。

向量召回解决语义相近候选发现，重排模型对 query-document 配对打分，再决定最终排序。重排失败时退化为向量顺序，检索仍可用。`scoreSource` 区分 rerank 分数和向量相似度，两种分数不可直接比较。系统 prompt/工具结果需要保留来源信息，方便答案归因。

### 5.3 知识管理生命周期

知识管理不只是“上传一次”：用户可查看文档清单、覆盖同名文档、删除文档；检索工具能列出可用文档并限定来源。内容、chunk、embedding、用户 ID、来源名需要保持一致。向量模型或维度变更时必须重建向量并验证索引兼容，不能混用不同 embedding 空间。

当前代码边界：支持 md/txt/pdf/docx 的文本知识入库；不能据此声称 OCR 图片、网页抓取、自动增量同步、知识图谱或企业级权限继承已实现。

### 5.4 RAG 评测

仓库有 `scripts/eval-rag.ts` 和 `eval/rag/README.md`，支持标注原文 evidence，比较切片配置与 rerank pool，输出 Hit@K、Recall@20、MRR@5、NDCG@5，并把 no-answer 样例单独看待。这是面试里很有价值的工程化设计，但**脚本存在不等于有指标成果**。应自己执行一轮，保存语料版本、题集、模型、参数、指标、延迟和成本，再报告数字。

评测集要覆盖事实、概念、跨段/跨文档和无答案题；区分检索质量与最终回答质量。进一步可加入 groundedness/faithfulness、引用正确率、拒答率和人工盲评。阈值只有在校准数据上验证后才能用于拒答。

## 6. 模型调用与模型集成

重点文件：`src/lib/model-pool.ts`、`src/lib/ai-error.ts`、`src/lib/usage.ts`、`src/lib/rag/client.ts`。

### 6.1 模型适配层

项目采用 AI SDK + OpenAI-compatible provider 的方式统一调用不同厂商，并为需要特定协议的 rerank 配置独立端点。业务调用者声明用途/档位，由模型池统一处理模型选择、provider client、错误分类、重试/切换与 usage 记录。

| 调用类型 | 用途 | 关注的契约 |
|---|---|---|
| HIGH 文本/流式 | 用户 Agent、工作台 | 质量优先、首块失败前置探测、避免返回空流 |
| LOW 文本 | 标题、摘要、拆分等较轻任务 | 成本/延迟优先，可接受质量较低 fallback |
| Embedding | RAG 与记忆向量化 | 所有候选模型都必须保持 1024 维兼容 |
| Rerank | Top 候选精排 | 独立 endpoint/protocol、超时与向量排序降级 |

模型池根据配额、限流、模型不可用、暂时网络故障等分类处理。流式请求有一个特殊问题：SDK 可能先返回 stream 对象、随后把 provider 错误放进流，因此代码检查第一个真实 provider chunk，再决定是否切换模型。已开始向客户端输出后则不能安全重放可能含副作用的整轮。

### 6.2 成本和用量

`TokenUsage` 按用户、surface、tier、model 等维度记录使用量；交互请求在调用前进行额度检查。系统后台任务也记录调用，但不一定计入用户交互额度。面试回答应区分“记账/限制”与“精确财务成本”：如果供应商返回 usage 缺失、模型单价变化或失败尝试计费规则不同，仍需单独校准。

### 6.3 密钥与配置

真实密钥只存在于环境变量/部署密钥，不写入代码或学习文档。部署配置需要同时核验模型 API key、embedding key、数据库连接和模型 endpoint；启动成功并不能证明每条 AI 链路可用。具体模型环境变量以 `src/lib/model-pool.ts` 的 provider 配置为准，部署变量以 Docker 与部署脚本为准；分享材料不要粘贴密钥值。

### 6.4 可讨论的权衡

- 多模型降级提升可用性，但模型质量、延迟、价格和输出风格不完全一致。
- 进程内冷却实现简单，但多实例状态不共享、重启即丢；要水平扩展可考虑共享健康状态或 provider circuit breaker 服务。
- Embedding 维度固定简化 schema 与检索，但换模型要做完整重嵌入迁移。
- Rerank 增加网络时延和费用；应在召回候选足够多时启用，并用离线指标/在线采样验证收益。

## 7. 记忆与上下文工程

面试中将三类信息分开讲：

1. **短期上下文**：当前消息窗口和最近对话，用于即时连续性。
2. **会话状态**：`AgentState` 中的滚动摘要、working memory、todo list，通过版本更新/冲突重试维护。
3. **长期记忆**：从助手对话异步产生候选，门控、抽取、校验、选择、写入、检索和生命周期维护；记忆可以按语义召回并注入上下文。

上下文构建在 `src/lib/context/builder.ts`，长期记忆模块在 `src/lib/memory/`。历史搜索和文档 RAG 是不同索引/不同语义：前者找过去对话，后者查用户上传资料。不能仅因“都用了向量”就说它们是同一套知识库。

需要掌握的失败模式：摘要压缩丢信息、过期记忆、冲突记忆、重复记忆、跨用户泄漏、注入提示词、记忆抽取误判、embedding 模型变更。设计上需要保留来源、时间、置信度/类型、失效机制、用户更正入口和删除语义。

## 8. 数据模型与核心服务地图

| 数据域 | 代表模型/模块 | 用途 |
|---|---|---|
| 学习业务 | Plan、PlanTask、Checkin、StudyRecord、Todo | 为 Agent 分析提供事实，也承接工具写入 |
| 对话 | Conversation、ConversationMessage、AgentState | 会话元数据、消息 parts、摘要与会话工作状态 |
| 运行轨迹 | AgentRun、AgentStep | 后台学习 Agent 的执行状态与分步结果 |
| 知识库 | DocumentChunk、KnowledgeDoc | chunk 向量/来源以及原始文档内容 |
| 长期记忆 | Memory、MemoryEvent、MemoryCandidate | 记忆内容、变更审计、待处理候选 |
| 用量 | TokenUsage | 归因调用量和实现额度控制 |

数据服务主线是：API 做身份与请求边界，领域模块承载业务规则，Prisma 执行关系数据访问，必要时 raw SQL 衔接 pgvector；工具层让模型以受限方式访问这些服务。数据库结构和手工 SQL 变更流程有历史漂移风险，生产迁移台账、回滚与备份演练需要单独补证。

## 9. 面试介绍稿

### 30 秒版本

我做的是 Summer Checkin，一个全栈学习成长平台。项目里我重点建设了 AI Agent 链路：前端通过流式对话呈现文本和工具执行过程；后端统一完成身份校验、上下文构建、按场景裁剪工具、模型调用和消息持久化。Agent 可以在权限范围内读写计划、任务和待办，也能按需调用个人知识库 RAG。RAG 包含文档解析、分块、1024 维 embedding、PostgreSQL pgvector 召回和 cross-encoder 重排；同时有长期记忆、模型降级和 token 用量控制。我的重点是把模型能力放进可控、可追踪的数据与工具边界里。

### 2 分钟版本（按 STAR 组织）

- **背景**：学习产品已有计划、任务、打卡和专注数据，用户希望 AI 能根据真实进度给建议，而不是只做通用问答。
- **目标**：让 AI 能读懂当前学习上下文、查询个人资料，并在明确权限下执行有限的产品操作；对话可流式呈现并能恢复历史。
- **方案**：以统一 `/api/ai` 作为编排入口；按 agent/plan/doc 选择工具白名单；使用模型池封装 provider 和降级；把文件入库与查询拆成 RAG 管道；短期会话状态与长期记忆分开管理；将消息、Agent 执行和 token usage 持久化。
- **关键工程决策**：同名知识文档覆盖时先在事务外完成 embedding，再用 advisory lock 和数据库事务整体替换；重排失败保留向量召回能力；模型流在首块错误时先切换，已经开始产生工具副作用后不重放整轮。
- **结果**：仓库具备对应实现、针对关键边界的测试和 RAG/Memory 验证脚本。具体线上效果、质量指标、成本节省和用户规模目前没有可引用证据，面试时不虚报数字。

### 可以拿来深挖的工程问题

1. **为什么不把所有数据一次性塞进 prompt？** 上下文有限、费用随 token 增长且数据更新会过期；采用近期消息、摘要、相关记忆、场景上下文和按需工具检索组合。
2. **为什么工具不全量开放？** 不同场景写权限不同；fail-closed 的白名单降低误操作面，新增工具必须显式授权。
3. **RAG 为什么要重排？** 向量相似度适合候选召回，cross-encoder 对 query 与候选联合打分，更适合精排；最终要通过评测判断成本是否值得。
4. **如何保证文档覆盖不产生混合版本？** embedding 在事务外；同用户同名文档锁定；删除 chunks、插入新 chunks、更新原文在一个事务中提交。
5. **模型失败怎么降级？** 按错误类别切换或冷却模型；流开始前检测真实 provider chunk；重排失败回退向量序。已经发生副作用的工作流不可盲目重试。
6. **怎么证明 RAG 有效？** 用有原文证据的题集看 Hit@K/Recall/MRR/NDCG，同时单独看 no-answer；回答是否忠实还需引用正确率/人工评分。
7. **多用户数据如何隔离？** 从 session 得到身份，文档、chunk、记忆、会话和工具数据库查询持续带 userId；不能信任客户端传入的 userId。
8. **这是不是多 Agent？** 当前证据支持对话工具 Agent 与独立学习 workflow；没有证据说明存在多个自治 Agent 协作、共享调度器或复杂 handoff，不要用“多 Agent 平台”包装。

## 10. 按顺序学习：从代码读到能讲

建议每阶段做一份自己的手写图/复述；不要只背名词。涉及运行验证的步骤是后续建议，本次没有执行。

| 阶段 | 学习主题 | 阅读顺序 | 产出/自测 |
|---|---|---|---|
| 1 | 产品与数据域 | `README.md` → `prisma/schema.prisma` → 学习业务 API | 画出学习业务数据如何进入 Agent |
| 2 | 前端流式交互 | agent page → `rainforest-explorer.tsx` → message/tool UI → `/api/ai` protocol | 解释 useChat 生命周期、加载历史与断线错误处理 |
| 3 | Agent 编排与工具 | `/api/ai/route.ts` → `tools/router.ts` → `tools/*` → `tests/tools-router.test.ts` | 画出 tool call/result 闭环和场景权限矩阵 |
| 4 | 模型适配 | `model-pool.ts` → `ai-error.ts` → `usage.ts` → model pool tests | 手画 HIGH/LOW/Embedding/Rerank 选择和失败状态机 |
| 5 | RAG 入库 | upload route/guard → parser scripts → chunk → embedding → transaction | 写清限制、覆盖语义、事务边界与向量维度契约 |
| 6 | RAG 查询与评估 | rag tool → search → retriever → rerank → `eval/rag/README.md` | 解释 Recall 与精排；实际跑评测并保留基线结果 |
| 7 | 上下文与记忆 | context builder/state/summarizer → memory extraction/retrieval/lifecycle | 画出短期、会话状态、长期记忆边界和删除策略 |
| 8 | 专用学习 Agent | `agent/runtime.ts` → `types.ts` → daily-run route → Agent tests | 按 Observe/Analyze/Plan/Execute 讲清结构化结果和 fallback |
| 9 | 数据可靠性与部署 | Prisma schema/SQL、Docker、Nginx、deployment docs | 复核数据库迁移、密钥、备份、健康检查、回滚证据 |
| 10 | 面试证据补强 | 代表性 RAG/Agent 用例、测试、真实运行日志与指标 | 产出 3 个案例：工具安全、RAG 质量、模型失败降级 |

### 每个模块都用同一套复习问题

- 用户从哪里触发？入口、调用顺序和边界在哪？
- 数据是什么形态，存哪里，按什么 key 隔离？
- 模型做决定的范围是什么，服务端做最终裁决的范围是什么？
- 外部依赖超时/限流/报错时，用户看到什么？数据是否部分提交？
- 哪个测试/脚本能证明？它没有证明什么？
- 如果流量、语料或团队规模扩大，最先需要改哪层？

## 11. 常见 Agent/RAG JD 对照（待 JD 原文校准）

| 常见岗位要求 | 项目可举证内容 | 面试前补强 |
|---|---|---|
| Agent workflow / tool calling | 工具工厂、场景路由、步骤上限；Observe/Analyze/Plan/Execute workflow | 准备工具副作用、审批、重试和 tracing 细节 |
| RAG pipeline | 文件处理、chunk、embedding、pgvector、rerank | 实跑评测，给出语料规模和可复现指标 |
| Prompt/context engineering | surface prompts、scene context、摘要、长期记忆 | 用案例解释上下文选择与 token 预算 |
| 多模型集成 | provider 适配、模型分档、错误分类和降级 | 准备质量/延迟/成本的切换依据与真实故障证据 |
| 后端工程 | Next.js API、Prisma/Postgres、鉴权、事务、并发锁 | 讲清迁移治理和生产运维缺口 |
| 前端 AI UX | useChat、流式 parts、工具状态、历史对话、知识库 UI | 准备断连/取消/重复发送/中断恢复的行为细节 |
| 评测与可观测 | 测试集、RAG 评测脚本、AgentRun/Step、TokenUsage | 补实际指标、traceId、延迟/错误率/告警链路 |
| 安全 | userId 数据隔离、输入 schema、工具白名单、上传限制 | 补 prompt injection、敏感信息、删除/导出与审计方案 |

拿到具体 JD 后，将每条原文标为“强匹配/部分匹配/待补”，并只用仓库或可验证运行结果举证。JD 要求的 LangChain/LangGraph、Redis、Kafka、云向量库等若项目没有使用，应作为概念学习或后续迁移方案，不能写成项目技术栈。

## 12. 风险、证据缺口与补强优先级

### P0：面试数字必须真实

- **缺口**：没有统一的生产用户量、成功率、P95、成本、RAG 指标和用户反馈证据。
- **行动**：先用 `npx tsx scripts/eval-rag.ts --validate-only` 校验题目标注，再在安全的本地/测试语料执行评测；保存版本、题集和报告。另准备代表性 Agent 任务集，统计工具成功率、schema 通过率、完成率、延迟和失败类别。
- **验收**：面试中每个数字都能指向具体报告/脚本/时间范围；没有报告就不报数字。

### P1：线上架构与运行证据

- 模型池冷却/熔断状态为进程内状态，多实例共享能力需确认。
- 记忆异步处理未见独立 queue worker；检查补偿何时运行、失败候选如何运营。
- 生产数据库 migration、pgvector extension/索引、备份恢复与回滚演练需要最新记录。
- 请求级 trace、阶段延迟、模型错误率、RAG 空召回率、队列积压告警等证据不足。

### P2：岗位差异化补充

- 若 JD 强调 Python/Java 服务，可用现有 Python 文档解析子进程作为连接点，再补一个最小可运行服务实验，但不要倒写成现有架构。
- 若 JD 强调 LangGraph/多 Agent，可把现有 workflow 与图状态/节点/检查点概念对照学习；当前项目不声称使用 LangGraph。
- 若 JD 强调向量数据库，可比较 pgvector 与托管向量库的过滤、索引、运维和事务权衡；当前真实实现是 PostgreSQL + pgvector。

## 13. 文档与代码索引

- 项目产品与启动：[README.md](../README.md)
- 当前 AI 全链路：[summercheckin应用AI原生完整链路实现.md](../summercheckin应用AI原生完整链路实现.md)
- 项目整体复盘：[summercheckin项目整体复盘-2026-11-21.md](../summercheckin项目整体复盘-2026-11-21.md)
- 后端专题分析：[docs/后端项目思维分析.md](../docs/后端项目思维分析.md)
- RAG 评测说明：[eval/rag/README.md](../eval/rag/README.md)
- 主对话入口：`src/app/api/ai/route.ts`
- Agent 前端：`src/components/agent/rainforest-explorer.tsx`
- 学习 workflow：`src/lib/agent/runtime.ts`
- 工具策略：`src/lib/tools/router.ts`
- 模型池：`src/lib/model-pool.ts`
- RAG 入库/检索：`src/lib/knowledge-upload.ts`、`src/lib/rag/`
- 上下文与记忆：`src/lib/context/`、`src/lib/memory/`
- 数据模型：`prisma/schema.prisma`

## 14. 结论

这个项目最有说服力的介绍角度，是“围绕真实业务数据构建受控的 Agent 应用”，而不是模型名词堆叠。完整故事应把交互入口、身份边界、工具执行、RAG 取证、上下文/记忆、模型降级、数据库一致性和质量验证连成一条因果链。接下来最值得投入的两件事：拿到目标 JD 做逐条映射；实际运行 RAG 与 Agent 评测，建立面试可引用的量化证据。
