---
title: 12. 真实文档解析：PDF、Word、Excel 与表格处理
order: 12
---

# 12. 真实文档解析：PDF、Word、Excel 与表格处理

RAG 界有一句铁律：**Garbage In, Garbage Out（垃圾进，垃圾出）**。无论后面的向量模型多强、重排算法多精妙，只要第一步文档解析把双栏论文读串行、把财报表格压成一团乱码、或者漏掉了扫描件里的印章与数字，检索召回就注定崩盘。

本章带你搭建企业级 RAG 的文档解析（ETL）管道，掌握 2025-2026 主流解析工具选型、PDF 扫描页自动路由、Word 结构化还原、长表格表头继承切块，以及文档元数据与版本治理。

## 1. 企业级 RAG 的 ETL 管道全景

生产环境的知识库绝不只是纯文本 `.txt`，而是混杂着财报 PDF、制度 Word、报价 Excel 与扫描件。成熟的文档解析管道会将所有异构文件统一收敛为**带元数据的标准化 Markdown**：

```mermaid
flowchart LR
    S["多源异构文档 (PDF/DOCX/XLSX/扫描件)"] --> R["类型与扫描页路由 (Router)"]
    R -- "原生文本页" --> L["版面感知解析 (PyMuPDF/Docling/MinerU)"]
    R -- "低文字密度扫描页" --> V["OCR 或多模态 VLM 视觉解析"]
    L --> C["脏数据清洗 (去页眉页脚/断行修复)"]
    V --> C
    C --> M["元数据注入 (doc_id/source/page/hash)"]
    M --> O["标准化 Markdown 与表格卡片"]
```

为什么最终都要统一成 **Markdown**？因为大模型在预训练阶段见过海量 Markdown 语料，对 `#` 标题层级、列表和 `| col |` 表格语法的理解力远超纯文本，且天然方便后续按标题做语义切块。

## 2. 四大真实文档灾难与 2025-2026 工具选型矩阵

直接用传统纯文本库硬抽企业文档，通常会遭遇四大灾难：

1. **双栏/多栏错乱**：按 Y 坐标逐行抽取时，左栏第一行直接拼上右栏第一行，语义彻底粉碎。
2. **表格扁平化**：把多行多列数据压成无分隔符字符串，模型根本分不清数字属于哪一年、哪一列。
3. **扫描件静默空抽**：扫描版 PDF 本质是一叠图片，普通解析器不报错，直接返回空字符串。
4. **页眉页脚与水印噪音**：每页重复的“机密文档 第 X 页”截断跨页句子，严重污染向量语义。

针对不同场景与预算，2025-2026 年主流 Python 文档解析工具选型如下：

| 工具 | 核心机制 | 擅长场景 | 局限与协议注意点 |
| :--- | :--- | :--- | :--- |
| `PyMuPDF (fitz)` | C 引擎文本层抽取 | 干净的原生电子 PDF、极速首层过滤 | 无深度版面模型；商业闭源需注意 AGPL 协议 |
| `pdfplumber` | 字符坐标与线条定位 | 有明确框线的电子表格、固定版式单据 | 仅支持原生 PDF，无 OCR，大文件速度较慢 |
| `python-docx` / `pandas` | 解析 Office XML 结构 | 企业 Word 制度、Excel 报价单与明细表 | 需手动遍历段落与表格相对顺序 |
| `Docling` (IBM 开源) | 深度学习版面+表格模型 | 多格式统一转 Markdown/JSON、企业内网离线 | MIT 协议友好；依赖 PyTorch，CPU 速度较慢 |
| `MinerU` | 版面+公式+中文 OCR 流水线 | 中文双栏学术论文、研报、含公式财报 | 离线精度高；大规模商业使用需核对开源许可条款 |
| 多模态 VLM (如 GPT-4o / Qwen-VL) | 整页转图片直接视觉理解 | 盖章扫描件、手写体、复杂流程图与嵌套表 | 精度天花板，但单页推理成本与延迟最高 |

**工程最佳实践——混合分级路由**：先用极速的 `PyMuPDF` 扫描每一页；文字密度达标且版面简单的直接抽取，发现扫描页、复杂双栏或密集表格页，再**按页路由**给 `MinerU` / `Docling` 或 VLM，兼顾 90% 成本节约与核心页面高精度。

## 3. 生产级实战代码

### 3.1 PyMuPDF 扫描页自动检测与按页路由

本仓库的 `examples/10_pdf_doc_and_rerank.py` 中已经提供了基础的安全抽取函数 `extract_pdf_text_safely`。在生产环境中，我们需要在此基础上增加**文字密度检测**：当单页有效字符过少（或页面包含大面积覆盖图像）时，自动将该页渲染为高清图片并路由至 OCR 或多模态 VLM。

