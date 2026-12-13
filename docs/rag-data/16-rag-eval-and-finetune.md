---
title: 16. 知识库答不准怎么调？优化技巧与自动打分
order: 16
---

# 16. 知识库答不准怎么调？优化技巧与自动打分

搭好基础 RAG 后，几乎所有团队都会遇到同一堵墙：自己随便测两句觉得还行，一上线就被业务吐槽「明明文档里写了却说不知道」「把 A 产品的条款张冠李戴到 B 产品」。

凭感觉改 Prompt 属于「盲人摸象」。本章带你建立工程级的 **RAG 归因诊断法**、掌握 **五大高级 RAG 优化武器**、用 **RAGAS / RAG Triad + Pydantic LLM-as-a-Judge** 为 `capstone-smart-cs/data/knowledge_base.md` 打造自动化回归评测，最后理清 **Prompt vs RAG vs Long Context vs 微调（LoRA / SFT / DPO）** 的选型边界。

## 一、RAG 系统性归因诊断法

RAG 是一条「检索器 + 生成器」串联的流水线，答案出错绝不能笼统归咎于「模型笨」。调优的第一步永远是**把检索结果（Chunks）打印出来，肉眼判断故障落在哪一段**：

```mermaid
flowchart TD
    A["发现错误回答"] --> B["检查召回的 Top-K 文档块"]
    B --> C{"正确答案在召回块里吗?"}
    C -- "不在 (检索失败)" --> D["优化方向: 切分 / 改写 / 混合检索 / 增大召回"]
    C -- "在, 但排在靠后位置" --> E["优化方向: 加 Cross-Encoder 重排 (Rerank)"]
    C -- "在且靠前 (生成失败)" --> F["优化方向: 强约束 Prompt / 溯源引用 / 换更强模型"]
```

| 故障象限 | 典型表现 | 根因定位 | 首选修复手段 |
| :--- | :--- | :--- | :--- |
| **漏检（低召回）** | 文档里有原话，但 Top-K 压根没召回 | 切片把关键句切断、口语化提问与专有名词词汇不匹配 | 结构化分块、混合检索（BM25+向量）、Query Rewriting / Multi-Query |
| **错排（低精确）** | 召回 20 条里第 15 条才对，前 5 条全是噪声 | 向量相似度不等于问答相关性，噪声淹没上下文 | 两阶段检索（初筛 Top-30 → Reranker 精选 Top-5） |
| **幻觉（低忠实）** | 召回片段里没提，模型却靠预训练记忆自由发挥 | 缺少拒答约束与证据绑定 | 相似度阈值拒答、强制行内 `[来源ID]` 引用并代码校验 |
| **答偏（低相关）** | 引用的内容都真实，但没正面回答用户核心诉求 | 问题含糊、多轮指代不清，或 Prompt 过度冗长 | 多轮指代消解、精简上下文、降低 `temperature` |

## 二、五大高级 RAG 检索与生成优化武器

### 1. 多轮指代消解与 Query Rewriting（问题改写）

真实对话里用户很少把话说全：上一轮问「旗舰版年费多少」，下一轮只问「它支持退货吗？」。直接拿「它支持退货吗？」去做向量检索，必然捞出一堆无关条款。

**解法**：在检索之前增加一个轻量模型调用，结合最近 2~3 轮历史，将用户问题改写为**独立、完整、富含检索关键词的查询句**（如改写为「旗舰版订阅服务的退款与退货政策」）。

### 2. Multi-Query（多路扩展）与 HyDE（假设性文档嵌入）

