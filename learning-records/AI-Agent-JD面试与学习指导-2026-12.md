# AI Agent JD 面试与学习指导（2026-12）

> 本文以本次提供的 AI Agent JD 为主线，并引用仓库现有的《AI Agent 项目学习与面试说明》《SummerCheckin 应用 AI 原生完整链路实现》《面试复盘常见问题》及源码作为项目证据。每一项先提炼 JD 核心要求，再给出原理、实现代码、学习路径和面试表达。
>
> **证据边界**：Summer Checkin 有可验证的工具 Agent、Observe/Analyze/Plan/Execute 学习工作流、会话状态与长期记忆、pgvector RAG 和 cross-encoder 重排；当前材料没有证明项目使用 LangChain、LangGraph、OpenViking、AutoGen、Milvus 或 Redis，也没有证明独立的多智能体平台、分布式长任务调度器或线上质量指标。以下代码若标为“迁移示例”，用于学习对应原理，不代表仓库已经这样实现。

## 如何使用这份材料

面试中先用仓库真实实现举证，再把没有落地的框架能力作为设计与迁移方案。学习时按四项 JD 顺序推进，每节可按“先讲核心点 → 手写代码 → 对照项目 → 回答追问”完成。不要只背框架 API；要能解释状态如何流转、失败如何恢复、数据为何可信、效果怎样评估。

## 1. 学历与项目经验：主导 AI Agent / LLM 平台类项目

### JD 核心要点

- 有主导 AI Agent 或 LLM 平台项目的经历，能够从需求、架构、实现、上线到迭代讲清楚个人职责与结果。
- 能将业务问题转为 Agent 能力边界：模型负责理解与建议，应用负责身份、数据、权限、副作用和质量控制。
- 用可验证的实现与指标证明项目价值；项目规模、质量和线上数据没有证据时明确说明，不虚构。

### 原理：面试官实际在判断什么

“主导”不等于个人写完所有代码，而是能解释关键决策、取舍、风险以及结果。讲项目时把问题、目标、方案、本人负责部分、困难与结果连成因果链。LLM 项目尤其要说明模型之外的工程闭环：上下文输入、工具边界、结果校验、持久化、观测和评测。

### 项目映射与代码入口

本项目可以作为 AI Agent 应用工程案例：统一 AI API 连接登录态、会话上下文、场景工具白名单、模型调用、RAG、流式响应和消息持久化；独立的学习工作流按 Observe → Analyze → Plan → Execute → Record 执行。

建议按以下顺序现场读代码并画出调用链：

| 面试主题 | 项目代码 | 应能讲清楚 |
|---|---|---|
| 用户交互与编排入口 | `src/app/api/ai/route.ts` | 身份、会话归属、上下文、工具注册、模型流和持久化的顺序 |
| 场景工具边界 | `src/lib/tools/router.ts` | agent/plan/doc 三种 surface 如何做 fail-closed 白名单 |
| 学习工作流 | `src/lib/agent/runtime.ts`、`src/lib/agent/types.ts` | 观察数据、模型分析、结构校验、规则兜底、受控 action、运行记录 |
| RAG | `src/lib/knowledge-upload.ts`、`src/lib/rag/` | 文档入库、切片、向量召回、重排与来源信息 |
| 状态与记忆 | `src/lib/context/`、`src/lib/memory/` | 会话摘要/工作状态与长期记忆的职责边界 |

### 核心实现：受控的工作流 Agent（项目实现形状）

```ts
// 简化自 src/lib/agent/runtime.ts 的 Observe → Analyze → Execute 结构
async function runLearningAgent(userId: string) {
  const context = await observe(userId);              // 只读业务事实
  const memories = await retrieveMemories(userId, "今日学习分析");
  const result = await analyze(context, memories, userId); // LLM + schema + fallback

  const actions = result.analysis.actions;
  const executed = [];
  for (const action of actions) {
    // action.type 进入固定分支；模型不能拼任意 SQL 或函数名
    executed.push(await executeAction(userId, action, context, result.analysis));
  }
  await persistRunAndSteps({ userId, context, result, executed });
  return { analysis: result.analysis, executed };
}
```

