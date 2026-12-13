---
title: "13 · UDP 无连接协议"
---

::: info 开源教程出处
本文翻译自 GitHub 开源项目 **[0xtbarkan/computer-networking](https://github.com/0xtbarkan/computer-networking/blob/main/docs/udp.md)**（协议：`MIT`），保留原仓库图文与结构。
:::

# UDP（用户数据报协议）

## UDP 的历史
**UDP（User Datagram Protocol，用户数据报协议）**由 David P. Reed 于 1980 年设计并正式规定在 RFC 768 中，旨在为不需要 TCP 复杂可靠性与连接开销的应用提供一种极简、无连接的传输层协议。

## 什么是 UDP？
UDP 是一种**无连接、轻量级的传输层协议**。与 TCP 不同，UDP 不保证数据一定送达、不保证顺序，也不做自动重传。正因如此，它在**速度与低延迟优先于绝对完整**的场景（如音视频直播、在线游戏、实时语音）中表现极为出色。

## UDP 的工作流程

### 1. 无需建立连接
发送数据前不需要任何握手过程，直接将应用数据封装为独立的数据报（Datagram）发往网络。

### 2. 数据传输
- 每个 UDP 数据报独立路由，可能走不同路径到达目的地；
- 没有确认（ACK）、没有重传、也没有序号重排；
- 若发生丢包或乱序，UDP 本身不作任何修复（由上层应用自行决定是否处理，例如 QUIC/HTTP3）。

### 3. 无需断开连接
发完即止，不存在挥手关闭流程。

## UDP 数据报结构
UDP 头部极其精简（仅 **8 字节**），包含：
- 源端口号（Source Port，2 字节）
- 目的端口号（Destination Port，2 字节）
- 长度（Length，2 字节）
- 校验和（Checksum，2 字节）
- 数据载荷（Payload）

## UDP 核心特性
- 无连接通信，零握手延迟
- 不保证交付与顺序
- 协议开销极小、吞吐高效
- 原生支持**一对多广播（Broadcast）与组播（Multicast）**

## 现实场景示例：在线竞技游戏
1. 游戏客户端通过 UDP 高频向服务器发送玩家坐标与操作；
2. 服务器将最新状态广播给其他玩家；
3. 如果偶尔丢了一帧坐标包，游戏无需停下来等待重传旧位置，而是直接渲染下一帧最新位置，保证画面丝滑流畅。

## 常见应用场景与端口
UDP 同样拥有 65,535 个端口，常见默认端口包括：
- **53**：DNS（域名解析）
- **67 / 68**：DHCP（动态 IP 分配）
- **69**：TFTP（简单文件传输）
- **123**：NTP（网络时间同步）
- **161 / 162**：SNMP（网络设备监控管理）
- 此外广泛用于音视频流媒体、VoIP 语音通话、实时联机游戏、云原生无状态通信及轻量级 IoT 设备。

## 常用 UDP 诊断命令
- **Linux**：`netstat -un` 或 `ss -u` 查看 UDP 监听与连接
- **Windows**：`netstat -an | find "UDP"`

## UDP vs TCP
- **TCP**：可靠、按序、带流量与拥塞控制，适合网页、邮件、文件下载与数据库；
- **UDP**：极简、快速、低延迟、支持组播，适合实时音视频、游戏与短小高频查询（如 DNS）。

## 安全与调优要点
- **安全风险**：由于无连接特性，UDP 容易被利用发起源 IP 伪造、UDP Flood 泛洪以及 DNS/NTP 反射放大攻击，需要通过防火墙策略、限速（Rate Limiting）和严谨的应用层校验加以防护。
- **性能与开发**：运维人员可通过调大内核收发缓冲区及配置 QoS 优先级优化延迟敏感业务；开发者在 Python、Java、C# 等语言中均可通过 UDP Socket 轻松构建高性能网络服务，并无缝兼容 IPv4 与 IPv6。

## 延伸阅读
- [UDP - GeeksforGeeks](https://www.geeksforgeeks.org/user-datagram-protocol-udp-in-computer-network/)
- [RFC 768 - UDP Specification](https://datatracker.ietf.org/doc/html/rfc768)
- [User Datagram Protocol - Wikipedia](https://en.wikipedia.org/wiki/User_Datagram_Protocol)