- **Multi-Query**：让 LLM 把一个原问题从不同视角改写成 3~4 个子查询，分别检索后用 RRF（倒数排名融合）去重合并。适合用户表述模糊、同义词差异大的客服与知识库场景；代价是增加多路检索开销。
- **HyDE（Hypothetical Document Embeddings）**：问句和答案在向量空间里往往不够接近（问句短且疑问，答案长且陈述）。HyDE 先让 LLM 凭常识「编」一段假设性答案，再用这段假答案去向量库里搜真正的文档。
  - **注意边界**：HyDE 会增加一次完整 LLM 生成延迟；如果知识库全是**模型从未见过的内部代号或私有缩写**，假答案反而会把检索带偏，此时应优先用「原问题 + 混合检索」或与 HyDE 并行融合。

### 3. 相似度阈值拒答（Abstention）与动态 Top-K 裁剪

很多系统明明只检索到相似度 0.25 的垃圾片段，还硬塞给大模型，逼着模型「硬编一个答案」。工程上必须明确：**不会就拒答，是可靠 RAG 的核心特性，不是缺陷。**

- 在重排（Rerank）打分后设定硬阈值（例如 Cross-Encoder 分数低于 `0.35` 直接丢弃）。
- 如果过滤后剩余有效片段为 0，**直接短路返回标准拒答话术**（如「知识库中未检索到相关依据，建议转人工客服」），既杜绝幻觉，又省下生成 Token 费用。

### 4. 强制行内溯源引用（Citation Grounding）与代码校验

不仅要在 Prompt 里要求模型在每个关键结论后标注 `[doc_1]`，更要在**代码层用正则校验模型吐出的所有引用 ID**：

```python
import re


def verify_citations(answer: str, valid_ids: set[str]) -> tuple[bool, set[str]]:
    """校验模型输出中的所有 [来源ID] 是否真实存在于本次召回列表。"""
    cited_ids = set(re.findall(r"\[(doc_\d+)\]", answer))
    hallucinated = cited_ids - valid_ids
    return len(hallucinated) == 0, hallucinated


# 示例：本次仅召回了 doc_1 和 doc_2，模型若伪造 [doc_9] 会被立刻拦截
ok, bad = verify_citations("7 天内可无理由退款 [doc_1]，运费由平台承担 [doc_9]。", {"doc_1", "doc_2"})
print(f"校验通过: {ok}, 伪造引用: {bad}")  # 校验通过: False, 伪造引用: {'doc_9'}
```

## 三、定量评测体系：RAG Triad & RAGAS 四大核心指标

业界最主流的两套评测思想——**TruLens 的 RAG Triad（三元组）** 与 **RAGAS 四大指标**——本质都在把 RAG 拆成「检索」与「生成」两把尺子独立量分：

| 维度 | 指标名称（RAGAS / RAG Triad） | 评测对象 | 是否需要标准答案 | 一句话含义 |
| :--- | :--- | :--- | :--- | :--- |
| **检索侧** | `Context Precision`（上下文精确率） | 检索器 + 重排器 | 否 / 可选 | 真正有用的片段有没有排在 Top-K 最前面？ |
| **检索侧** | `Context Recall`（上下文召回率） | 检索器 + 切分器 | **是** | 答对问题所需的全部事实，检索器捞全了吗？ |
| **生成侧** | `Faithfulness` / `Groundedness`（忠实度） | 生成器（LLM） | 否 | 回答里的每句话都能从检索上下文里推导出来吗？ |
| **生成侧** | `Answer Relevancy`（回答相关性） | 生成器（LLM） | 否 | 最终回答是否直击用户原问题、没有答非所问？ |

### 实战：Golden Dataset + Pydantic LLM-as-a-Judge 自动打分脚本

不需要一上来就接入重型平台。针对 `capstone-smart-cs/data/knowledge_base.md`，先整理 20~50 条覆盖**常规问答、多条件边界题、知识库无答案的拒答题**的黄金测试集（Golden Dataset），再用强模型 + Pydantic 结构化输出做自动化批量回归打分：

