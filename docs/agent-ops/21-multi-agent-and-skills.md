---
title: 21. 多智能体协作（Multi-Agent）与 Agent Skills
order: 21
---

# 21. 多智能体协作（Multi-Agent）与 Agent Skills

当业务复杂度上升，单个 Prompt 往往会膨胀到几千字、挂载几十个工具，最终陷入「指令互相打架、工具频频选错」的泥潭。本章带你掌握两大企业级破局方案：**Multi-Agent（多智能体分工协作）** 与 2025-2026 成为行业开放标准的 **Agent Skills（技能包与渐进式披露）**。

先通过下面的交互动画，直观感受主管 Agent 与专员 Agent 如何并行派单、接力产出报告：

<AnimDiagram
  file="multi-agent-collab.html"
  title="Multi-Agent 多智能体分工协作交互动画"
  height="430"
  caption="点击下一步，看主管 Agent 如何并行派单给数据专员和政策专员，再由报告专员接力写出改进建议。"
/>

## 一、什么时候才真正需要 Multi-Agent？（反过度设计原则）

工程界的第一条铁律是：**能用单 Agent + 优质工具解决的问题，绝不强行拆成 Multi-Agent**。每多加一层 Agent 路由，都会带来额外的网络延迟、Token 翻倍以及不可控的推理抖动。只有满足以下三个信号之一时，才值得引入多智能体：

1. **工具数量超过 15~20 个，出现「选择困难症」**：大量工具 Schema 挤占上下文窗口，相似工具（如 `query_order_v1` 和 `query_order_detail`）极易导致模型幻觉选错。按职责拆成多个专员后，每个专员只看 3~6 个专属工具，准确率立竿见影。
2. **上下文隔离与最小权限边界**：例如「数据分析专员」查询出 5 万字原始 JSON 日志后，只需把提炼好的 5 行结论交给「报告专员」，防止脏数据污染最终文风；同时可把「只读查询权限」与「高危写库/发邮件权限」硬隔离在不同 Agent 中。
3. **异构模型成本分层**：用高智商推理模型当「主管」负责拆解任务与质量把关，把并发网页抓取、数据清洗交给便宜极速的轻量模型（如本地 `qwen2.5:14b` 或云端 Flash/Mini 系列），兼顾效果与账单。

## 二、三大主流 Multi-Agent 协作拓扑

业界框架（如 LangGraph、OpenAI Agents SDK）沉淀出三种最核心的协作拓扑，选型直接决定系统的可控性与延迟表现：

```mermaid
flowchart TB
    subgraph S1["1. Supervisor (主管派单模式)"]
        direction TB
        Sup["主管 Agent (路由与汇总)"] <--> W1["数据专员"]
        Sup <--> W2["政策专员"]
        Sup <--> W3["报告专员"]
    end

    subgraph S2["2. Swarm / Handoffs (接力移交模式)"]
        direction LR
        Triage["客服前台"] -->|"transfer_to_refund"| Refund["售后退款专员"]
        Triage -->|"transfer_to_tech"| Tech["技术排查专员"]
        Refund -->|"escalate"| Tech
    end

    subgraph S3["3. Hierarchical (层级团队模式)"]
        direction TB
        Top["总控主管"] <--> LeadA["研发组长 (私有状态)"]
        Top <--> LeadB["运营组长 (私有状态)"]
        LeadA <--> Dev1["代码专员"]
        LeadA <--> Dev2["测试专员"]
    end
```

### 三大拓扑核心特征与选型对比

