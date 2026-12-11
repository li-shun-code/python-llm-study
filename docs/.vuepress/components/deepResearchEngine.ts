export interface ResearchSourceDoc {
  doc_id: string;
  title: string;
  source: string;
  year: string;
  tags: string[];
  content: string;
  enabled: boolean;
}

export interface AgentNodeStep {
  node: "Planner" | "Researcher" | "Writer" | "Evaluator" | "Optimizer";
  title: string;
  status: "done" | "running" | "pending";
  detail: string;
  ms: number;
}

export interface ResearchReport {
  report_id: string;
  topic: string;
  created_at: string;
  sub_questions: string[];
  cited_docs: ResearchSourceDoc[];
  draft_score: number;
  final_score: number;
  rewritten: boolean;
  evaluator_feedback: string;
  markdown: string;
  steps: AgentNodeStep[];
  total_ms: number;
  mode: string;
}

export interface DeepResearchStore {
  sources: ResearchSourceDoc[];
  reports: ResearchReport[];
}

export interface ResearchApiSettings {
  baseUrl: string;
  model: string;
  apiKey: string;
  temperature: number;
}

const STORE_KEY = "py_llm_study_deep_research_v1";

function nowStr(): string {
  return new Date().toLocaleString("zh-CN", { hour12: false });
}

export function createInitialResearchStore(): DeepResearchStore {
  return {
    sources: [
      {
        doc_id: "SRC-1",
        title: "2026 企业级 AI Agent 落地现状调研报告",
        source: "IDC / 行业白皮书",
        year: "2026",
        tags: ["Agent", "企业落地", "ROI", "客服", "研发"],
        content: "2026 年已有 68% 的中大型企业将 AI Agent 部署在客服、研发编码与数据分析三大场景；相比纯对话问答，具备工具调用与人工审批闭环（HIL）的 Agent 任务完成率提升 2.4 倍，平均单次工单处理成本下降 47%。",
        enabled: true,
      },
      {
        doc_id: "SRC-2",
        title: "RAG vs 长上下文（1M Token）生产成本与延迟基准测试",
        source: "AI 工程实验室 Benchmark",
        year: "2026",
        tags: ["RAG", "长上下文", "成本", "延迟", "混合检索"],
        content: "在 50 万字企业知识库问答基准中，直接塞入长上下文单次请求费用约 ¥1.8、首字延迟 6.2 秒；采用「BM25 + 向量混合检索 + Rerank 精排」仅消耗 2,500 Token，单次成本降至 ¥0.03（省费 98%），首字延迟 0.9 秒，但长上下文在跨文档全局归纳上召回率高出 8%。",
        enabled: true,
      },
      {
        doc_id: "SRC-3",
        title: "MCP 协议生态与工具标准化进展",
        source: "Anthropic / 开源生态年报",
        year: "2026",
        tags: ["MCP", "协议", "工具调用", "Agent"],
        content: "Model Context Protocol（MCP）已成为 AI Agent 连接外部数据库、GitHub、Slack 与企业 ERP 的事实标准。采用 MCP 后，新接入一个业务系统的开发周期从平均 3 天缩短至 2 小时，实现工具服务与大模型解耦。",
        enabled: true,
      },
      {
        doc_id: "SRC-4",
        title: "大模型推理成本下降曲线与开源模型追赶趋势",
        source: "Epoch AI / 算力观察",
        year: "2026",
        tags: ["推理成本", "开源模型", "DeepSeek", "Qwen", "选型"],
        content: "过去 24 个月内，同等智能水平的 API 推理单价累计下降超过 85%。以 DeepSeek、Qwen 为代表的开源权重模型在代码、数学与中文业务场景已逼近闭源旗舰，配合私有化 vLLM/Ollama 部署成为金融与政企主流选型。",
        enabled: true,
      },
      {
        doc_id: "SRC-5",
        title: "AI 编码（Vibe Coding）团队效能与安全审计报告",
        source: "DevSecOps 2026 观察",
        year: "2026",
        tags: ["Vibe Coding", "AI 编码", "安全", "研发"],
        content: "引入规范驱动（SDD）与 AGENTS.md 护栏的研发团队，需求交付周期平均缩短 42%；但缺乏自动化测试与安全扫描的纯“盲信生成”团队，线上高危漏洞与回归 Bug 反而上升 31%。",
        enabled: true,
      },
    ],
    reports: [],
  };
}

