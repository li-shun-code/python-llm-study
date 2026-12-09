import { defineUserConfig } from "vuepress";
import { viteBundler } from "@vuepress/bundler-vite";
import theme from "./theme.js";

export default defineUserConfig({
  // GitHub Pages 仓库路径：如果部署到 https://<username>.github.io/python-llm-study/，保持此值；
  // 如果绑定自定义根域名，请改为 "/"
  base: "/python-llm-study/",

  lang: "zh-CN",
  title: "零基础学 Python 大模型应用开发",
  description:
    "专为零基础新手打造的 Python 大模型应用开发实战教程：大白话原理解析、12 关 Agent 场景实验室、浏览器在线运行 Python 与完整智能客服系统",

  head: [
    [
      "meta",
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1.0, viewport-fit=cover",
      },
    ],
    ["meta", { name: "theme-color", content: "#ffffff" }],
    ["meta", { name: "apple-mobile-web-app-capable", content: "yes" }],
    ["meta", { name: "apple-mobile-web-app-status-bar-style", content: "default" }],
    ["meta", { name: "apple-mobile-web-app-title", content: "Python AI 实战" }],
    ["link", { rel: "manifest", href: "/python-llm-study/manifest.json" }],
    ["link", { rel: "apple-touch-icon", href: "/python-llm-study/apple-touch-icon.svg" }],
    [
      "script",
      {
        defer: true,
        src: "https://cdn.jsdelivr.net/pyodide/v0.27.4/full/pyodide.js",
      },
    ],
  ],

  bundler: viteBundler(),
  theme,
});