**原理说明**：模型输出只作为受限的结构化提议。`agentAnalysisSchema` 校验状态、finding 和 action 的枚举及长度；无法解析或校验失败会重试，最终走规则兜底。`executeAction` 用固定 `switch` 映射允许的副作用。当前学习 Agent 的动作主要生成通知/报告，不直接修改学习计划，这个安全边界也应在面试中准确说明。

### 学习/面试产出

准备一张架构图和一个真实故障/边界案例，按“问题 → 约束 → 设计 → 失败处理 → 验证证据”讲解。项目结果可说代码中具备这些实现和测试/评估脚本；没有可靠线上数据时，不给成功率、节省成本或用户规模编数字。

**面试表达示例**：

> 我主导/负责的重点是把学习场景的模型调用变成受控的 Agent 应用链路。用户数据先经服务端身份和会话校验，再由上下文构建器提供必要信息；模型只能看到当前场景允许的工具。后台学习分析按 Observe、Analyze、Execute 分层，分析输出经过 schema 校验，模型不可用时有规则兜底，执行结果写入 AgentRun/AgentStep。RAG 和记忆分别处理用户资料与跨会话信息。我会把当前可从代码验证的能力与尚未补齐的生产指标分开陈述。

## 2. Agent 框架与编排

### JD 核心要点

- 熟悉 LangChain / LangGraph / OpenViking / AutoGen 等主流 Agent 框架的抽象、适用场景与取舍。
- 理解多智能体协作、Prompt 优化、DAG / State Machine 工作流编排。
- 能设计会话与异步长任务系统，以及短期/长期记忆和上下文预算。
- 重点是掌握编排原理和交付能力，不以背 API 名称替代工程理解。

### 原理：从单轮工具调用到可编排工作流

- **Tool calling**：模型返回工具名和参数，服务端校验权限与 schema 后执行，再把结果交回模型；工具调用不是模型直接执行代码。
- **DAG**：节点和依赖边预先定义，适合步骤固定且可并行的流程，例如解析文档与权限检查。
- **State Machine**：状态与合法转移显式化，适合有等待、重试、审批、暂停和恢复的流程。
- **多 Agent**：拆分角色只有在上下文、工具、评估或责任边界确实不同且协作收益高于通信成本时才有价值。可用 supervisor/handoff，也可用并行专家 + 汇总；必须控制共享状态、循环与预算。
- **Prompt/context**：把稳定规则、当前任务、必要事实、检索证据分层；通过 schema、工具约束和评测优化，而非只靠更长的提示词。
- **框架定位**：LangChain 提供模型/工具/检索等组件生态；LangGraph 强调图状态、节点转移与持久化执行；AutoGen 面向多 Agent 消息协作；OpenViking 聚焦 Agent 上下文/记忆的数据组织。框架能力和 API 会演进，面试回答应以当前目标版本文档为准。

### 核心实现：DAG / State Machine 的可读骨架（TypeScript 迁移示例）

```ts
type State = {
  runId: string;
  userId: string;
  status: "queued" | "running" | "waiting" | "completed" | "failed";
  cursor: "observe" | "analyze" | "execute" | "done";
  context?: LearningContext;
  analysis?: AgentAnalysis;
  error?: string;
};

async function advance(state: State): Promise<State> {
  switch (state.cursor) {
    case "observe":
      return { ...state, status: "running", cursor: "analyze",
        context: await observe(state.userId) };
    case "analyze": {
      const result = await analyze(state.context!, [], state.userId);
      return { ...state, cursor: "execute", analysis: result.analysis };
    }
    case "execute":
      await executeApprovedActions(state.userId, state.analysis!.actions);
      return { ...state, status: "completed", cursor: "done" };
    case "done":
      return state;
  }
}
```

**原理说明**：`cursor` 是恢复点；每个节点输入/输出应可序列化，节点完成后持久化新状态。正式系统还要为节点定义超时、重试次数、幂等键、失败分类、人工介入点和版本迁移。这个骨架展示状态机概念，不是当前仓库的 LangGraph 实现。当前项目真实代码是显式分层函数与 `AgentRun`/`AgentStep` 记录。

