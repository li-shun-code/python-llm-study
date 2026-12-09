---
title: 课程导读：零基础学透《计算机网络》（12 章完整保姆版）
order: 0
---

# 课程导读：零基础学透《计算机网络》（12 章完整保姆版）

> **如果你觉得自己“基础差、以前看计网书两页就劝退”，这门课就是为你写的。**
> 传统教材一上来就丢出“OSI 七层模型、子网掩码、滑动窗口、拥塞控制”等一堆生词，却很少告诉你：**为什么要发明这些东西？如果不用它，网络会出什么乱子？**
>
> **这门课的 3 条铁律**：
> 1. **不跳步**：从“0 和 1 怎么在网线里跑”“100 兆宽带为什么下载只有 12MB/s”“二进制怎么算”开始，零前提假设；
> 2. **先讲故事，再给术语**：先讲人类遇到了什么麻烦、想了什么土办法，最后才告诉你“这在书上叫 XX 协议”；
> 3. **对照主流完整体系，绝不遗漏**：完整覆盖高校经典课程（《自顶向下方法》、谢希仁《计算机网络》）与后端/AI 开发高频实战（HTTP/3、SSE、CORS、Nginx、抓包排障）。

## 1. 先收好这张“大白话黑话表”（随时回来查）

| 书上术语 | 英文原词 | 一句人话解释 | 所在章节 |
| --- | --- | --- | --- |
| **带宽 / 速率** | Bandwidth / Bitrate | 马路有多宽、每秒能发多少个 `0` 和 `1`（注意 `b` 和 `B` 差 8 倍！） | 第 1 章 |
| **分组交换** | Packet Switching | 把大信件拆成带编号的小包裹分批寄，路上共享公路 | 第 1 章 |
| **物理层 / 链路层** | Physical / Data Link | 修公路运 `0/1` 信号 / 给数据套上“信封壳”并贴网卡号 | 第 2~3 章 |
| **MAC 地址 / 交换机** | MAC / Switch | 网卡出厂刻死的“身份证号” / 靠身份证号在**同一个局域网**里递信的邮差 | 第 3 章 |
| **IP 地址 / CIDR** | IP / CIDR | 互联网上的“省市区街道门牌号” / 用 `/24` 简写划小区 | 第 4 章 |
| **ARP / DHCP / ICMP** | ARP / DHCP / ICMP | 靠门牌号问身份证号 / 连 Wi-Fi 自动领门牌号 / `ping` 探测活没活着 | 第 5 章 |
| **端口 / UDP / TCP** | Port / UDP / TCP | 写字楼房间号 / 喊完不管的“大喇叭” / 签收补发的“挂号信” | 第 6~7 章 |
| **TIME_WAIT / CLOSE_WAIT** | TCP States | 挂电话后等 60 秒防止尾包串味 / **自己代码忘关连接导致的卡死** | 第 8 章 |
| **DNS / HTTP / SSE** | DNS / HTTP / SSE | 查电话簿 / 浏览器收发信件格式 / AI 打字机单向推流 | 第 9~10 章 |
| **TLS / HTTPS** | TLS / HTTPS | 验明正身 + 给通话上防窃听加密锁 | 第 11 章 |
| **CORS / 反向代理 / tcpdump** | CORS / Proxy / tcpdump | 浏览器安全门禁 / Nginx 总前台 / 服务器抓包取证 | 第 12 章 |

## 2. 12 章完整学习路线图（4 大阶段从零通关）

```mermaid
flowchart LR
    S1["第一阶段：底层通信基石\n第 1~3 章\n宽带/时延/网线/MAC/交换机"]
    S2["第二阶段：全球寻址与路由\n第 4~5 章\n二进制/IP/CIDR/ARP/路由表"]
    S3["第三阶段：传输层与可靠通信\n第 6~8 章\n端口/UDP/TCP握手/拥塞/排障"]
    S4["第四阶段：应用层与工程安全\n第 9~12 章\nDNS/HTTP3/HTTPS/CORS/抓包"]
    S1 --> S2 --> S3 --> S4
```

