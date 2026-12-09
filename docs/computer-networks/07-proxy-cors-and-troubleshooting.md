---
title: 第 7 章：工程联调与代理（CORS 跨域、Nginx 与容错重试）
order: 7
---

# 第 7 章：工程联调与代理（CORS 跨域、Nginx 与容错重试）

> **本章学习目标**
> 1. 彻底攻克前后端联调头号报错 **CORS 跨域**，明白为什么“浏览器拦截了，但 Python / Postman 却能调通”。
> 2. 一图分清 **正向代理 vs 反向代理（Nginx）**，理解线上部署为什么要在 FastAPI 前面挡一层 Nginx。
> 3. 掌握生产环境调 API 必配的 **超时时间（Timeout）、流式保活与指数退避重试**。
> 4. 学会 5 个最常用的网络排障利器（`curl`、`lsof`、`ping`、`nslookup`、浏览器 DevTools Network）。

## 7.1 为什么一联调就报红字 CORS？3 分钟彻底搞懂跨域

很多新手写完前端（跑在 `http://localhost:5173`）去调自己的后端（跑在 `http://localhost:8000`），浏览器控制台瞬间一片飘红：
> `Access to fetch at 'http://localhost:8000/api/chat' from origin 'http://localhost:5173' has been blocked by CORS policy...`

### 1. 什么是“同源”？什么是“跨域”？

只要 **协议（http/https） + 域名（localhost） + 端口（5173 vs 8000）** 这三样里有**任何一样不同**，就叫**跨域（Cross-Origin）**！

### 2. 到底是谁在拦截你？

**是浏览器出于安全保护拦截了响应，不是服务器拒绝了你！**
- 如果没有同源策略，你刚登录完网银，一不小心点开一个恶意网页，恶意网页的 JS 就能偷偷给网银接口发转账请求。
- 这也解释了为什么**同样一个接口，你在 Python 里用 `httpx` 或在 Postman 里调完全正常，一放到浏览器网页里就报 CORS**——因为 Python 和 Postman 不是浏览器，没有同源限制。

### 3. 怎么优雅解决 CORS？

由**后端服务器**在响应头里明确表态：“我允许 `http://localhost:5173` 这个前端来读我的数据！”

以 FastAPI 为例，只需 6 行代码加上 `CORSMiddleware`：

```python
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],  # 生产环境填正式前端域名，不要随便写 ["*"] 配凭证
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

::: tip 顺带认一下 `OPTIONS` 预检请求
在 DevTools 的 Network 面板里，你可能会发现每次发 `POST`（带 JSON 或 `Authorization` 头）前，浏览器会偷偷先发一个 **`OPTIONS`** 请求——这就是**预检请求（Preflight）**，相当于浏览器先敲门问后端：“老板，你允不允许我发这个带自定义头的 POST 呀？”后端回 `200 OK` 并带上 `Access-Control-Allow-Origin`，浏览器才放行真正的 POST。
:::

## 7.2 正向代理 vs 反向代理（Nginx）

同样都叫“代理（Proxy）”，区别只看**它站在谁那边**：

```mermaid
flowchart LR
    subgraph Forward["正向代理：替【客户端】出门跑腿"]
        U1["你的电脑"] --> P1["正向代理服务器"] --> S1["目标网站"]
    end
    subgraph Reverse["反向代理：替【服务器】当总前台"]
        U2["全球用户"] --> N["Nginx 反向代理\n(443 HTTPS)"]
        N --> B1["FastAPI 实例 1 (:8000)"]
        N --> B2["FastAPI 实例 2 (:8001)"]
    end
```

- **正向代理（站在客户端这边）**：服务器不知道真正访问它的是谁，只看到代理服务器。常见于公司内网上网代理、科学上网工具。
- **反向代理（站在服务器门口，代表工具：Nginx / Caddy）**：用户以为自己在访问 Nginx，实际上 Nginx 在背后默默帮你干了 4 件大事：
  1. **统一配 HTTPS 证书**：外部统一走 `443` 加密端口，内网转发给 `8000` 端口的 FastAPI，后端代码不用操心证书；
  2. **负载均衡**：把高并发流量均匀分给多台后端机器，挂了一台自动摘除；
  3. **动静分离与缓存**：网页 HTML/图片直接由 Nginx 极速返回，只把动态 API 请求转给 Python；
  4. **隐藏内网真实端口与限流防刷**。

::: warning 用 Nginx 代理大模型 SSE 流式接口的经典大坑！
Nginx 默认会**攒满一大块缓冲区（Buffering）才发给浏览器**，这会导致你明明后端开了 `stream=True`，前端却依然卡 15 秒才一次性蹦出全文！
**解法**：在 Nginx 的 SSE 接口 `location` 里必须加上 **`proxy_buffering off;`** 和 **`proxy_cache off;`**！
:::

## 7.3 生产级网络容错 3 件套：超时、保活与指数退避

调用外部 API（尤其是大模型接口）绝对不能写“裸请求”，必须配齐 3 道护栏：

1. **合理设置 Timeout（超时时间）**：
   - 区分 **连接超时（connect timeout，如 5~10 秒）** 和 **读取超时（read timeout，如 60~120 秒）**；
   - 深度推理模型（如 DeepSeek-R1）有时会先思考 20~40 秒才吐第一个字，默认 5 秒超时会直接把正常请求掐断！
2. **优先开启 `stream=True` 流式保活**：只要每隔几百毫秒就有新数据帧过来，网关（Nginx / 云负载均衡）就不会误判成“死连接”而提前报 `504 Gateway Timeout`。
3. **指数退避（Exponential Backoff）+ 随机抖动（Jitter）**：
   - 只对 **`429 / 500 / 502 / 503 / 504` 和网络抖动** 重试，绝不对 `400 / 401 / 403 / 404` 重试；
   - 每次失败后等待时间翻倍（例如 `1s → 2s → 4s`），再叠加一点随机毫秒数，避免成千上万个客户端在同一秒齐刷刷撞击刚恢复的服务器（惊群效应）。

## 7.4 开发者必备的 5 个网络排障工具箱

线上或本地一连不上，按下面顺序 1 分钟定位问题：

| 排障场景 | 推荐命令 / 工具 | 看什么关键信息 |
| --- | --- | --- |
| **1. 启动报 `Address already in use`（端口被占）** | `lsof -i :8000`（macOS/Linux） | 查出占着 `8000` 端口的进程 `PID`，再用 `kill -9 <PID>` 释放 |
| **2. 排查域名是不是解析错了** | `nslookup api.deepseek.com` 或 `dig` | 看看域名有没有正确解析到 IP，是否被本地 `hosts` 污染 |
| **3. 模拟发请求 + 看完整握手和响应头** | `curl -v https://api.deepseek.com` | `-v` 会完整打印 DNS IP、TLS 证书、请求头、状态码与响应头 |
| **4. 测试目标机器网络通不通** | `ping <域名或IP>` | 看有没有丢包、延迟（ms）是否异常飙高（注意部分云服务器禁 ping） |
| **5. 前端网页接口报错 / 看不到流式** | 浏览器按 `F12` → **Network（网络）面板** | 点开变红的请求，依次看 **Status（状态码）、Headers（有无 CORS 头）、Response / EventStream（真实返回内容）** |

## 本章互动通关自测

<StageQuiz stage="net-7" />
