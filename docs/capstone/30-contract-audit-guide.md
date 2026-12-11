---
title: 30. 实战案例二：法盾 Audit（AI 合同审查与合规风控系统）
---

# 30. 实战案例二：法盾 Audit（AI 合同审查与合规风控系统）

> 🚀 **在线全屏体验**：[点击直接进入「法盾 Audit」工作台](./contract-audit-demo.md)（内置 3 份高危真实合同模板、原文 vs 标准条款 Diff 对比、法务 HIL 审批队列与合规红线库热更新）。

---

## 一、企业级合同审查的真实工程架构

直接把一整份 50 页合同丢给大模型说“帮我看看有没有坑”，在真实法务场景里根本不可用：
- **没有企业标准**：大模型泛泛而谈“建议注意违约金”，却不知道公司红线规定「违约金上限不得超过 20%」。
- **无法直接改稿**：只吐一段大作文，法务还要自己去原文里一句句找、一句句改。
- **权责不清**：合同涉及巨额资金，AI **绝对不能**自动拍板签发，必须经过 **Human-in-the-Loop（HIL，人机协同审批）**。

**法盾 Audit** 采用「条款切分 + 红线 RAG 检索 + 结构化 Diff + HIL 复核」四段式流水线：

```mermaid
flowchart LR
    C["合同全文上传/编辑"] --> P["按条款段落切分"]
    P --> R["检索企业合规红线库 (RAG)"]
    R --> E["结构化风险打分与原文/修订 Diff"]
    E --> H{"法务人工复核 (HIL)"}
    H -- "审批采纳" --> F["自动替换原文生成修订终稿"]
    H -- "驳回/忽略" --> K["保留原条款并记录审计日志"]
```

---

## 二、核心工程亮点拆解

1. **红线知识库热更新**：当公司法务部新增一条规定（例如「禁止客户数据用于大模型训练」），只需在「📚 合规红线库」新增一条规则，无需微调模型，下一次审查立刻生效。
2. **结构化风险对象（RiskFinding）**：强制包含 `original_excerpt`（原文摘录）、`level`（高/中/低危）、`risk_reason`（法务依据）、`suggested_revision`（标准替换条款）与 `hil_status`（审批状态）。
3. **审批闭环联动**：在「⚖️ 法务复核 HIL」中点击「采纳」，系统精准将合同正文中的高危原句替换为红线标准条款，一键复制即可发给对方谈判。

---

## 三、完整可运行 Python 后端核心代码

安装 `pip install openai pydantic` 后即可运行以下带 Pydantic 强结构化校验的合同审查引擎：

```python
import json
from typing import Literal
from pydantic import BaseModel, Field
from openai import OpenAI

class RiskFinding(BaseModel):
    rule_title: str = Field(description="命中的企业红线规则标题")
    level: Literal["high", "medium", "low"] = Field(description="风险等级")
    original_excerpt: str = Field(description="合同中存在风险的原句摘录")
    risk_reason: str = Field(description="法务风控依据")
    suggested_revision: str = Field(description="可直接替换的标准修订条款")

class ContractAuditReport(BaseModel):
    health_score: int = Field(ge=0, le=100, description="合同健康分 0~100")
    executive_summary: str = Field(description="高管视角的 2~3 句签约建议")
    findings: list[RiskFinding]

REDLINE_RULES = [
    "【R-01 高危】禁止自动续约超 1 年或单方涨价，续约须另行书面签署。",
    "【R-02 高危】逾期违约金不得高于日万分之五，且赔偿总额上限不得超过合同额 20%，严禁无限连带责任。",
    "【R-03 高危】客户上传的数据所有权归甲方，严禁乙方用于大模型训练或向第三方共享。",
]

def audit_contract(contract_text: str, client: OpenAI, model: str = "deepseek-chat") -> ContractAuditReport:
    rules_ctx = "\n".join(REDLINE_RULES)
    resp = client.chat.completions.create(
        model=model,
        temperature=0.1,
        response_format={"type": "json_object"},
        messages=[
            {
                "role": "system",
                "content": (
                    "你是企业资深法务风控总监。请严格对照以下企业红线库审查合同，"
                    "并严格按 JSON Schema 输出（字段：health_score, executive_summary, findings）。\n"
                    f"企业红线库：\n{rules_ctx}"
                ),
            },
            {"role": "user", "content": contract_text},
        ],
    )
    raw = json.loads(resp.choices[0].message.content)
    return ContractAuditReport.model_validate(raw)

def apply_accepted_revisions(original: str, accepted_findings: list[RiskFinding]) -> str:
    revised = original
    for f in accepted_findings:
        if f.original_excerpt in revised:
            revised = revised.replace(f.original_excerpt, f.suggested_revision)
    return revised
```

---

## 四、动手实验建议

打开 [法盾 Audit 在线工作台](./contract-audit-demo.md) 完成以下完整业务闭环：
1. 在「📝 合同审查台」选择 **SaaS 云计算年度采购合同**，点击「🔍 一键 AI 红线审查」；
2. 切到「⚖️ 法务复核 HIL」逐条审批高危项，切回审查台观察左下角「合同终稿预览」自动完成原文替换；
3. 去「📚 合规红线库」新增一条规则（关键词填入 `放弃诉讼`），再次点击审查，观察原本漏检的第五条「争议解决」立刻被精准捕获！