### 核心实现：工具调用闭环与最小权限

```ts
const tools = {
  createTodo: {
    input: z.object({ title: z.string().min(1).max(160) }),
    run: async (userId: string, args: { title: string }) =>
      prisma.todo.create({ data: { userId, title: args.title } }),
  },
};

async function dispatch(surface: "agent" | "plan" | "doc", name: string, raw: unknown) {
  const allowed = SURFACE_POLICY[surface].tools;
  if (!allowed.includes(name)) throw new Error("tool not allowed for this surface");
  const tool = tools[name as keyof typeof tools];
  const args = tool.input.parse(raw);
  return tool.run(authenticatedUserId(), args); // userId 来自服务端 session
}
```

**原理说明**：授权在服务端依据认证身份和场景策略做；schema 防止模型参数越界；数据库访问仍需带 owner 条件。项目 `router.ts` 把工具白名单与 prompt 分组一起管理，新增工具默认不可见，避免模型在不合适的工作台拿到写操作。

### 会话、长任务与多 Agent 的设计要点

1. **会话**：会话 ID、用户所有权、消息序号、摘要边界和当前工作状态分开持久化；不要把完整历史无限塞进 prompt。
2. **上下文**：近期原文保持连续性；摘要覆盖较早内容；工作记忆保存当前目标/待办；长期记忆按查询相关性检索；RAG 为外部资料提供证据。每项需要 token 上限、来源和更新时间。
3. **异步任务**：请求创建 `runId` 后快速返回；工作进程按状态领取任务；步骤结果与 checkpoint 原子持久化；支持查询、取消、重试、超时、并发限额和幂等执行。
4. **多 Agent**：先定义角色输入/输出 schema、共享状态读写权限和终止条件；并行节点使用 fan-out/fan-in；supervisor 设最大交接次数、总 token/时间预算，避免 agent 间循环。
5. **提示词优化**：用代表性任务集做版本对照；记录工具选择正确率、参数通过率、任务完成率、拒答/幻觉率、token、延迟。只看几条主观样例不足以证明优化有效。

**本项目边界**：对话使用统一 AI API 与有上限的工具循环；后台学习 Agent 有持久运行步骤；`AgentState` 有摘要/working memory/todoList 和 version 乐观锁；尚不能据此宣称是通用多 Agent 平台或有独立分布式 worker。面试时用“可借助图工作流迁移”而非“项目已使用 LangGraph”。

### 面试追问与回答方向

- **什么时候用 LangGraph 而不是普通函数编排？** 流程有分支、循环、人工中断、checkpoint 和恢复需求时，图状态模型可读性更好；简单线性流程用普通函数更直接。
- **多 Agent 一定比单 Agent 好吗？** 不一定。只有角色边界降低单 Agent 的提示词/工具复杂度，且可通过评测量化收益才拆分；否则增加延迟、费用和不可预测交互。
- **如何避免工具循环？** 限制步数/预算、检测重复调用、校验状态转移、设置 deadline；可恢复执行还需保存每步结果，避免整轮重放副作用。
- **摘要会不会丢信息？** 会。保留原始消息和压缩边界，摘要只用于压缩上下文；可通过历史搜索回查原文，对关键决策保留结构化状态与来源。

## 3. 长流程 Agent 工程

### JD 核心要点

- 构建有状态、可回溯、可中断恢复、可容错的长流程 Agent。
- 掌握 State 与 Checkpointer：状态 schema、版本、持久化时机、恢复语义和并发控制。
- 解决幻觉、死循环、上下文丢失、长文本割裂等问题。
- 设计模块化、可编排 Skills 体系，让能力可复用、组合、校验和审计。

### 原理：长流程的可靠性来自显式状态与副作用边界

将运行拆成可重入节点：每个节点声明输入、输出、状态变化和副作用。Checkpoint 不是“保存聊天记录”，而是足以从某个安全边界继续推进的运行快照。对外部副作用采用幂等键或事务/发件箱模式；重试只重试幂等步骤。中断后恢复时恢复业务状态与执行游标，不盲目重播已完成的工具调用。