| 协作拓扑 | 控制权与交互方式 | 并行能力 | 上下文隔离 | 延迟与 Token 开销 | 典型适用场景 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Supervisor（主管派单）** | 中央主管把专员封装为工具调用，结果统一回流主管，**最易调试、企业首选** | **强**（可单轮并行 Fan-out 多专员） | **强**（专员只收任务指令，不继承闲聊历史） | 中（每次请求多一次主管路由调用） | 研报生成、多源数据汇总、跨系统审批 |
| **Swarm / Handoffs（接力移交）** | 去中心化；当前 Agent 通过 `transfer_to_xxx` 工具把会话控制权直接移交给下家，下家直接对话用户 | 弱（串行接力，同一时刻仅一个活跃 Agent） | 中（需主动裁剪移交历史） | **低**（无主管中转，多轮对话响应快） | 智能客服分流（前台 → 售后 / 技术）、售前咨询 |
| **Hierarchical（层级团队）** | 多级嵌套子图；各业务小组内部维护私有状态，仅向总控主管汇报最终摘要 | **强**（跨团队、团队内均可并行） | **极强**（状态按部门分层封装） | 高（层级越深链路越长，需严格控层数） | 大型软件工程自动化、跨部门复杂长链路项目 |

你可以在下面的在线运行器中直接体验并修改多智能体协作流程：

<PythonRunner preset="ch21-multi-agent" />

## 三、Multi-Agent 工程三大致命坑与解法

很多 Demo 跑得很惊艳，一上线就翻车，90% 源于以下三个工程深坑：

### 坑 1：Token 成本指数级放大
- **病因**：每次 Agent 间通信都把完整的 `messages` 对话历史原封不动转发给下家，5 个 Agent 协作一轮，上下文重复计费 5~10 倍。
- **解法**：严格执行**「摘要回传」**——专员的中间思考过程和原始工具返回留在私有沙箱内，只向主管返回最终提炼结果；同时对简单子任务降级使用轻量模型。

### 坑 2：上下文信息在交接中丢失或失真
- **病因**：只靠自然语言把前序对话总结给下家，关键订单号、用户权限级别、约束条件常在转述中漏掉。
- **解法**：使用 **Pydantic 结构化 Handoff Payload** 强约束移交协议，把确定性事实与业务字段显式传递，拒绝模糊闲聊。

### 坑 3：两个 Agent 互相甩锅导致死循环
- **病因**：售后专员判断属于系统 Bug 移交给技术专员，技术专员排查无果又踢回售后，烧光额度的同时前端卡死。
- **解法**：在全局编排状态中引入 **`max_handoffs` 硬熔断器** 与已访问路径追踪；超限后立刻终止移交并触发兜底策略（如转人工客服或由主管强行收敛）。

```python
from pydantic import BaseModel, Field

class HandoffPayload(BaseModel):
    """结构化移交载荷：只传确定事实与约束，不传整段闲聊历史"""
    target_agent: str = Field(..., description="目标专员名称")
    order_id: str = Field(..., description="关联业务单号")
    verified_facts: list[str] = Field(default_factory=list, description="已核实的客观事实")
    unresolved_goal: str = Field(..., description="需要下家解决的具体目标")

class MultiAgentGuard:
    """全局移交熔断器：防止 Agent 互相踢皮球死循环"""
    def __init__(self, max_handoffs: int = 4):
        self.max_handoffs = max_handoffs
        self.history: list[str] = []

    def can_handoff(self, payload: HandoffPayload) -> tuple[bool, str]:
        if len(self.history) >= self.max_handoffs:
            return False, f"触发熔断：移交次数已达上限 {self.max_handoffs}，转入人工兜底"
        if len(self.history) >= 2 and self.history[-2] == payload.target_agent:
            return False, f"检测到 A-B-A 乒乓循环（{payload.target_agent}），强制收敛"
        self.history.append(payload.target_agent)
        return True, "允许移交"
```

## 四、2025-2026 新范式：Agent Skills（技能包）与渐进式披露

当团队积累了 50 份业务 SOP（财报审阅、SQL 安全审计、合同风控、周报格式化……），既不想拆成 50 个臃肿的 Sub-Agent，又**绝对不能把 50 份 SOP 全塞进 System Prompt**——那样会导致首轮请求就烧掉数万 Token、引发「Lost in the Middle（中间信息遗忘）」注意力稀释，且不同 SOP 的格式规范会彼此冲突。

2025 年底由 Anthropic 提出并演进为开放规范（`agentskills.io`）的 **Agent Skills（技能包）** 给出了优雅解法：**文件系统模块化 + 三层渐进式披露（Progressive Disclosure）**。