```python
"""RAG 自动化回归打分脚本（LLM-as-a-Judge + Pydantic 强校验）。"""

import os
from openai import OpenAI
from pydantic import BaseModel, Field


class JudgeResult(BaseModel):
    reason: str = Field(description="先逐条比对上下文与回答，给出简明客观的扣分理由")
    faithfulness: int = Field(ge=1, le=5, description="忠实度 1-5：是否完全基于上下文无幻觉")
    relevancy: int = Field(ge=1, le=5, description="相关性 1-5：是否准确回应用户问题或正确拒答")


# 针对 capstone-smart-cs/data/knowledge_base.md 构造的微型黄金测试集
GOLDEN_CASES = [
    {
        "question": "商品签收几天内支持无理由退货？",
        "contexts": ["[doc_1] 普通商品自签收次日起 7 日内支持无理由退货，需保持包装完好。"],
        "answer": "自签收次日起 7 日内支持无理由退货，前提是保持包装完好 [doc_1]。",
        "should_abstain": False,
    },
    {
        "question": "公司明年是否计划赴港上市？",
        "contexts": ["[doc_1] 普通商品自签收次日起 7 日内支持无理由退货。"],
        "answer": "知识库中未提供关于上市计划的相关信息，暂无法回答。",
        "should_abstain": True,
    },
]


def judge_case(client: OpenAI, case: dict) -> JudgeResult:
    judge_prompt = f"""你是严谨的 RAG 质检评审员。请严格对照检索上下文评估回答质量：
- 若 should_abstain=True，模型必须明确拒答；只要编造事实，faithfulness 直接给 1 分。
- 请先在 reason 中写出比对依据，再给出整数打分。

用户问题：{case['question']}
是否应拒答：{case['should_abstain']}
检索上下文：
{chr(10).join(case['contexts'])}

模型回答：{case['answer']}"""

    resp = client.beta.chat.completions.parse(
        model="gpt-4o-mini",
        temperature=0.0,  # 固定为 0 降低打分漂移
        messages=[{"role": "user", "content": judge_prompt}],
        response_format=JudgeResult,
    )
    return resp.choices[0].message.parsed


def main() -> None:
    client = OpenAI(
        api_key=os.getenv("OPENAI_API_KEY"),
        base_url=os.getenv("OPENAI_BASE_URL"),
    )
    scores_f, scores_r = [], []
    for idx, case in enumerate(GOLDEN_CASES, start=1):
        res = judge_case(client, case)
        scores_f.append(res.faithfulness)
        scores_r.append(res.relevancy)
        print(f"Case {idx} | 忠实度={res.faithfulness}/5 | 相关性={res.relevancy}/5 | {res.reason}")

    print(
        f"\n汇总均分 -> 忠实度: {sum(scores_f)/len(scores_f):.2f}/5, "
        f"相关性: {sum(scores_r)/len(scores_r):.2f}/5"
    )


if __name__ == "__main__":
    main()
```

::: tip LLM-as-a-Judge 工程防偏见三原则
1. **先写理由再打分**：Pydantic 字段把 `reason` 放在分数前面，强迫裁判模型先做 CoT 比对再落分，稳定性显著高于直接吐数字。
2. **用更强的模型当裁判并锁死 `temperature=0`**：同时避免「自己批改自己」的同源偏见（如用 Claude/GPT-4o 评审开源或轻量模型输出）。
3. **成对 A/B 评测时交换位置**：大模型存在位置偏见（倾向于选排在第一个的答案），做新旧版本盲测时务必把 `(A, B)` 和 `(B, A)` 各评一次取一致结果。
:::

## 四、2025-2026 终极选型矩阵：Prompt vs RAG vs Long Context vs 微调

面对「怎么让大模型更懂我们业务」，2025-2026 年的工程共识非常清晰：**不要把微调当成往模型脑子里塞知识的工具**。