### 核心实现：checkpoint、版本与幂等步骤（迁移示例）

```ts
type RunState = {
  runId: string;
  version: number;
  cursor: "retrieve" | "draft" | "notify" | "done";
  input: { userId: string; goal: string };
  evidence?: string[];
  draft?: string;
};

async function saveCheckpoint(s: RunState) {
  const updated = await db.agentRun.updateMany({
    where: { id: s.runId, version: s.version },
    data: { state: s, version: { increment: 1 }, currentStep: s.cursor },
  });
  if (updated.count !== 1) throw new Error("stale checkpoint; reload before continuing");
  return { ...s, version: s.version + 1 };
}

async function runNotify(s: RunState) {
  // runId + 节点名作为唯一幂等键，恢复时不会创建重复通知
  await createNotificationOnce({ key: `${s.runId}:notify`, userId: s.input.userId,
    title: "任务完成", content: s.draft! });
  return saveCheckpoint({ ...s, cursor: "done" });
}
```

**原理说明**：版本条件更新避免两个 worker 用旧快照互相覆盖；checkpoint 持久化游标与节点输出；副作用使用幂等键处理“副作用成功但 checkpoint 写入失败”的经典双写窗口。真实实现要定义状态 schema 版本、过期任务回收、租约/锁、取消语义和恢复时的校验。项目已有 `AgentState.version` 乐观锁，以及 `AgentRun`/`AgentStep` 轨迹，可作为状态并发与可追溯的真实例子；但这不等同于完整 checkpointer/后台调度基础设施。

### 幻觉、循环、上下文丢失与长文本割裂

| 风险 | 机制 | 项目/代码学习点 |
|---|---|---|
| 幻觉 | 检索证据、结构化输出校验、事实与推断分开、无证据时允许拒答；工具执行再做业务校验 | `agent/types.ts` 的 Zod schema；RAG 返回来源 chunk；项目规则兜底 |
| 死循环 | 最大步数、重复状态/工具调用检测、deadline、token/费用预算、节点转移限制 | 对话工具循环有步数上限；图状态迁移应显式列允许边 |
| 上下文丢失 | 持久化消息、summary、工作状态、压缩边界；需要时回查被压缩的原文 | `src/lib/context/agent-state.ts`；`searchConversationHistory` |
| 长文本割裂 | 按标题/语义边界切片、重叠窗口、父子 chunk、保留来源与页码；分块后用跨段问题评测 | `src/lib/rag/chunk.ts` 的 Markdown 标题切分与 overlap |
| 重试造成重复副作用 | 幂等键、事务、唯一约束、步骤级完成记录；区分可重试与不可重试错误 | 对照知识文档覆盖事务、Agent 运行记录和通知去重逻辑 |

### 核心实现：停止循环与验证模型输出

```ts
const MAX_STEPS = 8;
const seen = new Set<string>();

for (let step = 0; step < MAX_STEPS; step++) {
  const decision = await model.next(state);
  const fingerprint = `${decision.tool}:${stableStringify(decision.args)}`;
  if (seen.has(fingerprint)) throw new Error("repeated tool call");
  seen.add(fingerprint);

  const parsed = decisionSchema.safeParse(decision);
  if (!parsed.success) return safeFallback(state);
  state = await executeOneValidatedStep(state, parsed.data);
  await checkpoint(state);
  if (state.status === "completed") break;
}
```

**原理说明**：循环预算和重复检测处理运行失控；schema 校验处理格式幻觉；业务函数仍要做授权、对象归属及不变量检查。fallback 应是明确安全策略（规则回答、要求用户补充或停止），不能把错误伪装成成功。

### Skills 体系：从提示词片段到可组合能力

一个可编排 Skill 至少要定义 `name/version/description/inputSchema/outputSchema/allowedTools/timeout/retryPolicy/sideEffects`。调度器先按任务挑选 Skill，再校验输入与权限，执行后校验输出并记录版本、耗时和结果。Skill 不应仅是一段自由文本，也不应有隐式超权限。