```python
from __future__ import annotations

import base64
from pathlib import Path
from typing import Callable

import fitz  # PyMuPDF


def is_scanned_page(page: fitz.Page, min_chars: int = 40) -> bool:
    """结合有效字符数与图片存在性，判断当前 PDF 页是否为扫描件。"""
    text = page.get_text("text").strip()
    if len(text) >= min_chars:
        return False
    # 文字极少且存在嵌入图片，大概率是扫描页或纯图表页
    return len(page.get_images(full=True)) > 0 or len(text) == 0


def render_page_to_base64(page: fitz.Page, dpi: int = 180) -> str:
    """将扫描页渲染为 PNG Base64，供 OCR 或 VLM 接口调用。"""
    pix = page.get_pixmap(dpi=dpi)
    return base64.b64encode(pix.tobytes("png")).decode("utf-8")


def parse_pdf_hybrid(
    pdf_path: str | Path,
    vlm_parser: Callable[[str, int], str] | None = None,
) -> list[dict[str, object]]:
    """
    混合路由 PDF 解析器（进阶自 examples/10_pdf_doc_and_rerank.py 的 extract_pdf_text_safely）：
    - 原生文本页：按阅读块顺序提取，避免部分多栏乱序；
    - 扫描页：自动渲染图片并交给 VLM/OCR 回调处理。
    """
    results: list[dict[str, object]] = []
    with fitz.open(pdf_path) as doc:
        for page_idx, page in enumerate(doc, start=1):
            if is_scanned_page(page):
                if vlm_parser is not None:
                    img_b64 = render_page_to_base64(page)
                    content = vlm_parser(img_b64, page_idx)
                    mode = "vlm_ocr"
                else:
                    content = f"[Page {page_idx} 需要 OCR/VLM 解析]"
                    mode = "needs_ocr"
            else:
                # sort=True 按从上到下、从左到右对文本块排序
                blocks = page.get_text("blocks", sort=True)
                content = "\n\n".join(b[4].strip() for b in blocks if b[4].strip())
                mode = "native_text"

            results.append({"page": page_idx, "mode": mode, "markdown": content})
    return results
```

### 3.2 `python-docx` 按原始顺序还原标题与表格

很多人用 `python-docx` 时会先遍历 `doc.paragraphs` 再遍历 `doc.tables`，这会导致**所有表格全部掉到文档最末尾**，彻底丢失上下文！正确做法是遍历底层 XML 的 `body` 子节点，按原文顺序交替输出标题、正文和 Markdown 表格：

```python
from __future__ import annotations

from docx import Document
from docx.oxml.table import CT_Tbl
from docx.oxml.text.paragraph import CT_P
from docx.table import Table
from docx.text.paragraph import Paragraph


def table_to_markdown(table: Table) -> str:
    rows = [[cell.text.strip().replace("\n", " ") for cell in row.cells] for row in table.rows]
    if not rows:
        return ""
    header = "| " + " | ".join(rows[0]) + " |"
    sep = "| " + " | ".join(["---"] * len(rows[0])) + " |"
    body = ["| " + " | ".join(r) + " |" for r in rows[1:]]
    return "\n".join([header, sep, *body])


def docx_to_structured_markdown(docx_path: str) -> str:
    """严格保持 Word 原文段落、Heading 1/2/3 标题与表格的相对位置。"""
    doc = Document(docx_path)
    md_blocks: list[str] = []

    for child in doc.element.body.iterchildren():
        if isinstance(child, CT_P):
            p = Paragraph(child, doc)
            text = p.text.strip()
            if not text:
                continue
            style = p.style.name if p.style else ""
            if style.startswith("Heading "):
                level = min(int(style.split()[-1]), 6) if style.split()[-1].isdigit() else 2
                md_blocks.append(f"{'#' * level} {text}")
            else:
                md_blocks.append(text)
        elif isinstance(child, CT_Tbl):
            md_tbl = table_to_markdown(Table(child, doc))
            if md_tbl:
                md_blocks.append(md_tbl)

    return "\n\n".join(md_blocks)
```

### 3.3 Excel / 长表格转自然语言卡片 + 表头继承切块

表格进入向量库有两个经典痛点：第一，几百行的长表被按字数硬切后，后面的 Chunk 丢失了第一行表头，只剩孤立数字；第二，纯 Markdown 表格符号密度高，语义检索时往往不如“自然语言陈述句”好召回。

生产级解法是**双管齐下**：
- **表头继承（Header Propagation）**：按行分块时，给每一个子表格 Chunk 自动补全表头与所属章节标题。
- **自然语言卡片化**：将每一行结构化数据线性化为“字段名：值”的自然语言句子，极大提升向量相似度命中率。

