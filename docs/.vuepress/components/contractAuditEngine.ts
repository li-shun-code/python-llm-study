export type RiskLevel = "high" | "medium" | "low";

export interface RedlineRule {
  rule_id: string;
  title: string;
  category: "资金违约" | "知识产权" | "数据安全" | "劳动竞业" | "自动续约";
  level: RiskLevel;
  keywords: string[];
  standard_clause: string;
  explanation: string;
  updated_at: string;
}

export interface RiskFinding {
  finding_id: string;
  contract_id: string;
  contract_title: string;
  rule_id: string;
  rule_title: string;
  level: RiskLevel;
  original_excerpt: string;
  risk_reason: string;
  suggested_revision: string;
  hil_status: "pending" | "accepted" | "dismissed";
  reviewer_note?: string;
}

export interface ContractTemplate {
  contract_id: string;
  title: string;
  category: string;
  content: string;
}

export interface AuditTraceLog {
  trace_id: string;
  created_at: string;
  contract_title: string;
  total_findings: number;
  high_count: number;
  score: number;
  latency_ms: number;
  mode: string;
}

export interface ContractAuditStore {
  templates: ContractTemplate[];
  rules: RedlineRule[];
  findings: RiskFinding[];
  traces: AuditTraceLog[];
}

export interface AuditApiSettings {
  baseUrl: string;
  model: string;
  apiKey: string;
  temperature: number;
}

const STORE_KEY = "py_llm_study_contract_audit_v1";

function nowStr(): string {
  return new Date().toLocaleString("zh-CN", { hour12: false });
}