```ts
type Skill<I, O> = {
  name: string;
  version: string;
  input: z.ZodType<I>;
  output: z.ZodType<O>;
  allowedTools: readonly string[];
  run(input: I, ctx: { userId: string; runId: string }): Promise<O>;
};

async function invokeSkill<I, O>(skill: Skill<I, O>, raw: unknown, ctx: Ctx) {
  const input = skill.input.parse(raw);
  const result = await withTimeout(skill.run(input, ctx), 30_000);
  return skill.output.parse(result);
}
```

**原理说明**：输入/输出契约让技能能独立测试和串接；权限声明是最小授权边界；版本记录支持回溯与回滚；超时/重试策略让调度器能够可靠管理执行。当前仓库有按 surface 管理工具和 prompt 组的模式，可作为技能模块化的起点，但尚无通用 Skill Registry 的证据。

### 面试表达重点

强调“状态快照 + 每步记录 + 可验证转移 + 幂等副作用 + 有预算的重试”这组工程设计。被问 checkpointer 时依次解释：保存什么、何时保存、恢复从哪里继续、如何避免并发覆盖、如何处理重复副作用、schema 升级怎么兼容。

## 4. RAG 全流程与调优

### JD 核心要点

- 掌握文档解析、清洗、切分、Embedding、索引、召回、混合检索、重排序、上下文组装与溯源校验的端到端链路。
- 熟悉向量库 Milvus / PGVector，知道向量索引、距离函数、过滤条件、维度契约和扩展取舍。
- 理解 Embedding 模型与文档切分如何影响召回；用数据集评估并迭代参数。
- 结果要能追溯到来源；不能仅因检索到相似内容就断言回答正确。

### 原理：RAG 是两段式检索与生成质量链

入库时解析并保留 source/page/section 等元数据，切片后按固定 embedding 模型写入索引。查询时先以高召回策略取候选，再用 cross-encoder 或其他重排器精排，组装有限且带来源的上下文交给模型。系统需要回答“查到了什么、为何排在前面、最终答案引用了哪些原文、没有证据时怎么办”。

**向量检索与混合检索**：向量召回适合语义表达不同但含义相近的文本；BM25/关键词检索适合精确术语、编号和罕见实体。混合可用 Reciprocal Rank Fusion（RRF）融合排名，避免直接相加不同量纲的原始分数。rerank 在候选集上联合读取 query 与 document，成本较高但通常更适合精排。每一步要通过离线评测确认收益。

### 核心实现：项目真实 pgvector 召回与重排

```ts
// 简化自 src/lib/rag/retriever.ts
const rows = await prisma.$queryRaw`
  SELECT id, "sourceName", "chunkIndex", content,
         embedding <=> ${vector}::vector AS distance
  FROM documentchunk
  WHERE "userId" = ${userId} AND embedding IS NOT NULL
  ORDER BY embedding <=> ${vector}::vector
  LIMIT ${candidateK}
`;
const candidates = rows.map((row) => ({
  ...row,
  similarity: 1 - row.distance, // <=> 是 cosine distance，升序最相近
}));
const reranked = await rerankChunks(query, candidates);
const finalDocs = (reranked?.ordered ?? candidates).slice(0, finalK);
```

**原理说明**：PostgreSQL/pgvector 在数据库内按余弦距离排序并 limit，不把全量向量取到应用层；`userId` 条件是租户隔离的一部分。项目使用 1024 维向量与 HNSW 索引。cross-encoder 读取 query-document 对后重新打分；重排失败回落到向量顺序，避免增强环节故障让基础检索整体失败。余弦相似度和 rerank 分数不是同一量纲，不能混着比较。

### 核心实现：Hybrid Retrieval + RRF（可迁移实现）

