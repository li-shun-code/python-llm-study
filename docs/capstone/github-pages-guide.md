---
title: 附录 B：把本教程免费发布到 GitHub Pages
order: 99
---

# 附录 B：把本教程免费发布到 GitHub Pages

> **本篇目标**
> 仓库里已经预先配好了 `.github/workflows/deploy.yml` 自动化发布流水线。只需 **4 步**，就能把整套带 11 套白色交互动画和纯前端 AI 助手的教程网站，免费部署成一个全世界都能访问的 HTTPS 网址！

## 第 1 步：确认 `base` 路径（最容易踩的白屏大坑！）

打开 `docs/.vuepress/config.ts`，看第 8 行：

```ts
export default defineUserConfig({
  base: "/python-llm-study/",
  // ...
});
```

::: warning 重要避坑
- 如果你在 GitHub 上新建的仓库名就叫 **`python-llm-study`**，保持 `base: "/python-llm-study/"` 不用改；
- 如果你起了别的仓库名（例如 `my-ai-notes`），**必须**把这里改成 `base: "/my-ai-notes/"`（前后斜杠不能漏！），否则上线后所有 CSS 样式、交互动画都会找不到路径变成白屏！
:::

## 第 2 步：在 GitHub 新建公开仓库并推送代码

1. 登录 GitHub，点击右上角 `+` → **New repository**，仓库名填 `python-llm-study`，勾选 **Public**（公开仓库免费支持 GitHub Pages），点击创建。
2. 在你电脑的项目根目录打开终端，执行下面 5 条命令把代码推上去（把 `<你的用户名>` 换成你的真实 GitHub 账号名）：

```bash
cd /Users/ls/code/python-llm-study
git init
git add .
git commit -m "发布 Python 大模型应用开发学习教程网站"
git branch -M main
git remote add origin https://github.com/<你的用户名>/python-llm-study.git
git push -u origin main
```

## 第 3 步：在 GitHub 开启 Pages 自动部署

1. 打开你刚推上去的 GitHub 仓库网页，点击顶部 **Settings（设置）**。
2. 在左侧菜单点击 **Pages**。
3. 在 **Build and deployment → Source** 下拉框里，选择 **`GitHub Actions`**（不要选 Deploy from a branch）。

## 第 4 步：等待 1 分钟，打开你的专属网址！

点击仓库顶部的 **Actions** 标签页，你会看到名为 `Deploy VuePress to GitHub Pages` 的流水线正在自动运行：
- 等它变成绿色对勾 ✅ 后，访问 **`https://<你的用户名>.github.io/python-llm-study/`**；
- 以后每次你修改了教程内容或新增笔记，只需要敲 `git add . && git commit -m "更新笔记" && git push`，1 分钟后线上网站就会自动更新！