### 第一阶段：网络入门与底层通信基石（第 1 ~ 3 章）
- **[第 1 章：什么是计算机网络？性能指标与交换方式](/computer-networks/01-what-is-network-and-performance.md)**：互联网怎么组成的、打电话（电路交换）和发微信（分组交换）的区别、**手算宽带速率与时延**、为什么网络要分层。
- **[第 2 章：物理层——0 和 1 是怎么在网线和空气里跑的？](/computer-networks/02-physical-layer-and-media.md)**：电信号/光信号/无线电、网线与光纤区别、一条马路怎么同时跑多辆车（信道复用）、集线器为什么被淘汰。
- **[第 3 章：数据链路层——MAC 地址、以太网与交换机](/computer-networks/03-data-link-layer-mac-and-switch.md)**：数据怎么套“信封壳”（成帧）、怎么发现传输途中比特翻车（CRC 校验）、多台电脑怎么防止撞车（CSMA/CD 与 CA）、**交换机自学习与 VLAN**。

### 第二阶段：网络层与全球寻址（第 4 ~ 5 章）
- **[第 4 章：网络层（上）——二进制、IP 地址与子网划分 CIDR](/computer-networks/04-ip-binary-and-subnet-cidr.md)**：**3 分钟零基础二进制补课**、IPv4 怎么看、**手把手算子网掩码与 `/24` 网段**（附在线 Python 计算器）、公网/内网 IP 与 NAT、IPv6。
- **[第 5 章：网络层（下）——ARP、DHCP、ICMP、分片与路由](/computer-networks/05-arp-icmp-dhcp-and-routing.md)**：连 Wi-Fi 自动领 IP（DHCP）、IP 问 MAC（ARP）、大包裹怎么切碎重组（MTU 分片）、`ping`/`traceroute` 原理（ICMP）、路由器怎么查表选路。

### 第三阶段：传输层与可靠通信（第 6 ~ 8 章）
- **[第 6 章：传输层（上）——端口、UDP 与可靠传输原理](/computer-networks/06-ports-udp-and-reliable-transmission.md)**：为什么有了 IP 还要端口号、UDP 为什么又快又简单、**从零理解“会丢包的网络怎么做到 100% 不丢”**（停等 → 滑动窗口 → GBN/SR）。
- **[第 7 章：传输层（中）——TCP 报文、三次握手与四次挥手](/computer-networks/07-tcp-handshake-and-flow-control.md)**：逐个看懂 TCP 头部字段、**带真实数字手推三次握手与四次挥手**、流量控制 vs 拥塞控制（慢启动、快重传）。
- **[第 8 章：传输层（下）——TCP 状态机、粘包与线上排障](/computer-networks/08-tcp-states-and-troubleshooting.md)**：彻底搞懂 `TIME_WAIT` 与 `CLOSE_WAIT` 线上故障、TCP 为什么会“粘包/拆包”及 3 种解法、HTTP Keep-Alive vs TCP Keepalive。

### 第四阶段：应用层、加密安全与现代工程实战（第 9 ~ 12 章）
- **[第 9 章：应用层基础——DNS、FTP/邮件与 URL 全景旅程](/computer-networks/09-dns-ftp-email-and-url-journey.md)**：DNS 递归与迭代查询、FTP/SMTP/POP3/IMAP 速览、以及**“输入网址按回车后各层到底发生了什么”**完整串联。
- **[第 10 章：现代 Web 核心——HTTP 报文、状态码、SSE 流式与 HTTP/3](/computer-networks/10-http-sse-websocket-and-evolution.md)**：HTTP 报文 4 件套、状态码急救表、短轮询 vs SSE vs WebSocket（附在线 Python SSE 实验）、HTTP/1.1 → HTTP/2 → HTTP/3（QUIC）、缓存/Cookie/Session/JWT/CDN。
- **[第 11 章：网络安全与加密——HTTPS/TLS、常见攻击与防火墙](/computer-networks/11-https-tls-and-network-security.md)**：对称加密 vs 非对称加密 vs CA 数字证书、TLS 握手全流程、5 大高频网络攻击与防御、防火墙安全组与 VPN。
- **[第 12 章：工程实战与排障——CORS、Nginx 代理、排障命令与抓包](/computer-networks/12-cors-nginx-socket-and-tools.md)**：攻克 CORS 跨域、正向代理 vs Nginx 反向代理（含 SSE 防缓冲）、`curl`/`lsof`/`tcpdump`/Wireshark 实战、10 行 Python Socket 透视底层。

准备好了吗？我们放慢脚步，从 **[第 1 章：什么是计算机网络？性能指标与交换方式](/computer-networks/01-what-is-network-and-performance.md)** 开始，一章一章踏实吃透！
