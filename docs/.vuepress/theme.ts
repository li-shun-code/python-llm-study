import { hopeTheme } from "vuepress-theme-hope";
import navbar from "./navbar.js";
import sidebar from "./sidebar.js";

export default hopeTheme({
  hostname: "https://example.github.io",
  author: {
    name: "Python LLM Study",
  },

  // 严格简洁纯白模式 + 极简排版（显式关闭 focus 专注虚化模式）
  darkmode: "disable",
  pure: true,
  focus: false,

  repo: "your-username/python-llm-study",
  docsDir: "docs",

  navbar,
  navbarAutoHide: "none",
  sidebar,

  displayFooter: true,
  footer: "零基础学 Python 大模型应用开发 · 简洁纯白版",
  copyright: "MIT Licensed",

  pageInfo: ["ReadingTime", "Word"],

  // 禁用滚动时自动改写 URL hash 锚点，彻底解决 VuePress rc.32+ 与主题 scrollBehavior 冲突导致的“滚动自动弹回标题”Bug
  plugins: {
    activeHeaderLinks: false,
  },

  markdown: {
    align: true,
    attrs: true,
    codeTabs: true,
    component: true,
    figure: true,
    gfm: true,
    hint: true,
    highlighter: {
      type: "shiki",
      themes: {
        light: "github-light",
        dark: "one-dark-pro",
      },
      langs: [
        "python",
        "bash",
        "shell",
        "json",
        "ts",
        "typescript",
        "javascript",
        "sql",
        "yaml",
        "markdown",
        "dockerfile",
        "dotenv",
        "html",
        "css",
        "text",
      ],
      langAlias: {
        env: "dotenv",
        sh: "bash",
      },
    },
    imgLazyload: true,
    mermaid: true,
    tabs: true,
    tasklist: true,
  },
});
