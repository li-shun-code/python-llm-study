---
title: 第 12 章：工程实战与排障——CORS、Nginx 代理、排障命令与抓包
order: 12
---

# 第 12 章：工程实战与排障——CORS、Nginx 代理、排障命令与抓包

> **本章学习目标**
> 1. 彻底攻克前后端联调头号拦路虎：**CORS 跨域报错**与 **`OPTIONS` 预检请求**。
> 2. 分清 **正向代理 vs 反向代理（Nginx）**，记住代理大模型 SSE 接口的必踩大坑。
> 3. 掌握生产环境调 API 必配的 **超时时间（Timeout）** 与 **指数退避重试**。
> 4. 学会 5 个最常用的网络排障命令（`lsof`、`nslookup`、`curl -v`、`ping`、`tcpdump`/Wireshark）与 **10 行 Python Socket** 透视底层。

---

## 12.1 为什么一联调就报红字 CORS？

前端跑在 `http://localhost:5173`，后端跑在 `http://localhost:8000`，一发请求控制台就飘红：`blocked by CORS policy`。

1. **什么是跨域？** 只要 **协议（http/https）+ 域名 + 端口** 三者里**有任意一个不同**，就算跨域（`5173` ≠ `8000`）。
2. **是谁拦的？** **是浏览器出于安全保护拦了响应，不是后端挂了！** 所以同样一个接口，你用 Python `httpx` 或 Postman 调完全正常，放进浏览器就报错。
3. **怎么解？** 让后端在响应头里明确表态放行！以 FastAPI 为例：

```python
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],  # 生产环境写正式前端域名
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

> **顺带认识 `OPTIONS` 预检请求**：发带 JSON 或 `Authorization` 头的 `POST` 前，浏览器会先发一个 `OPTIONS` 敲门问后端“允不允许跨域发这个请求？”，后端回 `200` 并带上 `Access-Control-Allow-Origin` 才放行正式请求。

---

## 12.2 正向代理 vs 反向代理（Nginx）

同样叫代理，只看**它站在谁那边**：

```mermaid
flowchart LR
    subgraph Forward["正向代理：替【客户端】出门跑腿"]
        U1["你的电脑"] --> P1["正向代理"] --> S1["外部网站"]
    end
    subgraph Reverse["反向代理：替【服务器】当总前台"]
        U2["全球用户"] --> N["Nginx 反向代理 (:443 HTTPS)"]
        N --> B1["FastAPI 实例 1 (:8000)"]
        N --> B2["FastAPI 实例 2 (:8001)"]
    end
```

- **正向代理**（站在客户端这边）：替你去访问外部资源，目标服务器不知道你是谁。
- **反向代理（Nginx / Caddy）**（站在服务器门口）：统一配 **HTTPS 证书**、把 `443` 流量转发给内网 `8000`、做**负载均衡**、做**静态资源缓存与限流**。

::: warning 代理大模型 SSE 接口的经典大坑！
Nginx 默认会**攒满缓冲区（Buffering）才发给浏览器**，导致明明开了 `stream=True`，前端却卡十几秒才一次性蹦出全文！
**解法**：在 Nginx 的 SSE 路由下务必加上 **`proxy_buffering off;`** 和 **`proxy_cache off;`**！
:::

---

## 12.3 生产级容错 3 件套：超时、保活与指数退避

1. **合理设置 Timeout**：把连接超时（如 `5~10s`）和读取超时分开，调用深度思考模型（如 DeepSeek-R1）务必把读取超时设到 **`60~120 秒`**。
2. **优先开 `stream=True`**：源源不断有小帧过来，网关就不会误判“死连接”报 `504`。
3. **指数退避 + 随机抖动**：只对 `429 / 500 / 502 / 503 / 504` 重试（等 `1s → 2s → 4s`），绝不对 `400 / 401 / 403 / 404` 重试。

---

## 12.4 开发者排障 5 大神器与 `tcpdump` 抓包

| 场景 | 命令 / 工具 | 怎么看 |
| --- | --- | --- |
| **1. 启动报端口被占** | `lsof -i :8000` | 查出占用进程的 `PID`，决定是否 `kill -9 <PID>` |
| **2. 排查域名解析** | `nslookup api.deepseek.com` | 确认域名解析出的 IP 是否正确 |
| **3. 模拟请求看完整握手** | `curl -v https://api.deepseek.com` | 打印 DNS、TLS 证书、状态码和完整响应头 |
| **4. 测连通性与延迟** | `ping <域名或IP>` | 看往返延迟（ms）和丢包率 |
| **5. 浏览器联调报错** | `F12` → **Network 面板** | 看 Status 状态码、Headers 有无 CORS、EventStream 流式帧 |

### 终极取证：`tcpdump` 抓包 + Wireshark 过滤

```bash
# 抓 8000 端口所有包（-nn 不反查域名更快）
sudo tcpdump -i any port 8000 -nn

# 把抓到的包保存成 .pcap 文件，拖回电脑用 Wireshark 图形化分析
sudo tcpdump -i any port 8000 -w capture.pcap
```

Wireshark 常用过滤表达式：`http`、`dns`、`ip.addr == 192.168.1.10`、`tcp.port == 8000`、**`tcp.analysis.retransmission`（一键揪出丢包重传！）**。

---

## 12.5 10 行 Python Socket 透视底层

去掉所有框架外壳，互联网通信本质就这 10 行代码：

```python
import socket

sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)  # 1. 创建 IPv4 + TCP 插口
sock.settimeout(5)
sock.connect(("example.com", 80))                          # 2. TCP 三次握手连上 80 端口
sock.sendall(b"GET / HTTP/1.1\r\nHost: example.com\r\nConnection: close\r\n\r\n")  # 3. 发原始 HTTP 字节
print(sock.recv(500).decode("utf-8", errors="ignore"))     # 4. 收字节并关闭
sock.close()
```

## 本章互动通关自测

<StageQuiz stage="net-12" />
