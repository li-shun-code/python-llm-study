# 零基础学 Python 大模型应用开发（教程网站 + 实战代码）

一套面向 **零编程基础新手** 的 Python 大模型（LLM）应用开发实战教程网站，基于 **VuePress 2 + GitHub Pages** 构建。

## 项目亮点

- **零门槛大白话讲解**：不预设任何编程语言经验，从安装 Python 与 VS Code 开始，用生活化例子一步步带你写代码。
- **清爽的分区目录**：顶部按「Python 零基础 / 大模型与 RAG / 工具与智能体 / 终章智能客服」分为 4 大专区，左侧侧边栏只显示当前专区章节。
- **8 套交互式 HTML 动画图解**：点开即可拖动滑块或单步播放，直观理解异步并发、Token 采样、RAG 检索、切分与混合搜索、Function Calling、Memory 记忆、Agent 循环与智能客服全链路。
- **完整智能客服系统收尾**：`capstone-smart-cs/` 提供前后端完整闭环的智能客服系统（含知识库问答、订单查询、多轮记忆、情绪检测自动建工单），内置**零 Key 本地演示模式**，不花一分钱也能先跑起来体验。

## 本地启动文档站

```bash
npm install
npm run docs:dev
```

构建静态站点：

```bash
npm run docs:build
```

## 部署到 GitHub Pages

1. 在 GitHub 创建名为 `python-llm-study` 的仓库（若使用其他仓库名，请同步修改 `docs/.vuepress/config.ts` 中的 `base` 字段）。
2. 将代码推送到 `main` 分支。
3. 在 GitHub 仓库页面进入 **Settings → Pages → Build and deployment → Source**，选择 **GitHub Actions**。
4. 等待自动构建完成后，即可通过 `https://<你的用户名>.github.io/python-llm-study/` 访问。
