---
title: 05. Pandas 表格处理与 Git 协作基础
order: 5
---

# 05. Pandas 表格处理与 Git 协作基础

> **本章学习目标**
> 1. 学会用 **Pandas** 3 行代码读写公司的 **Excel / CSV 表格**——做知识库清洗、准备 AI 评测考题全靠它。
> 2. 学会用 **Git 和 GitHub** 给代码存“游戏存档”，并把你做的教程或项目免费放到网上。

## 1. 为什么做 AI 应用还要学 Pandas？

在真实工作里，公司的商品清单、历史客服问答记录、订单数据、以及后面用来给 AI 打分的“标准考题”，十有八九都躺在 **Excel（`.xlsx`）或 CSV（`.csv`）表格** 里。

如果靠肉眼一条条复制粘贴，几千条数据能点到手抽筋。**Pandas** 就像 Python 里的“全自动超级 Excel”，几行代码就能批量筛选、去重、清洗表格！

安装命令：`pip install pandas openpyxl`

```python
import pandas as pd

# 1. 模拟一份公司客服历史问答表（实际中直接 pd.read_excel("qa.xlsx") 读取）
raw_data = [
    {"问题": "运费谁出？", "答案": "质量问题卖家承担，非质量问题由买家承担。", "分类": "售后"},
    {"问题": "运费谁出？", "答案": "质量问题卖家承担，非质量问题由买家承担。", "分类": "售后"},  # 重复行
    {"问题": "怎么开发票？", "答案": "", "分类": "财务"},  # 空答案（脏数据）
    {"问题": "耳机保修多久？", "答案": "自营数码产品质保 1 年。", "分类": "售后"},
]

df = pd.DataFrame(raw_data)

# 2. 一键去重 + 过滤掉答案为空的脏数据（做知识库前最关键的一步！）
clean_df = df.drop_duplicates(subset=["问题"])
clean_df = clean_df[clean_df["答案"].str.strip() != ""]

print("清洗后的干净知识库表格：")
print(clean_df)

# 3. 导出成 CSV 或 JSON，直接就能喂给后面的 RAG 知识库！
clean_df.to_csv("clean_faq.csv", index=False, encoding="utf-8-sig")
```

::: tip 垃圾进，垃圾出（Garbage In, Garbage Out）
市面上的实战项目里，**70% 的 RAG 回答不准，不是模型笨，而是塞进去的原始表格里有大量空行、重复和乱码**。学会用 Pandas 清洗一遍，效果立竿见影！
:::

## 2. Git 与 GitHub：给你的代码装上“无限次存档点”

写代码最怕两件事：**改坏了退不回去**，或者 **换台电脑代码找不到了**。

- **Git**：装在你自己电脑上的“时光机”，每次写完一个小功能就存个档（`commit`），改崩了一键读档回退。
- **GitHub**：网上的“云端代码保险箱”，还可以直接把本教程这样的 VuePress 网站免费托管成公开网址（GitHub Pages）。

零基础记住这 **5 条最高频命令**，就够覆盖日常 95% 的使用场景：

```bash
# 1. 把当前文件夹变成 Git 仓库（只需做一次）
git init

# 2. 查看哪些文件被改过了
git status

# 3. 把改动放进“待存档筐”
git add .

# 4. 正式存档，并写一句人话备注
git commit -m "完成第一版智能客服知识库"

# 5. 把本地存档同步上传到 GitHub 云端
git push origin main
```

## 3. 课后动手练习

1. 运行上面的 Pandas 脚本，打开生成的 `clean_faq.csv` 看看是不是自动去掉了重复行和空答案。
2. 在你的电脑上找一个练习文件夹，试着敲一遍 `git init` → `git status` → `git add .` → `git commit -m "我的第一次存档"`，体验一下给代码存档的感觉。
::: details 💡 点击查看参考答案与思路
1. `clean_faq.csv` 中只保留了 2 条有效数据（重复的「运费谁出？」已合并，空答案的「怎么开发票？」已过滤）。
2. `git status` 显示 `nothing to commit, working tree clean` 即代表本地存档成功；以后每次改完功能只需重复 `git add .` 和 `git commit -m "说明"`。
:::

<StageQuiz stage="1" />

::: tip 第一阶段通关！
恭喜你！到这里，你已经具备了从零开发 Python 大模型应用所需的全部编程基石。
下一阶段，我们正式进入 **大模型核心能力**：动手调通云端大模型、玩转推理模型与看图识字、体验本地免费模型，并 30 行代码做出自己的 AI 聊天网页！

👉 **[进入第二阶段：06. 大模型原理、Token 与采样参数 →](/llm-core/06-llm-principles-and-tokens.md)**
:::
