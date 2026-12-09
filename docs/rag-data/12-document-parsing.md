---
title: 12. 真实文档解析：PDF、Word、Excel 与表格处理
order: 12
---

# 12. 真实文档解析：PDF、Word、Excel 与表格处理

> **本章学习目标**
> 1. 彻底看清为什么“把真实 PDF 直接读成纯文字”常常把 RAG 搞崩（双栏错位、表格稀碎、扫描件空白、页眉页脚污染）。
> 2. 掌握不同文件格式的 **黄金工具选型表**（`PyMuPDF`、`pdfplumber`、`python-docx`、`pandas`、`Docling` / `MinerU`）。
> 3. 学会一套可直接复用的 **“统一洗成干净 Markdown”** 清洗流水线，并在网页里亲手运行文本清洗与表格转自然语言脚本。

## 1. 为什么真实文档是 RAG 的第一道拦路虎？

业内有一句大实话：**“Garbage In, Garbage Out（垃圾进，垃圾出）。”** 很多同学 RAG 搜不准，第一反应是换更贵的向量模型、调提示词，结果把切好的切片打印出来一看——源文档早就解析得面目全非了！

真实业务文档里最常见的 **4 大坑**：

1. **双栏排版的 PDF 合同/产品手册**：普通文本提取器习惯从左到右横着读，会把左栏第 1 行和右栏第 1 行硬拼成一句毫无逻辑的乱码。
2. **跨页合并单元格的 Excel/PDF 价格表**：转成纯文本后所有数字挤在一起，模型根本分不清“1299 元”到底对应“耳机标准版”还是“耳机 Pro”。
3. **盖着红章的扫描件 PDF**：打开看着全是字，其实每一页都是一张 `.jpg` 照片！用普通 PDF 库读取，返回的全是空字符串 `""`。
4. **每页重复的页眉页脚与水印**：比如 100 页手册里每页都带着 `"内部机密 · 严禁外传 · 第 38 页 共 100 页"`，直接入库会严重稀释关键词和向量语义。

**核心铁律：所有杂乱文档入库前，先统一“翻译”成结构清晰的 Markdown（标题用 `#`、列表用 `-`、表格用 `| 列1 | 列2 |` 或自然语言行），RAG 准确率能直接翻倍！**

## 2. 按文件类型选对解析工具（一张表搞定）

| 文件类型 | 推荐 Python 工具 | 安装命令 | 适用场景与优缺点 |
| --- | --- | --- | --- |
| **普通文字版 PDF** | `PyMuPDF`（`fitz`） | `pip install pymupdf` | 速度极快（几毫秒一页），适合纯文字合同、通知；复杂跨页表格略弱 |
| **规则表格 PDF** | `pdfplumber` | `pip install pdfplumber` | 专门擅长按框线提取 PDF 里的规整表格，直接转成 Python 二维列表 |
| **复杂双栏 / 公式 / 扫描件 PDF** | `Docling` / `MinerU` / 多模态模型 | `pip install docling` | 2026 年主流版面感知引擎，能识别双栏顺序、公式、图表和 OCR，直接吐出高质量 Markdown |
| **Word（`.docx`）** | `python-docx` | `pip install python-docx` | 完整保留标题层级（Heading 1/2/3）与表格，解析最干净 |
| **Excel / CSV** | `pandas` + `openpyxl` | `pip install pandas openpyxl` | 把每一行商品或规则拼成完整自然语言句子，效果远好于裸扔 CSV |

## 3. 实战模板 ①：安全读取 PDF 并自动检测扫描页

下面这段生产级代码用 `PyMuPDF` 按页提取文字，自动剔除常见页码页脚，并且遇到扫描图片页时自动标记预警，绝不静默丢内容：

```python
import re
import fitz  # pip install pymupdf

def clean_page_text(raw: str) -> str:
    # 1. 去掉常见“第 X 页 / 共 Y 页”和“内部机密”页眉页脚
    text = re.sub(r"第\s*\d+\s*页\s*(?:[/／共]\s*\d+\s*页)?", "", raw)
    text = re.sub(r"XX公司内部机密[^\n]*", "", text)
    # 2. 合并连续 3 个以上的空行为 2 个换行
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()

def pdf_to_markdown(pdf_path: str) -> str:
    pages = []
    with fitz.open(pdf_path) as doc:
        for page_num, page in enumerate(doc, start=1):
            text = clean_page_text(page.get_text("text"))
            if len(text) < 15:
                # 整页几乎没字，大概率是扫描件或纯图页，交给 OCR 或多模态模型处理
                text = f"[第 {page_num} 页疑似扫描图片，请改用 Docling / MinerU 或多模态视觉模型识别]"
            pages.append(f"## 第 {page_num} 页\n\n{text}")
    return "\n\n".join(pages)
```

## 4. 实战模板 ②：把 Excel / 表格变成 RAG 最爱读的“自然语言卡片”

很多人做电商/财务 RAG 时，直接把 CSV 按逗号拼在一起入库，结果模型查价格经常串行：

- ❌ **差的入库写法**：`耳机Pro,1299,7天,拆封不退,1年`（没有字段含义，切块断开后谁知道 `1299` 是价格还是重量？）
- ✅ **好的入库写法（自然语言卡片）**：
  `【商品：耳机 Pro】官方售价 1299 元；退货规则：支持 7 天无理由退货（拆封激活后非质量问题不退）；质保周期：1 年官方保修。`

用 `pandas` 只需要 8 行代码就能把整张 Excel 自动转成这种高命中率卡片：

```python
import pandas as pd

df = pd.read_excel("products.xlsx").fillna("暂无说明")
docs = []
for _, row in df.iterrows():
    card = (
        f"【商品：{row['商品名称']}】售价 {row['价格']} 元；"
        f"退换货政策：{row['退换规则']}；质保：{row['质保期']}。"
    )
    docs.append(card)
```

## 5. 在线动手试跑：一键清洗脏 PDF 文本 + 表格转 RAG 卡片

不用装任何第三方库，直接在下面的浏览器 Python 3.12 环境里跑一遍“去页眉页脚 + 合并多余空行 + 表格行转 RAG 自然语言卡片”的完整清洗管线：

<PythonRunner preset="ch12-doc-clean" />

## 6. 进阶避坑：长表格切块时别把“表头”切丢了！

如果一份 Markdown 表格有 80 行，切块器在第 30 行拦腰一刀切开，后半段切片就变成了光秃秃的数字，**没有了第一行的表头**！
- **解法 1**：行数不多的表格尽量作为整体不切开，或用上面第 4 节的“逐行转自然语言卡片”彻底消灭表头依赖。
- **解法 2**：如果必须保留 Markdown 表格切块，在切分后的每一段开头，都用 Python 自动把原始表格的 **第 1~2 行表头** 重新补拼上去。

## 7. 课后动手练习

1. 修改上面在线运行器里的 `raw_pdf_text`，往里面加一行 `"保密等级：绝密"`，再加一行正则把这句水印也洗干净。
2. 查看仓库里的 `examples/10_pdf_doc_and_rerank.py` 中的 `extract_pdf_text_safely` 函数，找一份自己电脑上的普通 PDF 试着提取出前两页文字。

::: details 💡 点击查看参考答案与思路
- 清洗水印正则：`text = re.sub(r"保密等级：[^\n]*", "", text)`；
- 如果不去掉每页重复的页眉页脚，切块后每个切片都会混入无用高频词，既白白浪费 Embedding 和大模型 Token 费用，又会干扰 BM25 关键词打分与语义相似度。
:::
