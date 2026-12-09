---
title: 课程导读：用大白话学透《计算机网络》（完整 8 章实战版）
order: 0
---

# 课程导读：用大白话学透《计算机网络》（完整 8 章实战版）

> **为什么把计算机网络做成一门完整的独立课？**
> 传统计算机网络教材动辄七八百页，一上来就是香农定理、二进制公式和枯燥背诵；而写代码、做运维、调大模型 API、搞前后端联调、准备技术面试时，真正天天打交道的问题却非常具体：
> - 云服务器安全组的 `192.168.1.0/24`、`/32`、`0.0.0.0/0` 到底怎么算？
> - 线上突然出现大量 `TIME_WAIT` 或 `CLOSE_WAIT` 连接泄漏，到底是网络问题还是代码 Bug？
> - HTTP/1.1 → HTTP/2 → HTTP/3（QUIC）到底快在哪？为什么 HTTP/3 改用 UDP 了？
> - 前端报 CORS 跨域、Nginx 代理大模型 SSE 流式不逐字输出、日志看不出问题怎么用 `tcpdump` 抓包？
>
> **这套 8 章完整课程的目标很简单**：砍掉纯硬件通信推导，把后端工程师、全栈与 AI 开发者**真正用得到、面试高频考的计算机网络核心体系 100% 讲透**——全程大白话 + Mermaid 图解 + 在线 Python 实验 + 每章互动自测！

## 1. 先收好这张“网络黑话全景翻译表”

| 常见术语 | 英文原词 | 大白话到底是什么意思 | 所在章节 |
| --- | --- | --- | --- |
| **IP / 端口** | IP Address / Port | 设备的**门牌号** / 同一台电脑不同软件的**房间号** | 第 1 章 |
| **DNS / NAT** | Domain Name System / NAT | 互联网**电话簿** / 路由器让全家共享一个公网 IP 的**总门卫** | 第 1 章 |
| **CIDR / ARP / ICMP** | CIDR / ARP / ICMP | 网段划简写法（`/24`）/ 已知 IP 查 MAC 地址 / `ping` 的体检协议 | 第 2 章 |
| **TCP / UDP / TLS** | TCP / UDP / TLS | 顺丰挂号信 / 广场大喇叭 / 给网络通话上的**防窃听加密锁** | 第 3 章 |
| **TIME_WAIT / CLOSE_WAIT** | TCP States | 主动断开后的 2MSL 冷却态 / **代码漏关连接导致的卡死态** | 第 4 章 |
| **HTTP / SSE / WebSocket** | HTTP / SSE / WebSocket | 标准业务信件 / 服务器**单向逐字推流** / **双向全双工**长连接 | 第 5 章 |
| **HTTP/3 (QUIC) / CDN** | QUIC / CDN | 基于 UDP 消灭队头阻塞的新一代 HTTP / 全国就近缓存**前置仓** | 第 6 章 |
| **CORS / 反向代理** | CORS / Reverse Proxy | 浏览器的**安全门禁** / 站在服务器门口的总前台（Nginx） | 第 7 章 |
| **MITM / SYN Flood / Socket** | Security & Socket | 中间人窃听 / 握手队列耗尽攻击 / 操作系统最底层的**网络插口** | 第 8 章 |

## 2. 完整 8 章学习路线图（4 大模块层层通关）

```mermaid
flowchart LR
    M1["一 · 底层寻址与局域网\n第 1~2 章\n分层/IP/端口/CIDR/ARP/ICMP"]
    M2["二 · 传输层与加密\n第 3~4 章\nTCP/UDP/HTTPS/状态机/粘包"]
    M3["三 · 应用层与现代 Web\n第 5~6 章\nHTTP/SSE/HTTP3/缓存/JWT/CDN"]
    M4["四 · 实战安全与抓包\n第 7~8 章\nCORS/Nginx/攻防/tcpdump/Socket"]
    M1 --> M2 --> M3 --> M4
```

### 第一部分：底层基础与局域网寻址
- **[第 1 章：网络分层、IP 与端口](/computer-networks/01-network-layers-and-addressing.md)**：上网 0.5 秒 4 大步、TCP/IP 四层模型、公网/内网 IP 与 NAT、本地 3 种监听模式、DNS 解析。
- **[第 2 章：子网掩码（CIDR）、ARP、ICMP 与局域网](/computer-networks/02-subnet-arp-icmp-and-lan.md)**：手算 `/24` 与安全组 CIDR（配在线 Python 计算器）、DHCP、MAC/ARP、交换机 vs 路由器、`ping`/`traceroute`、以及“输入 URL 回车后各层全景图”。

### 第二部分：传输层核心与线上排障
- **[第 3 章：传输层核心与 HTTPS（TCP、UDP 与 TLS 加密）](/computer-networks/03-tcp-udp-and-tls.md)**：TCP vs UDP、三次握手与四次挥手、可靠传输机制、HTTPS 混合加密与 CA 证书。
- **[第 4 章：TCP 进阶与线上排障](/computer-networks/04-tcp-deep-dive-and-tuning.md)**：`TIME_WAIT` 与 `CLOSE_WAIT` 故障排查、面向字节流与粘包/拆包、流量控制 vs 拥塞控制、HTTP Keep-Alive vs TCP Keepalive。

### 第三部分：应用层协议与现代 Web 演进
- **[第 5 章：应用层核心（HTTP 报文、状态码与 SSE 流式）](/computer-networks/05-http-api-and-streaming.md)**：HTTP 报文 4 件套、高频状态码急救表、短轮询 vs SSE vs WebSocket（内置两套在线 Python 实验）。
- **[第 6 章：HTTP 演进、缓存、鉴权与 CDN](/computer-networks/06-http-evolution-cache-and-auth.md)**：HTTP/1.1 → HTTP/2 → HTTP/3（QUIC）、强缓存与协商缓存（`304`）、Cookie / Session / JWT、CDN 加速原理。

### 第四部分：工程联调、网络安全与抓包实战
- **[第 7 章：工程联调与代理（CORS 跨域、Nginx 与容错重试）](/computer-networks/07-proxy-cors-and-troubleshooting.md)**：CORS 同源与预检请求、正向代理 vs Nginx 反向代理（含 SSE 防缓冲坑）、超时保活与指数退避、5 大基础排障工具。
- **[第 8 章：网络安全攻防与抓包实战](/computer-networks/08-network-security-and-packet-capture.md)**：5 大高频攻击防御（MITM / DDoS / DNS 劫持 / XSS / CSRF）、防火墙安全组与 VPN、`tcpdump` 5 条保命命令、Wireshark 过滤语法与 10 行 Python Socket 透视。

准备好了吗？点击左侧菜单或直接进入 **[第 1 章：网络分层、IP 与端口](/computer-networks/01-network-layers-and-addressing.md)**，开启完整通关之旅！