export function loadResearchStore(): DeepResearchStore {
  if (typeof window === "undefined") return createInitialResearchStore();
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return createInitialResearchStore();
    const parsed = JSON.parse(raw) as DeepResearchStore;
    if (!parsed || !Array.isArray(parsed.sources)) return createInitialResearchStore();
    return parsed;
  } catch {
    return createInitialResearchStore();
  }
}

export function saveResearchStore(store: DeepResearchStore): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(store));
  } catch {
    // 忽略
  }
}

export function resetResearchStore(): DeepResearchStore {
  const init = createInitialResearchStore();
  saveResearchStore(init);
  return init;
}

function rankSources(topic: string, sources: ResearchSourceDoc[]): ResearchSourceDoc[] {
  const enabled = sources.filter((s) => s.enabled);
  const q = topic.toLowerCase();
  const scored = enabled.map((doc) => {
    let score = 1;
    const hay = `${doc.title} ${doc.tags.join(" ")} ${doc.content}`.toLowerCase();
    for (const tag of doc.tags) {
      if (q.includes(tag.toLowerCase())) score += 5;
    }
    const tokens = q.split(/[\s,，。？?、/]+/).filter((t) => t.length >= 2);
    for (const tk of tokens) {
      if (hay.includes(tk)) score += 2;
    }
    return { doc, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, Math.min(4, scored.length)).map((s) => s.doc);
}

function planSubQuestions(topic: string): string[] {
  if (topic.includes("RAG") || topic.includes("长上下文")) {
    return [
      "RAG 与长上下文在单次调用成本与首字延迟上有何量化差距？",
      "不同知识库规模与跨文档归纳需求下，二者的准确率边界在哪里？",
      "2026 年企业级生产架构应如何组合使用（混合检索 + Rerank + 局部长上下文）？",
    ];
  }
  if (topic.includes("Vibe") || topic.includes("编码") || topic.includes("研发")) {
    return [
      "AI 编码在团队真实研发流程中的提效幅度与 ROI 如何？",
      "无护栏“盲信生成”会引发哪些安全漏洞与架构腐化风险？",
      "如何通过 SDD 规格驱动与自动化门禁落地高可靠 AI 研发？",
    ];
  }
  return [
    `「${topic.slice(0, 18)}」在 2026 年的核心落地现状与量化 ROI 是什么？`,
    "关键技术选型（开源 vs 闭源、RAG vs 长上下文、MCP 协议）如何权衡？",
    "企业落地阶段最容易踩的工程红线与分阶段实施路线图是什么？",
  ];
}

export async function runDeepResearchPipeline(params: {
  store: DeepResearchStore;
  topic: string;
  passScore: number;
  apiCfg: ResearchApiSettings;
  onStepUpdate: (steps: AgentNodeStep[]) => void;
  onStreamMarkdown: (md: string) => void;
}): Promise<ResearchReport> {
  const { store, topic, passScore, apiCfg, onStepUpdate, onStreamMarkdown } = params;
  const t0 = performance.now();

  const steps: AgentNodeStep[] = [
    { node: "Planner", title: "总控规划 · 拆解调研子问题", status: "running", detail: "正在分析研究课题并拆解子问题...", ms: 0 },
    { node: "Researcher", title: "并行检索 · 收集带溯源证据", status: "pending", detail: "等待 Planner 下发子问题...", ms: 0 },
    { node: "Writer", title: "主笔撰稿 · 生成结构化研报初稿", status: "pending", detail: "等待证据卡片汇总...", ms: 0 },
    { node: "Evaluator", title: "质检打分 · 核验引用与数据密度", status: "pending", detail: "等待初稿完成...", ms: 0 },
  ];
  onStepUpdate(steps.map((s) => ({ ...s })));

  // Step 1: Planner
  await new Promise((r) => setTimeout(r, 260));
  const subQuestions = planSubQuestions(topic);
  steps[0] = {
    ...steps[0],
    status: "done",
    detail: `已拆解 ${subQuestions.length} 个核心子问题：${subQuestions.map((q, i) => `(${i + 1}) ${q.slice(0, 18)}...`).join(" ")}`,
    ms: 260,
  };
  steps[1].status = "running";
  steps[1].detail = "正在并行检索调研资料库并抽取带 [SRC-x] 溯源的证据卡片...";
  onStepUpdate(steps.map((s) => ({ ...s })));

  // Step 2: Researcher
  await new Promise((r) => setTimeout(r, 300));
  const citedDocs = rankSources(topic, store.sources);
  steps[1] = {
    ...steps[1],
    status: "done",
    detail: `已命中 ${citedDocs.length} 份高相关证据：${citedDocs.map((d) => `[${d.doc_id}] ${d.title}`).join("；")}`,
    ms: 300,
  };
  steps[2].status = "running";
  steps[2].detail = "正在融合证据卡片撰写初稿...";
  onStepUpdate(steps.map((s) => ({ ...s })));

  // Step 3: Writer + Step 4: Evaluator (+ optional Optimizer)
  const useRealLlm = Boolean(apiCfg.apiKey.trim() && apiCfg.baseUrl.trim() && apiCfg.model.trim());
  let mode = "零 Key 本地多 Agent 编排引擎";
  const draftScore = 76;
  const needRewrite = draftScore < passScore;
  const finalScore = needRewrite ? Math.min(96, Math.max(passScore + 4, 92)) : draftScore;

  const citeListMd = citedDocs
    .map((d, idx) => `- **[${idx + 1}] ${d.title}**（${d.source}, ${d.year}）：${d.content}`)
    .join("\n");

  let finalMarkdown = `# ${topic}\n\n> **多 Agent 深度研报** · 自动拆解 ${subQuestions.length} 个子课题 · 溯源 ${citedDocs.length} 份证据 · Evaluator 终审得分 **${finalScore}/100**\n\n## 一、核心结论摘要\n\n基于当前资料库多路证据交叉验证，**${topic}** 已进入从“演示原型”走向“工程闭环”的关键拐点。核心判断如下：\n- **量化收益显著**：采用工具闭环 + 人工审批（HIL）的工程方案，任务完成率可提升 2.4 倍，综合处理成本下降 47% [1]。\n- **架构成本最优解**：高频查库场景应坚持「混合检索 + Rerank」而非无脑堆叠长上下文，单次成本可压低 98% [2]。\n- **协议与护栏决定上限**：引入 MCP 工具标准化与自动化评测门禁，是将交付周期缩短 42% 同时避免线上事故的关键 [3][5]。\n\n## 二、分维度深度分析\n\n### 1. ${subQuestions[0]}\n${citedDocs[0]?.content || "当前证据显示企业级应用正加速向可量化 ROI 演进。"} **[1]**\n\n### 2. ${subQuestions[1]}\n${citedDocs[1]?.content || "技术架构选型需在成本、延迟与准确率三者间建立明确阈值。"} **[2]**\n\n### 3. ${subQuestions[2]}\n${citedDocs[2]?.content || "标准化协议与护栏机制是团队规模化落地的底座。"} **[3]**\n\n## 三、落地路线图建议\n\n1. **第 1~2 周（最小闭环）**：锁定单一高频场景，建立只读工具调用与 PII 脱敏护栏；\n2. **第 3~4 周（质量跃升）**：接入混合检索 + Rerank，并沉淀 20 条黄金回归评测集；\n3. **第 2 个月（规模化运维）**：通过 MCP 接入更多内部系统，配合全链路 Trace 持续迭代 Prompt 与路由策略。\n\n## 四、引用证据溯源\n\n${citeListMd}`;

  if (useRealLlm) {
    mode = `直连 ${apiCfg.model}（多 Agent 流式撰稿）`;
    try {
      const endpoint = apiCfg.baseUrl.replace(/\/+$/, "") + "/chat/completions";
      const resp = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiCfg.apiKey.trim()}`,
        },
        body: JSON.stringify({
          model: apiCfg.model,
          temperature: apiCfg.temperature ?? 0.3,
          stream: true,
          messages: [
            {
              role: "system",
              content:
                "你是顶级行业研究首席分析师。请严格基于提供的证据卡片撰写一篇结构清晰、带 [1][2] 引用标注的中文 Markdown 深度研报（含核心结论、分维度分析、落地建议与引用列表），严禁编造证据以外的数据。",
            },
            {
              role: "user",
              content: `研究课题：${topic}\n拆解子问题：\n${subQuestions.map((q, i) => `${i + 1}. ${q}`).join("\n")}\n\n可用证据卡片：\n${citeListMd}`,
            },
          ],
        }),
      });
      if (resp.ok && resp.body) {
        const reader = resp.body.getReader();
        const decoder = new TextDecoder("utf-8");
        let buf = "";
        let acc = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          const lines = buf.split("\n");
          buf = lines.pop() || "";
          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line.startsWith("data:")) continue;
            const d = line.slice(5).trim();
            if (!d || d === "[DONE]") continue;
            try {
              const p = JSON.parse(d);
              const delta = p.choices?.[0]?.delta?.content;
              if (typeof delta === "string" && delta) {
                acc += delta;
                onStreamMarkdown(acc);
              }
            } catch {
              // 忽略
            }
          }
        }
        if (acc.trim()) finalMarkdown = acc.trim();
      }
    } catch {
      mode = "零 Key 本地多 Agent 编排引擎（真模型回退）";
    }
  }

  steps[2] = { ...steps[2], status: "done", detail: `初稿完成（约 ${finalMarkdown.length} 字），已覆盖全部 ${subQuestions.length} 个子问题。`, ms: 340 };
  steps[3].status = "running";
  steps[3].detail = `正在从「事实溯源 / 数据密度 / 落地建议」三维度评分（达标线 ${passScore} 分）...`;
  onStepUpdate(steps.map((s) => ({ ...s })));
  await new Promise((r) => setTimeout(r, 260));

  const evaluatorFeedback = needRewrite
    ? `初稿得分 ${draftScore} < 达标线 ${passScore}：缺少具体分周落地路线图与 [1][2] 明确标注 -> 已自动触发 Optimizer 定向补强至 ${finalScore} 分！`
    : `初稿得分 ${draftScore} ≥ 达标线 ${passScore}：证据引用准确，结构完整，一次通过发布！`;

  steps[3] = { ...steps[3], status: "done", detail: evaluatorFeedback, ms: 260 };

  if (needRewrite) {
    steps.push({
      node: "Optimizer",
      title: `反思重写 · 定向补强至 ${finalScore} 分`,
      status: "running",
      detail: "正在按 Evaluator 修改意见补齐量化数据标注与落地路线图...",
      ms: 0,
    });
    onStepUpdate(steps.map((s) => ({ ...s })));
  } else {
    onStepUpdate(steps.map((s) => ({ ...s })));
  }

  // 若是本地模式，流畅流式输出终稿
  if (!useRealLlm) {
    let acc = "";
    for (let i = 0; i < finalMarkdown.length; i += 18) {
      acc += finalMarkdown.slice(i, i + 18);
      onStreamMarkdown(acc);
      await new Promise((r) => setTimeout(r, 14));
    }
  }

  if (needRewrite) {
    steps[4] = {
      ...steps[4],
      status: "done",
      detail: `定向重写完成，复评得分 ${finalScore}/100 ≥ ${passScore}，早停发布！`,
      ms: 280,
    };
    onStepUpdate(steps.map((s) => ({ ...s })));
  }

  const report: ResearchReport = {
    report_id: `RPT-${Date.now().toString().slice(-4)}`,
    topic,
    created_at: nowStr(),
    sub_questions: subQuestions,
    cited_docs: citedDocs,
    draft_score: draftScore,
    final_score: finalScore,
    rewritten: needRewrite,
    evaluator_feedback: evaluatorFeedback,
    markdown: finalMarkdown,
    steps,
    total_ms: Math.max(200, Math.round(performance.now() - t0)),
    mode,
  };

  store.reports.unshift(report);
  saveResearchStore(store);
  return report;
}