```ts
type Hit = { id: string; content: string; source: string; rank: number };

function rrf(lists: Hit[][], k = 60) {
  const score = new Map<string, number>();
  const byId = new Map<string, Hit>();
  for (const list of lists) {
    list.forEach((hit, index) => {
      byId.set(hit.id, hit);
      score.set(hit.id, (score.get(hit.id) ?? 0) + 1 / (k + index + 1));
    });
  }
  return [...score]
    .sort((a, b) => b[1] - a[1])
    .map(([id, fusedScore]) => ({ ...byId.get(id)!, fusedScore }));
}

const [dense, lexical] = await Promise.all([
  vectorSearch(queryEmbedding, { userId, topK: 30 }),
  bm25Search(query, { userId, topK: 30 }),
]);
const candidates = rrf([dense, lexical]).slice(0, 20);
const final = await crossEncoderRerank(query, candidates);
```

**原理说明**：RRF 只使用各路排名，不要求 BM25 分与向量相似度分布可比；候选融合后再交给精排器。项目当前证据是 pgvector 向量召回 + cross-encoder 重排，并非已实现 BM25 混合检索；这段是学习扩展方案。采用前要建立基线，分别测 Recall@K、MRR/NDCG、延迟与费用。

### 切分、Embedding 与索引调优

- **切分策略**：Markdown/结构化文档优先按标题与语义段落切；超长段再按长度/句子边界细分；重叠用于降低边界事实被拆开的概率。chunk 太小会丢上下文，太大会降低定位精度并挤占 prompt。
- **元数据**：至少保留 tenant/user、document/source、chunk 序号、标题/页码、文档版本与更新时间；权限过滤在召回阶段执行，不能等生成后再过滤。
- **Embedding 契约**：同一索引中的向量应使用相同模型/维度/归一化约定。换模型要新建版本索引、批量重嵌入、对照评测后切换，不能把新旧向量混在一个空间。
- **PGVector 与 Milvus**：pgvector 适合已有 PostgreSQL、需要关系数据与权限过滤一体化、规模/运维复杂度可接受的场景；Milvus 面向独立向量检索服务与更大规模/专用索引运维。选型看数据规模、过滤模式、吞吐、可用性、运维成本和团队能力，避免只背产品标签。
- **索引调优**：HNSW 的召回/延迟/内存与构建成本有权衡；过滤选择性也会影响执行计划。使用真实规模数据观察 `EXPLAIN ANALYZE`、Recall 和 P95 延迟，不只看小样本。

### 核心实现：溯源答案与无证据处理

```ts
const context = hits.map((hit, i) =>
  `[S${i + 1}] 来源=${hit.source} chunk=${hit.chunkIndex}\n${hit.content}`
).join("\n\n");

const answer = await model.generate({
  system: `仅依据给定来源回答。事实句末标注 [S1] 等来源。
若来源不足以支持答案，明确说资料中没有足够依据。`,
  user: `问题：${query}\n\n资料：\n${context}`,
});

const citations = parseCitationIds(answer);
if (citations.some((id) => !hits.some((h) => h.sourceId === id))) {
  throw new Error("model cited an unknown source");
}
```

**原理说明**：把来源标识与检索片段绑定，生成后检查引用 ID 是否来自实际上下文。更强的溯源校验还要验证引用片段是否蕴含对应主张（规则、NLI 模型或人工抽检），并设置无答案拒答门槛。引用格式正确不代表语义蕴含已被证明。

### RAG 评测闭环

构造带 evidence 标注的固定题集，覆盖直接事实、同义改写、精确实体/编号、跨 chunk/跨文档、时间冲突和无答案问题。分层评估：

1. **召回**：Hit@K、Recall@K，确认证据有没有进入候选集。
2. **排序**：MRR、NDCG，确认证据是否排在可用位置。
3. **回答**：正确性、faithfulness/groundedness、引用准确率、拒答准确率。
4. **工程代价**：端到端延迟、Embedding/Rerank/LLM 调用数与费用。

仓库有 `scripts/eval-rag.ts` 与 `eval/rag/README.md`，支持 evidence 标注和 Hit/Recall/MRR/NDCG 指标；脚本存在不等于已经得到正式结果。面试前应实际运行并记录语料版本、问题集、模型/参数、报告和失败案例。

### 面试问答速记