| 方案 | 本质改变什么 | 知识更新成本 | 延迟与单次成本 | 可溯源引用 | 最佳适用场景 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Prompt 工程** | 临时指令与少量示例 | 秒级修改 | 最低 | 无 | 角色设定、输出格式、轻量规则约束 |
| **Long Context（超长上下文）** | 把整份文档直接塞进窗口 | 实时替换 | 随文档线性上升（配合前缀缓存可降本） | 中 | 几十页合同/财报精读、跨全篇综合总结 |
| **RAG（检索增强）** | 回答时动态注入外部事实 | 分钟级更新索引 | 低且稳定（不随库总量暴涨） | **强** | 万级/百万级动态知识库、客服、需权限隔离与严格溯源 |
| **微调（LoRA / SFT / DPO）** | 模型行为、语气、推理风格与专有格式 | 需收集高质量标注数据并重新训练 | 推理无额外检索延迟，但训练维护成本高 | **弱** | 极高一致性话术风格、小模型蒸馏降本、垂直领域固定结构输出 |

**推荐落地顺序**：`Prompt 跑通基线` → `单文档先试 Long Context + 缓存，海量/动态知识上 RAG` → `建立 Golden Dataset 量化瓶颈` → `只有当行为风格/小模型延迟成为瓶颈时，再叠加 LoRA/SFT 或微调专属 Embedding/Reranker`。

## 五、分层课后练习

### 练习 1（基础题）：给 RAG 回答增加「引用合法性 + 拒答兜底」拦截器

编写函数 `guard_rag_answer(answer: str, valid_ids: set[str], max_score: float, threshold: float = 0.35) -> str`：当最高检索分低于 `threshold` 时直接返回标准拒答话术；否则校验回答中的 `[doc_X]` 引用是否全部在 `valid_ids` 中，若出现伪造引用，在回答末尾追加风险告警提示。

::: details 查看参考代码
```python
import re

ABSTAIN_MSG = "抱歉，当前知识库中未检索到足够依据，暂无法为您确认该问题。"


def guard_rag_answer(
    answer: str,
    valid_ids: set[str],
    max_score: float,
    threshold: float = 0.35,
) -> str:
    if max_score < threshold:
        return ABSTAIN_MSG

    cited = set(re.findall(r"\[(doc_\d+)\]", answer))
    invalid = cited - valid_ids
    if invalid:
        return f"{answer}\n\n[系统告警：检测到未在检索结果中的引用 {sorted(invalid)}，请人工复核]"
    return answer
```
:::

### 练习 2（进阶题）：为 `capstone-smart-cs/data/knowledge_base.md` 增加 CI 回归门禁

扩展上面的 `LLM-as-a-Judge` 脚本：增加 `pass_gate(avg_faithfulness: float, avg_relevancy: float)` 校验函数，要求平均忠实度不低于 `4.2`、平均相关性不低于 `4.0`，任意一项不达标时抛出 `SystemExit(1)`，模拟 CI/CD 上线前自动拦截质量退化。

::: details 查看参考代码
```python
def pass_gate(
    avg_faithfulness: float,
    avg_relevancy: float,
    min_f: float = 4.2,
    min_r: float = 4.0,
) -> None:
    failures: list[str] = []
    if avg_faithfulness < min_f:
        failures.append(f"忠实度 {avg_faithfulness:.2f} < 阈值 {min_f}")
    if avg_relevancy < min_r:
        failures.append(f"相关性 {avg_relevancy:.2f} < 阈值 {min_r}")

    if failures:
        print("CI 质量门禁未通过：" + "；".join(failures))
        raise SystemExit(1)
    print("CI 质量门禁通过，允许发布。")
```
:::

## 第三阶段通关自测

至此，你已经完整走通了 RAG 的「文档解析与分块 → Embedding 与向量库 → 混合检索与重排 → 高级优化与自动化评测」全链路。完成下方自测检验你的掌握程度：

<StageQuiz stage="3" />

恭喜通关第三阶段！下一阶段我们将进入 **第四阶段：Agent、工具调用与生产运维**，让大模型真正长出「手和脚」：[17. Function Calling 与工具调用实战](/agent-ops/17-function-calling.md)。