### `SKILL.md` 目录结构与三层按需加载机制

每个 Skill 是一个独立目录，核心由 `SKILL.md` 及可选资源组成：

```text
skills/
└── sql-safety-audit/
    ├── SKILL.md           # 必填：YAML 元数据 + 核心操作 SOP
    ├── references/        # 可选：细则文档（如各数据库方言规范）
    │   └── mysql-rules.md
    └── scripts/           # 可选：确定性校验脚本
        └── check_ddl.py
```

三层渐进式加载流程如同查阅一本带目录的工程手册：
- **Layer 1（发现层 · 元数据目录）**：Agent 启动时，仅扫描所有 `SKILL.md` 的 YAML Frontmatter（`name` + `description`），每个技能仅占约 50~100 Token，常驻 System Prompt。
- **Layer 2（激活层 · 正文 SOP）**：仅当用户请求命中某个技能的 `description` 时，Agent 才调用工具把该 `SKILL.md` 的 Markdown 正文加载进当前上下文。
- **Layer 3（执行层 · 绑定脚本与参考文档）**：只有当 `SKILL.md` 正文明确指引需要查阅某份细则或执行校验脚本时，才按需读取 `references/` 或运行 `scripts/`。

### 标准 `SKILL.md` 示例

```markdown
---
name: sql-safety-audit
description: 审查 SQL 查询与表结构变更（DDL）中的全表扫描、锁表风险及注入隐患。当用户要求审查 SQL、评审数据库变更脚本时触发。
---

# SQL 安全与性能审查 SOP

## 执行步骤
1. 检查是否包含未带 `WHERE` 条件的 `UPDATE` / `DELETE` 语句，存在则直接标记为 **P0 阻断**。
2. 检查大表 `ALTER TABLE` 变更是否可能导致长时间锁表；若涉及 MySQL 8.0 在线 DDL 细节，按需读取 `references/mysql-rules.md`。
3. 如需自动校验语法与索引命名规范，运行 `scripts/check_ddl.py <sql_file>`。

## 输出格式
按「风险等级（P0/P1/P2）」「问题定位」「安全改写建议」三段输出。
```

### 轻量 Python Skill Router 加载器完整代码

不需要任何重型框架，40 行纯 Python 即可在自己的 Agent 中实现标准三层渐进式加载：

```python
import re
from pathlib import Path

class SkillRouter:
    """支持 Layer 1 元数据扫描、Layer 2 按需加载正文、Layer 3 安全解析绑定资源"""
    def __init__(self, skills_root: str = "skills"):
        self.root = Path(skills_root).resolve()
        self.registry: dict[str, dict] = {}
        self._scan_layer1_metadata()

    def _scan_layer1_metadata(self) -> None:
        for skill_md in self.root.glob("*/SKILL.md"):
            raw = skill_md.read_text(encoding="utf-8")
            match = re.match(r"^---\s*\n(.*?)\n---\s*\n(.*)", raw, re.DOTALL)
            if not match:
                continue
            frontmatter, body = match.group(1), match.group(2).strip()
            meta = dict(re.findall(r"^(\w[\w-]*):\s*(.+)$", frontmatter, re.MULTILINE))
            name = meta.get("name", skill_md.parent.name).strip()
            self.registry[name] = {
                "description": meta.get("description", "").strip(),
                "dir": skill_md.parent,
                "body": body,
            }

    def build_layer1_prompt(self) -> str:
        """Layer 1：生成极省 Token 的技能目录注入 System Prompt"""
        lines = ["可用技能目录（仅在任务匹配时调用 load_skill 加载详细 SOP）："]
        for name, info in self.registry.items():
            lines.append(f"- `{name}`: {info['description']}")
        return "\n".join(lines)

    def load_skill(self, skill_name: str) -> str:
        """Layer 2：命中后按需加载完整 SKILL.md 正文"""
        if skill_name not in self.registry:
            return f"未找到技能: {skill_name}"
        return self.registry[skill_name]["body"]

    def read_resource(self, skill_name: str, rel_path: str) -> str:
        """Layer 3：按需读取绑定参考文档（防止路径穿越）"""
        skill_dir = self.registry[skill_name]["dir"].resolve()
        target = (skill_dir / rel_path).resolve()
        if not str(target).startswith(str(skill_dir)) or not target.exists():
            raise ValueError(f"非法或不存在的技能资源路径: {rel_path}")
        return target.read_text(encoding="utf-8")
```

