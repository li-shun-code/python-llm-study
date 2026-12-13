---
title: 13. 用“开卷考试”秒懂 RAG：向量化与文档切块
order: 13
---

# 13. 用“开卷考试”秒懂 RAG：向量化与文档切块

大语言模型（LLM）像一位博学的闭卷考生：它读过海量公开互联网数据，但不知道你公司昨天的制度更新、内部故障手册或私有合同。**RAG（Retrieval-Augmented Generation，检索增强生成）**的本质就是把“闭卷考试”变成“开卷考试”——先从私有知识库精准翻出最相关的几段原文，再把原文塞进 Prompt 让模型基于证据作答，从而大幅压低幻觉并实现知识实时更新。

## 一、RAG 的离线索引与在线检索双链路

工业级 RAG 永远拆成**离线索引（Indexing）**和**在线检索（Retrieval）**两条独立链路：离线阶段提前把文档切块并算好向量坐标存起来；在线阶段用户一提问，毫秒级召回最相关的 Top-K 片段交给大模型生成回答。

```mermaid
flowchart LR
    subgraph Offline["离线索引链路 (Indexing)"]
        D1["原始文档 (PDF/MD/Word)"] --> D2["清洗与文档切块 (Chunking)"]
        D2 --> D3["向量化 (Embedding Model)"]
        D3 --> D4["写入向量库与元数据索引"]
    end
    subgraph Online["在线检索链路 (Retrieval & Generation)"]
        Q1["用户提问 (Query)"] --> Q2["同一 Embedding 模型向量化"]
        Q2 --> Q3["向量库 Top-K 检索"]
        D4 -.-> Q3
        Q3 --> Q4["拼接 Prompt + 召回片段"]
        Q4 --> Q5["LLM 生成带依据的回答"]
    end
```

<AnimDiagram
  file="rag-pipeline.html"
  title="RAG 检索增强生成 5 步全流程动态演示"
  height="520"
  caption="记住这两大步：提前把资料切块建好坐标（离线准备），用户来问时秒找最接近的 2 块喂给 AI（在线开卷回答）。"
/>

## 二、Embedding 深度解析：把文字翻译成语义坐标

传统关键词搜索（如 `Ctrl+F` 或 SQL `LIKE`）只能匹配字面：用户搜“笔记本充不进电”，无法命中写着“电源适配器无法供电”的段落。**Embedding（嵌入模型）**会把任意文本压缩成一串固定长度的浮点数数组——**稠密向量（Dense Vector）**，语义越相近的文本，在多维空间里的方向越接近。

### 1. 余弦相似度 vs 点积 vs 欧氏距离

向量库衡量“两段话有多像”常用三种度量方式：

- **余弦相似度（Cosine Similarity）**：计算公式为 `cos(A, B) = (A · B) / (||A|| * ||B||)`，取值范围 `-1` 到 `1`。它只看向量夹角、忽略文本长短带来的模长差异，是文本检索的绝对主力。
- **点积（Dot Product / Inner Product）**：计算 `A · B`，速度最快。当向量已做 L2 归一化（长度为 1，如 OpenAI 与 BGE 默认输出）时，**点积在数学上完全等价于余弦相似度**。
- **欧氏距离（L2 Distance）**：衡量两点间的直线距离，值越小越相似，对向量模长敏感，常用于图像特征或未归一化向量。

### 2. 2025–2026 主流中英文 Embedding 模型选型

选型时通常参考权威榜单 **MTEB / C-MTEB**，结合部署形态、上下文长度与多语言能力做取舍：

| 模型名称 | 部署方式 | 默认维度 | 上下文窗口 | 核心特点与适用场景 |
| :--- | :--- | :--- | :--- | :--- |
| **BGE-M3** (BAAI) | 开源自托管 (MIT) | 1024 | 8K | 100+ 语言，单模型同时输出 Dense + Sparse + ColBERT 多向量，极适合私有化混合检索 |
| **text-embedding-3-small / large** (OpenAI) | 云端 API | 1536 / 3072 | 8K | 零运维开箱即用，原生支持 MRL 降维；`-large` 截断到 256 维仍强于旧代 1536 维 `ada-002` |
| **text-embedding-v3** (阿里云百炼) | 云端 API | 1024 (可配) | 8K | 国内直连低延迟，中文及多语言表现均衡，支持自定义输出维度 |
| **Qwen3-Embedding** (0.6B / 4B / 8B) | 开源自托管 (Apache 2.0) | 1024 ~ 4096 | 32K | MTEB 多语言榜单第一梯队，32K 超长上下文，支持指令感知与 MRL 灵活维度 |

### 3. 维度与 Matryoshka（MRL）俄罗斯套娃降维

向量维度越高，语义表达越细腻，但向量库内存占用和检索耗时会线性暴涨。现代模型（如 `text-embedding-3`、`Qwen3-Embedding`、`text-embedding-v3`）普遍采用 **Matryoshka Representation Learning（MRL）** 训练：把最重要的语义信息优先压缩在前几百维。你可以在调用 API 时指定 `dimensions=512` 或 `768`，存储成本直降 50%–75%，而召回精度损失极小。