export function createInitialContractStore(): ContractAuditStore {
  const now = nowStr();
  return {
    templates: [
      {
        contract_id: "CT-SAAS",
        title: "SaaS 云计算年度采购合同（含 4 处典型暗坑）",
        category: "企业采购",
        content: `一、服务与费用
甲方采购乙方企业级 SaaS 平台年度订阅服务，合同总金额人民币 120,000 元。

二、自动续约条款
本协议到期前 60 日若甲方未书面通知解约，则本合同自动续约三年，且乙方有权单方面上调续约价格不超过 30%。

三、违约与赔偿责任
若甲方逾期付款超过 5 个工作日，甲方需按合同总额每日 1% 支付违约金，且承担乙方因此产生的无限连带赔偿责任。

四、数据所有权与训练授权
甲方在使用平台过程中上传的所有业务数据与客户资料，乙方有权永久免费用于大模型商业训练及向关联方共享。

五、争议解决
本协议履行过程中如发生争议，仅由乙方注册地仲裁机构管辖，甲方放弃诉讼权利。`,
      },
      {
        contract_id: "CT-DEV",
        title: "软件外包定制开发协议（知识产权与验收风险）",
        category: "研发外包",
        content: `一、项目交付
乙方为甲方定制开发智能客服后台系统，开发周期 45 天，总价 200,000 元。

二、知识产权归属
本项目开发产生的全部源代码、架构文档及衍生专利，其知识产权归乙方永久所有，甲方仅享有单机版不可转让的使用权。

三、验收标准
乙方提交测试包后 3 日内甲方未提出书面异议即视为默认验收通过，尾款需在 3 日内一次性付清。

四、违约责任
如因乙方延期交付导致甲方上线受阻，乙方最高赔偿责任不超过已收款项的 5%。`,
      },
      {
        contract_id: "CT-HR",
        title: "核心研发岗位劳动与竞业限制协议",
        category: "劳动人事",
        content: `一、保密与职务发明
员工在职期间及离职后 5 年内完成的所有个人业余开源项目与技术发明，均自动归公司无偿所有。

二、竞业限制条款
员工离职后 3 年内不得加入任何互联网、软件、人工智能或相关行业公司，竞业限制期间公司不另行支付经济补偿金。

三、违约金约定
若员工违反上述任一条款，需向公司一次性支付违约金人民币 1,000,000 元。`,
      },
    ],
    rules: [
      {
        rule_id: "R-01",
        title: "禁止霸王自动续约与单方涨价",
        category: "自动续约",
        level: "high",
        keywords: ["自动续约", "单方面上调", "续约三年"],
        standard_clause: "本协议到期后自动终止；如需续约，双方应在到期前 15 个工作日内另行签署书面续约协议，续约价格须经双方协商一致。",
        explanation: "长期自动续约且允许单方涨价会锁死企业采购预算，属于高频高危商业条款。",
        updated_at: now,
      },
      {
        rule_id: "R-02",
        title: "违约金上限与禁止无限连带赔偿",
        category: "资金违约",
        level: "high",
        keywords: ["无限连带", "每日 1%", "1,000,000", "违约金"],
        standard_clause: "任何一方违约的，逾期违约金按日万分之三计算，且累计违约金与赔偿总额不超过本合同实际已支付总金额的 20%。",
        explanation: "日息 1%（年化 365%）或无限连带责任远超法定合理上限，必须设定责任封顶。",
        updated_at: now,
      },
      {
        rule_id: "R-03",
        title: "严禁客户数据被用于大模型训练与第三方共享",
        category: "数据安全",
        level: "high",
        keywords: ["大模型商业训练", "关联方共享", "永久免费用于"],
        standard_clause: "甲方上传的所有业务数据及衍生数据所有权完全归甲方所有；未经甲方书面明确授权，乙方不得用于模型训练或向任何第三方共享。",
        explanation: "AI SaaS 采购核心红线：防止企业核心商业数据泄露并被供应商用于模型训练。",
        updated_at: now,
      },
      {
        rule_id: "R-04",
        title: "定制开发源代码知识产权应归委托方（甲方）所有",
        category: "知识产权",
        level: "high",
        keywords: ["归乙方永久所有", "业余开源项目", "无偿所有"],
        standard_clause: "乙方为本定制项目专门开发的全部源代码、文档及知识产权在尾款结清后全部归甲方所有（乙方原有通用底层框架除外）。",
        explanation: "花钱定制开发却拿不到源码版权，会导致后期无法自主迭代或被供应商绑定。",
        updated_at: now,
      },
      {
        rule_id: "R-05",
        title: "竞业限制期限 ≤2 年且必须支付经济补偿",
        category: "劳动竞业",
        level: "high",
        keywords: ["离职后 3 年", "不另行支付经济补偿"],
        standard_clause: "竞业限制期限最长不超过 2 年，且公司须在竞业期间按月支付不低于离职前 12 个月平均工资 30% 的经济补偿金。",
        explanation: "根据《劳动合同法》，竞业期限不得超过 2 年，且不付补偿金的竞业条款属严重违法。",
        updated_at: now,
      },
      {
        rule_id: "R-06",
        title: "验收期过短（不足 10 个工作日）与赔偿不对等",
        category: "资金违约",
        level: "medium",
        keywords: ["3 日内", "默认验收通过", "不超过已收款项的 5%"],
        standard_clause: "甲方自收到交付物之日起享有不少于 15 个工作日的验收测试期；双方违约赔偿上限应对等设定为合同总额的 20%。",
        explanation: "3 天默认验收容易导致带 Bug 强行结项，且 5% 赔偿上限对乙方缺乏约束力。",
        updated_at: now,
      },
    ],
    findings: [],
    traces: [],
  };
}

export function loadContractStore(): ContractAuditStore {
  if (typeof window === "undefined") return createInitialContractStore();
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return createInitialContractStore();
    const parsed = JSON.parse(raw) as ContractAuditStore;
    if (!parsed || !Array.isArray(parsed.rules)) return createInitialContractStore();
    return parsed;
  } catch {
    return createInitialContractStore();
  }
}

export function saveContractStore(store: ContractAuditStore): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(store));
  } catch {
    // 忽略
  }
}

export function resetContractStore(): ContractAuditStore {
  const init = createInitialContractStore();
  saveContractStore(init);
  return init;
}