> **选型黄金法则**：当业务需要**不同工具权限、隔离上下文或并行执行**时，用 **Multi-Agent**；当同一个 Agent 需要掌握**几十种专业领域 SOP 和脚本模板**时，用 **Agent Skills**。两者组合（主管路由 + 专员按需挂载 Skills）正是当下最稳健的复杂 Agent 架构。

## 五、分层课后练习

### 基础题：架构反过度设计诊断
请判断以下三个业务场景应选择「单 Agent + Skills」「Supervisor」还是「Swarm / Handoffs」，并说明理由：
1. 一个个人编程助手，需要按需处理 Git 提交规范、Dockerfile 优化、SQL 审查、周报总结等 12 类固定 SOP。
2. 电商售后客服系统，用户先和前台对话核对订单，确认要退货后由退款专员继续多轮沟通，确认是商品故障则转接技术工程师。
3. 企业竞品分析系统，需要同时抓取官网公告、财报 PDF、社媒舆情，最后汇总成高管简报。

::: details 参考答案
1. **单 Agent + Agent Skills**：本质是同一主体复用不同领域的 SOP 规范，无需多智能体并行或权限硬隔离；用 `SKILL.md` 渐进式披露最省 Token 且易维护。
2. **Swarm / Handoffs（接力移交）**：属于典型的多轮会话分流场景，移交后由专员直接与用户持续对话，免去主管中转延迟。
3. **Supervisor（主管派单）**：需要并行 Fan-out 多个数据源专员并隔离原始抓取噪音，最后由主管统一汇总把关。
:::

### 进阶题：编写一份标准 `SKILL.md` 技能包
为你当前工作或学习中的一个高频重复任务（例如「API 接口文档审查」或「简历岗位匹配评估」）设计技能包目录，写出包含标准 YAML Frontmatter 与明确触发条件的 `SKILL.md`，并规划至少 1 个 Layer 3 绑定资源文件。

::: details 参考答案
目录结构示例：`skills/api-doc-review/SKILL.md` + `skills/api-doc-review/references/error-codes.md`。
要点检查：
1. `name` 仅含小写字母、数字与连字符（如 `api-doc-review`）；
2. `description` 写清「做什么 + 什么时候触发」（如「审查 RESTful OpenAPI 文档的命名规范、鉴权声明与错误码完整性。当用户提供接口文档或 Swagger YAML 要求评审时使用。」）；
3. 正文 SOP 清晰指引仅在核对错误码段时读取 `references/error-codes.md`，不把完整错误码表硬塞进 `SKILL.md` 正文。
:::

### 挑战题：给多智能体链路加上结构化移交与熔断保护
基于本章 `HandoffPayload` 与 `MultiAgentGuard` 代码，扩展实现一个 `dispatch_handoff(state, payload)` 函数：当触发 `max_handoffs` 熔断或检测到 A-B-A 乒乓循环时，自动把已收集的所有 `verified_facts` 聚合生成一份结构化升级工单（JSON），避免直接向用户抛出 500 异常。

::: details 参考答案
核心思路：
1. 在 `state` 中维护 `collected_facts: list[str]` 与 `guard = MultiAgentGuard(max_handoffs=4)`。
2. 每次收到 `HandoffPayload` 时先合并去重 `verified_facts`，再调用 `ok, reason = guard.can_handoff(payload)`。
3. 若 `ok` 为 `False`，构造兜底字典 `{"status": "escalated_to_human", "reason": reason, "order_id": payload.order_id, "facts": state["collected_facts"], "pending_goal": payload.unresolved_goal}` 返回给上游业务接口，实现优雅降级与完整审计留痕。
:::