```python
from __future__ import annotations

import pandas as pd


def df_to_header_propagated_chunks(
    df: pd.DataFrame,
    table_title: str,
    rows_per_chunk: int = 20,
) -> list[str]:
    """长表格分块并自动保留表头（Header Propagation）。"""
    df = df.fillna("")
    headers = [str(c).strip() for c in df.columns]
    header_line = "| " + " | ".join(headers) + " |"
    sep_line = "| " + " | ".join(["---"] * len(headers)) + " |"

    chunks: list[str] = []
    for start in range(0, len(df), rows_per_chunk):
        sub_df = df.iloc[start : start + rows_per_chunk]
        body_lines = [
            "| " + " | ".join(str(v).strip().replace("\n", " ") for v in row) + " |"
            for row in sub_df.itertuples(index=False, name=None)
        ]
        chunk_md = f"### {table_title}（第 {start + 1}-{start + len(sub_df)} 行）\n\n"
        chunk_md += "\n".join([header_line, sep_line, *body_lines])
        chunks.append(chunk_md)
    return chunks


def df_to_nl_cards(df: pd.DataFrame, entity_prefix: str = "记录") -> list[str]:
    """将表格行转为自然语言语义卡片，适合高精准向量检索。"""
    cards: list[str] = []
    for idx, row in df.fillna("未提供").iterrows():
        pairs = [f"{col}为{str(val).strip()}" for col, val in row.items()]
        cards.append(f"{entity_prefix}#{idx + 1}：" + "，".join(pairs) + "。")
    return cards
```

## 4. 脏数据清洗交互体验与元数据版本治理

解析出来的文本常混杂多余空行、连字符断词、页眉页脚和乱码符号。先在下方交互运行器中体验常见的文档文本清洗规则：

<PythonRunner preset="ch12-doc-clean" />

清洗完成后，**千万不要只把纯文本丢进向量库**。为支持后续的**增量更新（避免全量重建）**和**回答溯源引用**，每份文档和每个 Chunk 都应注入标准化的元数据信封：

```python
from __future__ import annotations

import hashlib
from datetime import datetime, timezone


def build_doc_metadata(
    source_path: str,
    page: int,
    heading_path: str,
    content: str,
) -> dict[str, object]:
    """生成支持去重、增量更新与精准溯源的文档元数据。"""
    content_hash = hashlib.sha256(content.encode("utf-8")).hexdigest()[:16]
    doc_id = hashlib.md5(f"{source_path}::p{page}".encode("utf-8")).hexdigest()[:12]
    return {
        "doc_id": doc_id,
        "source": source_path,
        "page": page,
        "heading_path": heading_path,  # 例如 "2026年财报 > 三、研发投入"
        "content_hash": content_hash,  # 下次同步若 hash 未变则跳过重嵌
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
```

当定时同步任务再次扫到同一份 PDF 时，只需比对 `doc_id` 对应的 `content_hash`：哈希一致直接跳过，哈希变化则删除旧向量并写入新版本，轻松实现低成本增量刷新。

## 5. 分层课后练习

### 基础题

1. **页眉页脚正则清洗**：假设某 PDF 每页解析后都带有类似 `内部机密 - 第 12 页 / 共 40 页` 的页脚，请写一个函数用正则表达式批量剔除，并将连续 3 个以上换行压缩为 2 个换行。
2. **增量更新判重逻辑**：给定已有索引的字典 `indexed_hashes = {"doc_a": "9f86d081", "doc_b": "4b227777"}` 和本次新解析出的文档列表，请筛选出需要“新增”和“更新”的文档，跳过哈希未变化的文档。

### 进阶题

3. **带表头继承的 Markdown 表格切块器**：给定一段已经解析好的超长 Markdown 表格字符串（含表头、分隔线和 50 行数据），请编写函数 `split_markdown_table(md_table: str, max_rows: int = 15) -> list[str]`，将其切分为多个子表格，确保每个子表格都完整保留表头与分隔线。

::: details 点击查看完整参考答案

```python
import re


# === 练习 1：页眉页脚与空行清洗 ===
def clean_pdf_noise(text: str) -> str:
    # 剔除页脚模式
    text = re.sub(r"内部机密\s*-\s*第\s*\d+\s*页\s*/\s*共\s*\d+\s*页", "", text)
    # 压缩多余空行
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


# === 练习 2：基于 content_hash 的增量更新筛选 ===
def diff_documents(
    indexed_hashes: dict[str, str],
    incoming_docs: list[dict[str, str]],
) -> tuple[list[dict[str, str]], list[dict[str, str]]]:
    to_insert: list[dict[str, str]] = []
    to_update: list[dict[str, str]] = []
    for doc in incoming_docs:
        old_hash = indexed_hashes.get(doc["doc_id"])
        if old_hash is None:
            to_insert.append(doc)
        elif old_hash != doc["content_hash"]:
            to_update.append(doc)
    return to_insert, to_update


# === 练习 3：Markdown 长表格表头继承切块 ===
def split_markdown_table(md_table: str, max_rows: int = 15) -> list[str]:
    lines = [ln.strip() for ln in md_table.strip().splitlines() if ln.strip()]
    if len(lines) <= 2:
        return [md_table.strip()]
    header, sep, data_rows = lines[0], lines[1], lines[2:]
    chunks: list[str] = []
    for i in range(0, len(data_rows), max_rows):
        batch = data_rows[i : i + max_rows]
        chunks.append("\n".join([header, sep, *batch]))
    return chunks
```

:::