export async function runContractAudit(
  store: ContractAuditStore,
  contractId: string,
  contractTitle: string,
  contractText: string,
  apiCfg: AuditApiSettings,
  onProgress?: (msg: string) => void
): Promise<{ findings: RiskFinding[]; score: number; summary: string; trace: AuditTraceLog }> {
  const t0 = performance.now();
  onProgress?.("📄 正在按段落切分合同条款并检索法务红线库...");

  const paragraphs = contractText
    .split(/\n+/)
    .map((p) => p.trim())
    .filter((p) => p.length >= 8);

  const matchedFindings: RiskFinding[] = [];
  const usedRuleIds = new Set<string>();

  for (const para of paragraphs) {
    for (const rule of store.rules) {
      if (usedRuleIds.has(rule.rule_id)) continue;
      const hit = rule.keywords.some((kw) => kw.trim() && para.includes(kw.trim()));
      if (hit) {
        usedRuleIds.add(rule.rule_id);
        matchedFindings.push({
          finding_id: `FND-${Date.now().toString().slice(-4)}-${matchedFindings.length + 1}`,
          contract_id: contractId,
          contract_title: contractTitle,
          rule_id: rule.rule_id,
          rule_title: rule.title,
          level: rule.level,
          original_excerpt: para,
          risk_reason: rule.explanation,
          suggested_revision: rule.standard_clause,
          hil_status: "pending",
        });
      }
    }
  }

  const highCount = matchedFindings.filter((f) => f.level === "high").length;
  const medCount = matchedFindings.filter((f) => f.level === "medium").length;
  const score = Math.max(15, 100 - highCount * 20 - medCount * 10);

  let mode = "零 Key 本地 RAG 红线审查引擎";
  let summary = matchedFindings.length
    ? `本次审查共切分 **${paragraphs.length} 段**条款，对照企业红线库（${store.rules.length} 条）检出 **${matchedFindings.length} 处风险**（其中高危 **${highCount} 处**、中危 **${medCount} 处**），合同健康分 **${score}/100**。所有高危项已自动推送至「⚖️ 法务复核 HIL」队列等待人工确认。`
    : `本次审查共核验 **${paragraphs.length} 段**条款，未命中当前红线库（${store.rules.length} 条）中的已知高危关键词，合同健康分 **100/100**。`;

  const useRealLlm = Boolean(apiCfg.apiKey.trim() && apiCfg.baseUrl.trim() && apiCfg.model.trim());
  if (useRealLlm) {
    mode = `直连 ${apiCfg.model}（结构化风控综述）`;
    onProgress?.(`⚡ 正在由 ${apiCfg.model} 生成法务风控综合评审意见...`);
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
          temperature: apiCfg.temperature ?? 0.2,
          messages: [
            {
              role: "system",
              content:
                "你是资深企业法务风控总监。请基于已命中的合同风险清单，用 3 句话输出高管视角的签约风险结论与最优先谈判底线。",
            },
            {
              role: "user",
              content: `合同名称：${contractTitle}\n健康分：${score}/100\n检出风险：${JSON.stringify(
                matchedFindings.map((f) => ({ rule: f.rule_title, level: f.level, excerpt: f.original_excerpt }))
              )}`,
            },
          ],
        }),
      });
      if (resp.ok) {
        const data = await resp.json();
        const txt = data.choices?.[0]?.message?.content?.trim();
        if (txt) summary = txt;
      }
    } catch {
      mode = "零 Key 本地 RAG 红线审查引擎（真模型回退）";
    }
  } else {
    await new Promise((r) => setTimeout(r, 320));
  }

  // 更新 store 中的当前合同 findings（替换同 contract_id 旧记录）
  store.findings = [
    ...matchedFindings,
    ...store.findings.filter((f) => f.contract_id !== contractId),
  ];

  const trace: AuditTraceLog = {
    trace_id: `AUD-${Date.now().toString().slice(-5)}`,
    created_at: nowStr(),
    contract_title: contractTitle,
    total_findings: matchedFindings.length,
    high_count: highCount,
    score,
    latency_ms: Math.max(40, Math.round(performance.now() - t0)),
    mode,
  };
  store.traces.unshift(trace);
  saveContractStore(store);

  return { findings: matchedFindings, score, summary, trace };
}

export function buildRevisedContractText(originalText: string, findings: RiskFinding[]): string {
  let revised = originalText;
  for (const f of findings) {
    if (f.hil_status === "accepted" && revised.includes(f.original_excerpt)) {
      revised = revised.replace(f.original_excerpt, `${f.suggested_revision}  /* ✅ 已采纳法务修订 */`);
    }
  }
  return revised;
}