- **为什么要重排？** 向量模型负责高效找候选，cross-encoder 对 query 与文档联合打分，目标是改善前排相关性；用 MRR/NDCG 与额外延迟/费用验证。
- **chunk overlap 越大越好吗？** 不是。它增加重复索引与噪声；用跨边界题对比不同 chunk size/overlap。
- **怎么避免跨用户泄漏？** 认证身份来自服务端；召回 SQL 在候选阶段带 user/tenant filter；写入、删除、缓存 key 同样隔离并测试。
- **RAG 怎么减少幻觉？** 提供足够且有来源的证据、限制回答范围、允许拒答、校验引用并评测 groundedness；不能承诺彻底消除幻觉。
- **PGVector 何时够用？** 当 PostgreSQL 的事务/权限/运维优势大于独立向量库的规模和吞吐需求时；以真实规模压测和查询计划决定迁移。

## 5. 四项 JD 的学习计划与面试准备

### 建议学习顺序

| 阶段 | 学习任务 | 产出 |
|---|---|---|
| 1. 项目复盘 | 走读 AI route、工具 router、runtime，画真实调用链 | 5 分钟项目讲解 + 个人职责和证据表 |
| 2. 编排基础 | 手写工具闭环、DAG/状态机，比较函数编排与 LangGraph 概念 | 一个带 schema、step limit、错误分支的最小 workflow |
| 3. 长流程可靠性 | 增加持久状态、checkpoint、幂等副作用、恢复/取消模型 | 故障矩阵：节点前失败、节点中断、副作用后断电、并发写 |
| 4. RAG 调优 | 复盘入库/召回/重排，运行现有 eval，再试 chunk 与候选参数 | 可复现的基线报告与错误样例 |
| 5. 框架映射 | 对照目标岗位框架，分别映射 state、node、tool、memory、checkpoint | 一页框架能力对照，不把未使用框架写成项目经历 |
| 6. 模拟面试 | 项目介绍、深挖取舍、系统设计、故障恢复与指标问题 | 录音复盘，删除无法举证的结论 |

### 建议掌握的 90 秒项目介绍

> 我做的是 Summer Checkin 学习成长平台中的 Agent 应用链路。对话入口在服务端完成用户与会话校验，按 agent/plan/doc 场景裁剪工具；模型通过受限工具访问学习数据，消息和工具过程可持久化。后台学习分析按 Observe、Analyze、Execute 拆分，结构化输出经过 schema 校验，模型失败有规则兜底，运行步骤写入 AgentRun/AgentStep。资料问答走文档解析、切分、Embedding、pgvector 召回与 cross-encoder 重排，并保留来源。会话状态有摘要、工作记忆和乐观锁，长期记忆独立检索。当前项目没有使用 LangGraph 或实现通用多 Agent 平台；我能说明如何把现有状态与节点迁移到图编排，以及还需要补齐的 checkpoint、幂等与异步 worker。质量数字我会以实际评测报告为准，不报没有证据的线上指标。

### 最后自检清单

- 能否用 2 分钟画清一次请求、一次工具执行和一次 RAG 查询？
- 每个核心声明能否指出源码、测试、运行日志或评估报告？
- 能否解释状态保存、恢复、并发冲突、幂等和重试的语义？
- 能否对比单 Agent/多 Agent、DAG/State Machine、向量/混合检索的成本与收益？
- 能否诚实区分“项目已实现”“项目部分实现”“个人迁移设计”？

## 6. 参考材料

- [AI Agent 项目学习与面试说明](AI-Agent项目学习与面试说明.md)
- [SummerCheckin 应用 AI 原生完整链路实现](../summercheckin应用AI原生完整链路实现.md)
- [面试复盘常见问题](../面试复盘常见问题.md)
- [RAG 评测说明](../eval/rag/README.md)
- 项目源码：`src/lib/agent/runtime.ts`、`src/lib/agent/types.ts`、`src/lib/tools/router.ts`、`src/lib/context/agent-state.ts`、`src/lib/rag/chunk.ts`、`src/lib/rag/retriever.ts`、`src/lib/rag/rerank.ts`