> **生死铁律：入库与查询必须使用完全相同的 Embedding 模型（及相同的截断维度）！**
> 不同模型的向量空间坐标系互不兼容。如果你用 `BGE-M3` 建库，却用 `text-embedding-3-small` 查库，不仅维度可能直接报错，即便维度碰巧都是 1024，算出来的相似度也是毫无意义的乱数。更换模型时，**必须全量重建向量索引**。

## 三、5 大生产级文档切块策略演进

“Garbage in, garbage out”——在 RAG 调优里，**80% 的召回失败根源不在大模型，而在切块（Chunking）**：切得太碎，语义残缺丢失主语；切得太长，无关噪音稀释了核心向量，还浪费 Token。

<AnimDiagram
  file="chunking-hybrid-search.html"
  title="文档切分策略与混合查找对比演示"
  height="430"
  caption="小诀窍：切块时前后保留 50 字左右的重叠内容（Overlap），并把章节标题拼在每块开头，检索准确率会飙升！"
/>

生产实践中，切块策略经历了五个清晰的演进阶段：

| 策略 | 核心做法 | 优点 | 局限与适用场景 |
| :--- | :--- | :--- | :--- |
| **1. 固定长度 + Overlap** | 每 500 字硬切一刀，相邻块保留 50–100 字重叠 | 实现最简单，算力零开销 | 容易把完整句子或表格拦腰斩断；仅适合纯文本原型验证 |
| **2. 递归字符切分** | 按 `["\n\n", "\n", "。", "！", " ", ""]` 优先级逐级退避切分 | 优先保持段落与句子完整，通用性极强 | 不理解标题层级，跨节内容易失去归属 |
| **3. 结构感知 + 面包屑** | 先按 Markdown `#`/`##` 或 HTML 标题分节，再在每块头部拼接路径 `【手册 > 售后 > 退换货】` | 完美保留文档层级语义，性价比最高 | 依赖文档本身有较规范的标题结构；**技术文档/制度手册首选** |
| **4. 父子文档切分 (Parent-Child)** | 用小块（如 200 字）做精准向量检索，命中后把其所属的大块父文档（如 1000 字）喂给 LLM | 兼得“小块检索准”与“大块上下文全” | 需维护父子 ID 映射表；适合复杂制度、法律条文与长篇论文 |
| **5. Contextual Retrieval** | Anthropic 提出：入库前用廉价 LLM 通读全文，为每块生成 50 字左右的上下文定位句再向量化 | 彻底解决代词指代不明与缺主语问题，**官方实测单用降 49% 召回失败率，结合 Rerank 降 67%** | 离线入库需额外调用一次 LLM（配合 Prompt Caching 成本极低，约 1 美元/百万 Token） |

举个直观例子：某财报片段只写着“本季度营收同比增长 3%”，普通切块后检索“某公司 2024 Q2 营收”根本召回不到它。**Contextual Retrieval** 会在入库前自动给它补上前缀：“【上下文定位】本段摘自 ACME 公司 2024 年第二季度财报，说明当季营收较上一季度的增长情况。”——语义向量和关键词索引立刻同时命中！

## 四、实战：手写结构感知递归切块器并跑通 Mini-RAG

下面这段纯标准库 Python 代码实现了一个可直接用于生产预处理管道的 **Markdown 标题感知 + 递归字符切分 + Overlap + 面包屑元数据注入** 切块器：

