---
title: 附录 A：新手常见报错急救与国内镜像源
order: 99
---

# 附录 A：新手常见报错急救与国内镜像源

> **本篇作用**
> 零基础学 Python 和大模型，80% 的时间不是卡在原理，而是卡在环境装包和红色报错。遇到报错别慌，直接按下面表格 **Ctrl+F 搜报错关键词**，10 秒定位解决！

## 1. 国内 `pip` 装包极速镜像源（告别下载超时）

国内直接运行 `pip install` 有时只有几十 KB/s 甚至直接超时失败。只要在命令后面加上清华镜像源，下载速度立刻起飞：

```bash
# 单次加速安装
pip install openai fastapi uvicorn streamlit -i https://pypi.tuna.tsinghua.edu.cn/simple

# 一劳永逸设为默认源（推荐执行一次）
pip config set global.index-url https://pypi.tuna.tsinghua.edu.cn/simple
```

## 2. 新手最高频 8 大报错急救表

| 报错关键词 | 大白话原因 | 一键修复方法 |
| --- | --- | --- |
| `ModuleNotFoundError: No module named 'xxx'` | 没装这个包，或者电脑里有多个 Python（比如装到了 Python 3.12，却用系统 Python 3.9 运行） | 先用 `python3 -m pip install xxx` 确保装到同一个 Python；推荐始终激活 `venv` 虚拟环境后再运行 |
| `401 Unauthorized` / `Invalid API Key` | API Key 填错、前后多复制了空格，或者 Key 和 `base_url` 不是同一家平台 | 检查 `.env` 文件，确认 DeepSeek Key 配 `https://api.deepseek.com`，通义千问 Key 配阿里云百炼地址 |
| `429 Too Many Requests` / `Insufficient Balance` | 账户没余额了，或者 1 秒内发了太多次请求触发限流 | 去模型平台查余额；循环批量跑数据时加上 `time.sleep(1)` 放慢频率 |
| `JSONDecodeError: Expecting value` | AI 没返回纯 JSON，而是在外面套了 ` ```json ... ``` ` 代码块 | 调接口时加上 `response_format={"type": "json_object"}`，并在 `json.loads()` 前用正则去掉反引号 |
| `UnicodeDecodeError: 'gbk' codec can't decode` | Windows 电脑默认用 GBK 读中文文件，遇到 UTF-8 文档乱码 | 所有 `open()` 统一写上 `encoding="utf-8"`（例：`open("a.txt", encoding="utf-8")`） |
| `Address already in use`（端口被占用） | 上一次启动的 FastAPI 或 VuePress 还没关，8000 端口被占着 | 换个端口运行（如 `--port 8001`），或在终端按 `Ctrl + C` 关掉旧窗口 |
| `TypeError: unsupported operand type(s) for \|` | 你在 Python 3.9 环境运行了 Python 3.10+ 的 `bool \| None` 写法 | 升级到 Python 3.11+，或改用兼容写法 `from typing import Optional`（`Optional[bool]`） |
| 浏览器直连 Ollama 报 `Failed to fetch` / CORS | Ollama 默认不允许网页跨域名直接访问本地 11434 端口 | 启动 Ollama 前设置环境变量 `OLLAMA_ORIGINS=*` 再重启 Ollama |

## 3. 试试直接问右下角的 AI 助手

如果遇到表格之外的报错，直接点右下角 **「🤖 AI 学习助手」** 把报错的最后两行粘贴进去，它会立刻调用内置排错工具给你针对性方案！
