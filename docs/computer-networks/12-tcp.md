---
title: "12 · TCP 可靠传输协议"
---

::: info 开源教程出处
本文翻译自 GitHub 开源项目 **[0xtbarkan/computer-networking](https://github.com/0xtbarkan/computer-networking/blob/main/docs/tcp.md)**（协议：`MIT`），保留原仓库图文与结构。
:::

# TCP（传输控制协议）

## TCP 的历史
**TCP（Transmission Control Protocol，传输控制协议）**是互联网协议族的核心协议之一，由 Vint Cerf 与 Bob Kahn 于 20 世纪 70 年代在 ARPANET 项目中提出，最初名为“传输控制程序（Transmission Control Program）”，旨在为联网主机上的应用程序提供可靠、按序且带差错校验的数据交付。

首份 TCP 规范于 1974 年 12 月发布在 RFC 675 中。随后 TCP 与网际协议（IP）解耦拆分，形成了如今支撑现代互联网的 TCP/IP 协议栈。

## 什么是 TCP？
TCP 是一种**面向连接、可靠的传输层协议**。它确保从一台计算机发往另一台计算机的数据完整无损、顺序正确且不重复，广泛应用于对可靠性要求极高的场景，如网页浏览、电子邮件、文件传输与远程运维。

## TCP 的工作流程详解

### 1. 建立连接（三次握手 / Three-Way Handshake）
- **第 1 步**：客户端向服务器发送 `SYN`（同步）报文，发起连接请求。
- **第 2 步**：服务器回复 `SYN-ACK`（同步-确认）报文，表示同意建连并同步自身序号。
- **第 3 步**：客户端回复 `ACK`（确认）报文，握手完成，连接正式建立。

### 2. 可靠数据传输
- 数据被拆分为若干报文段（Segments）发送；
- 接收方对收到的报文段回复确认（ACK）；
- 若报文段丢失或损坏，TCP 自动触发**超时重传**或**快速重传**；
- 借助**序列号（Sequence Number）**保障数据按正确顺序重组；
- 通过**流量控制（滑动窗口）**防止发送过快压垮接收方；
- 通过**拥塞控制**算法（慢启动、拥塞避免等）动态适配网络带宽状况。

### 3. 断开连接（四次挥手）
- 通信任意一方发送 `FIN`（结束）报文请求关闭发送方向；
- 对方先回复 `ACK` 确认，待自身数据发送完毕后再发送自己的 `FIN`；
- 发起方回复最终的 `ACK`，连接彻底关闭。

## 现实场景示例：浏览网页
1. 浏览器（客户端）通过三次握手与 Web 服务器建立 TCP 连接；
2. 在已建立的连接上发送 HTTP 请求；
3. 服务器通过 TCP 可靠地返回 HTML、CSS、图片等响应数据；
4. 传输完成后优雅关闭连接（或复用 Keep-Alive 长连接）。

## TCP 报文段结构
一个 TCP 报文段头部包含：
- 源端口号（Source Port）与目的端口号（Destination Port）
- 序列号（Sequence Number）与确认号（Acknowledgment Number）
- 数据偏移（头部长度）
- 控制标志位（`SYN`、`ACK`、`FIN`、`RST`、`PSH`、`URG`）
- 窗口大小（Window Size）
- 校验和（Checksum）
- 紧急指针（Urgent Pointer）
- 可选项（Options，如 MSS、Window Scale、SACK、Timestamp）
- 数据载荷（Payload）

## TCP 核心特性
- 可靠交付与差错校验
- 严格按序到达
- 流量控制（滑动窗口）与拥塞控制
- 全双工通信（双方可同时收发数据）

## 常见应用场景
- 网页浏览（HTTP/HTTPS）
- 电子邮件（SMTP、IMAP、POP3）
- 文件传输（FTP、SFTP）
- 远程登录（SSH、Telnet）
- 数据库连接与可靠性优先的流媒体传输

## 常用 TCP 诊断命令
- **Linux**：`netstat -tn` 或 `ss -t` 查看活跃 TCP 连接
- **Windows**：`netstat -an | find "TCP"`

## TCP 核心机制速览
- **TCP vs UDP**：TCP 提供建连管理、按序交付与重传机制；UDP 头部更轻、延迟更低，但不保证送达与顺序。
- **流量控制（Flow Control）**：利用滑动窗口动态通告接收缓冲区余量，避免缓冲区溢出。
- **拥塞控制（Congestion Control）**：通过慢启动（Slow Start）、拥塞避免（Congestion Avoidance）、快速重传（Fast Retransmit）与快速恢复（Fast Recovery）防止网络拥堵崩塌。
- **控制标志位**：
  - `SYN`：发起连接同步
  - `ACK`：确认收到数据
  - `FIN`：正常终止连接
  - `RST`：强制重置异常连接
  - `PSH`：提示尽快将数据推送给上层应用
  - `URG`：标记紧急数据
- **定时器**：包含重传定时器、持续定时器与保活（Keepalive）定时器。
- **窗口缩放（Window Scaling）**：支持更大的接收窗口，充分释放高带宽高延迟链路（长肥管道）的吞吐潜力。
- **安全与加固**：TCP 易受 SYN Flood 泛洪、会话劫持等攻击，通常结合防火墙、SYN Cookie、IDS/IPS 及 TLS/SSL 加密加以防护。
- **广泛适配**：无论是路由器/防火墙、云原生虚拟机与容器、物联网（IoT）、NAT 网关、移动网络，还是 Python/Java/Go Socket 开发与 IPv6 双栈环境，TCP 都是最核心的可靠传输基石。

## 延伸阅读
- [TCP - GeeksforGeeks](https://www.geeksforgeeks.org/tcp-in-computer-network/)
- [RFC 793 - TCP Specification](https://datatracker.ietf.org/doc/html/rfc793)
- 《TCP/IP 详解（TCP/IP Illustrated）》— W. Richard Stevens
- [Transmission Control Protocol - Wikipedia](https://en.wikipedia.org/wiki/Transmission_Control_Protocol)