```python
import re
from dataclasses import dataclass


@dataclass
class Chunk:
    chunk_id: str
    breadcrumb: str
    content: str
    full_text: str  # 注入面包屑后的入库文本


def split_recursive(text: str, chunk_size: int = 240, overlap: int = 40) -> list[str]:
    """按段落 -> 换行 -> 句号逐级退避切分，并保留相邻 Overlap。"""
    if len(text) <= chunk_size:
        return [text.strip()] if text.strip() else []

    separators = ["\n\n", "\n", "。", "！", "？", "；", " "]
    parts = [text]
    for sep in separators:
        if sep in text:
            raw = text.split(sep)
            parts = [p + sep if i < len(raw) - 1 else p for i, p in enumerate(raw) if p.strip()]
            break

    chunks: list[str] = []
    buf = ""
    for part in parts:
        if len(buf) + len(part) <= chunk_size:
            buf += part
        else:
            if buf.strip():
                chunks.append(buf.strip())
            # 保留上一块末尾 overlap 字符作为上下文衔接
            tail = buf[-overlap:] if overlap > 0 else ""
            buf = (tail + part).strip()
            # 极端单句超长时兜底硬切
            while len(buf) > chunk_size:
                chunks.append(buf[:chunk_size].strip())
                buf = buf[chunk_size - overlap :].strip()
    if buf.strip():
        chunks.append(buf.strip())
    return chunks


def chunk_markdown(md_text: str, doc_title: str, chunk_size: int = 240, overlap: int = 40) -> list[Chunk]:
    """按 Markdown 标题层级切分，并向每个切片注入面包屑路径。"""
    heading_stack: list[tuple[int, str]] = []
    sections: list[tuple[str, str]] = []
    current_lines: list[str] = []

    def flush() -> None:
        body = "\n".join(current_lines).strip()
        if body:
            path = " > ".join([doc_title] + [t for _, t in heading_stack])
            sections.append((path, body))
        current_lines.clear()

    for line in md_text.splitlines():
        m = re.match(r"^(#{1,4})\s+(.+)$", line.strip())
        if m:
            flush()
            level, title = len(m.group(1)), m.group(2).strip()
            while heading_stack and heading_stack[-1][0] >= level:
                heading_stack.pop()
            heading_stack.append((level, title))
        else:
            current_lines.append(line)
    flush()

    results: list[Chunk] = []
    idx = 1
    for breadcrumb, body in sections:
        for piece in split_recursive(body, chunk_size=chunk_size, overlap=overlap):
            full_text = f"【{breadcrumb}】\n{piece}"
            results.append(Chunk(f"chunk_{idx:03d}", breadcrumb, piece, full_text))
            idx += 1
    return results


if __name__ == "__main__":
    sample_md = """
# 售后服务指南
## 退换货政策
自签收之日起 7 天内，商品未拆封且不影响二次销售，支持无理由退货。运费由平台运费险承担。
超过 7 天但在 15 天内如出现非人为硬件故障，可申请免费换新，需提供机身 SN 码与故障视频。
"""
    for c in chunk_markdown(sample_md, doc_title="用户手册", chunk_size=70, overlap=15):
        print(f"--- {c.chunk_id} ---")
        print(c.full_text)
```

把切块、向量化与余弦相似度检索串联起来，就是完整的最小可行 RAG 系统。本仓库已为你准备好开箱即用的端到端示例 `examples/03_mini_rag.py`，在项目根目录直接运行体验：

```bash
python examples/03_mini_rag.py
```

观察输出中不同提问命中的 Top-K 切片和余弦相似度分数，试试把 `examples/03_mini_rag.py` 里的切块大小调大或去掉标题前缀，直观对比召回排名的变化。

## 五、分层课后练习

### 基础练习：验证余弦相似度与归一化
用纯 Python（不依赖第三方库）编写 `cosine_similarity(vec_a: list[float], vec_b: list[float]) -> float`，验证当向量方向相同但长度放大 10 倍时，余弦相似度依然等于 `1.0`，而点积会放大 10 倍。

### 进阶练习：实现父子文档（Parent-Child）数据结构
基于上文的 `chunk_markdown`，扩展实现一个 `build_parent_child_index(md_text: str, doc_title: str)` 函数：以完整二级标题段落作为 `parent`（存入字典 `parent_store[parent_id]`），再把该段落切成 60 字的 `child` 小块（每块携带 `parent_id`），模拟“检索命中 `child` 后，回查并返回完整 `parent` 文本”的 Small-to-Big 流程。

::: details 点击展开：基础 + 进阶练习参考答案

```python
import math


# 1. 基础练习：纯 Python 余弦相似度与点积对比
def dot_product(a: list[float], b: list[float]) -> float:
    return sum(x * y for x, y in zip(a, b, strict=True))


def cosine_similarity(a: list[float], b: list[float]) -> float:
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(y * y for y in b))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return dot_product(a, b) / (norm_a * norm_b)


v1 = [0.3, 0.4]
v2 = [3.0, 4.0]  # 方向完全一致，模长放大 10 倍
print("余弦相似度:", round(cosine_similarity(v1, v2), 4))  # 1.0
print("点积:", round(dot_product(v1, v2), 4))              # 2.5


# 2. 进阶练习：父子文档切分索引
def build_parent_child_index(md_text: str, doc_title: str) -> tuple[dict[str, str], list[dict]]:
    parent_store: dict[str, str] = {}
    child_chunks: list[dict] = []

    # 先按大尺寸（如 600 字）切出完整父块
    parents = chunk_markdown(md_text, doc_title=doc_title, chunk_size=600, overlap=0)
    for p_idx, parent in enumerate(parents, start=1):
        parent_id = f"parent_{p_idx:03d}"
        parent_store[parent_id] = parent.full_text
        # 再将父块正文细切为 60 字子块用于精准向量匹配
        for c_idx, small in enumerate(split_recursive(parent.content, chunk_size=60, overlap=15), start=1):
            child_chunks.append({
                "child_id": f"{parent_id}_c{c_idx:02d}",
                "parent_id": parent_id,
                "text": f"【{parent.breadcrumb}】\n{small}",
            })
    return parent_store, child_chunks


# 模拟检索到某个 child 后回捞完整 parent 上下文
# hit_parent_text = parent_store[hit_child["parent_id"]]
```

:::
