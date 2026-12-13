---
title: 课程导读：图解计算机网络完整实战课（12 章 · 动画 + 在线 Python）
order: 0
---

# 课程导读：图解计算机网络完整实战课（12 章 · 动画 + 在线 Python）

> **这门课全面重构升级，对标 4 套口碑最好的计算机网络经典体系：**
> 1. **《计算机网络：自顶向下方法》（Kurose & Ross 第 8 版）**：强调设计哲学与端到端视角，补齐 HTTP/2、HTTP/3（QUIC）、SDN、现代拥塞控制等前沿内容；
> 2. **谢希仁《计算机网络》与 408 统考完整大纲**：零遗漏覆盖**奈奎斯特/香农定理、曼彻斯特编码、CDMA、CRC 模 2 校验、CSMA/CD 最小帧长、VLSM/CIDR、IP 分片、ARP/DHCP/ICMP、RIP/OSPF/BGP、GBN/SR 滑动窗口、TCP RTO 与拥塞控制**；
> 3. **小林coding《图解网络》+ 生产工程实战**：打通 **TCP 半连接/全连接队列、TIME_WAIT/CLOSE_WAIT 排障、粘包拆包、TLS 1.3、SSE 流式输出、CORS、Nginx 负载均衡与 Linux 收发包**；
> 4. **交互式步进动画 + 浏览器直跑 Python 3.12**：内置 **8 个交互步进动画（🎬）** 与 **12 个免环境在线 Python 实验（🐍）**，把抽象协议变成看得见、改得了、跑得通的直觉！

## 1. 一张图看懂计算机网络五层全景

```mermaid
flowchart TB
    L5["第 5 层 · 应用层（报文 Message）\nHTTP/2/3 · HTTPS · DNS · SMTP · WebSocket · SSE"]
    L4["第 4 层 · 传输层（报文段 Segment / 用户数据报）\nTCP（可靠/面向连接） · UDP（极速/无连接） · 端口号"]
    L3["第 3 层 · 网络层（分组 Packet / IP 数据报）\nIPv4/IPv6 · CIDR · NAT · ICMP · ARP · OSPF/BGP"]
    L2["第 2 层 · 数据链路层（帧 Frame）\nMAC 地址 · 以太网 · CRC 校验 · CSMA/CD/CA · 交换机/VLAN/STP"]
    L1["第 1 层 · 物理层（比特流 Bits）\n双绞线/光纤/Wi-Fi · 奈奎斯特/香农定理 · 编码调制 · 信道复用"]
    L5 --> L4 --> L3 --> L2 --> L1
```

## 2. 12 章完整学习路线（🎬 含交互动画 · 🐍 含在线 Python 实验）

| 阶段 | 章节 | 核心知识点（全覆盖零遗漏） | 动画 & Python 实战 |
| --- | --- | --- | --- |
| **一 · 底层基石** | [第 1 章：网络全景、性能指标与分层封装](/computer-networks/01-what-is-network-and-performance.md) | 边缘/核心、电路/报文/分组交换、带宽/4种时延/RTT/时延带宽积、OSI 7层 vs TCP/IP 4层 vs 5层模型 | 🎬 五层封装解封动画<br/>🐍 时延与分组流水线计算 |
| | [第 2 章：物理层——信号、编码与信道极限](/computer-networks/02-physical-layer-and-media.md) | 模拟/数字信号、基带/频带、**奈奎斯特 & 香农定理**、NRZ/曼彻斯特编码、FDM/TDM/WDM/**CDMA**、集线器 | 🐍 香农极限 + 曼彻斯特 + CDMA 解码 |
| | [第 3 章：数据链路层——成帧、CRC 与交换机](/computer-networks/03-data-link-layer-mac-and-switch.md) | PPP 与零比特填充、**CRC 模 2 校验**、CSMA/CD 争用期与 64B 最小帧长、CSMA/CA、MAC 帧、交换机自学习、STP、VLAN | 🎬 跨网段 IP/MAC 动画<br/>🐍 零比特填充 + CRC 校验 |
| **二 · 全球寻址** | [第 4 章：网络层（上）——IPv4、CIDR 与 NAT](/computer-networks/04-ip-binary-and-subnet-cidr.md) | IPv4 20B 完整首部、二进制速算、A/B/C 类历史、**VLSM 子网划分、路由聚合、最长前缀匹配**、NAT/NAPT、IPv6 | 🐍 CIDR 子网 + 最长前缀匹配 |
| | [第 5 章：网络层（下）——分片、ARP 与路由协议](/computer-networks/05-arp-icmp-dhcp-and-routing.md) | **IP 分片与重组（MTU/MF/片偏移）**、DHCP 四步 DORA、ARP 跨网段解析、ICMP（ping/traceroute）、**RIP/OSPF/BGP/SDN** | 🎬 IP 分片重组动画<br/>🐍 自动分片 + OSPF Dijkstra |
| **三 · 传输核心** | [第 6 章：传输层（上）——端口、UDP 与可靠传输](/computer-networks/06-ports-udp-and-reliable-transmission.md) | 复用与分用、端口号规范、UDP 8B 首部与伪首部检验和、**停等协议 → GBN 回退 N 帧 → SR 选择重传**、窗口上限公式 | 🎬 GBN vs SR 滑动窗口动画<br/>🐍 UDP 反码检验和 + 信道利用率 |
| | [第 7 章：传输层（中）——TCP 首部、握手与可靠性](/computer-networks/07-tcp-handshake-and-flow-control.md) | TCP 20B 首部与选项（MSS/SACK）、**三次握手与半/全连接队列**、**四次挥手与 2MSL**、动态 RTO 计算、流量控制与 Nagle 算法 | 🎬 TCP 握手挥手状态机动画<br/>🐍 seq/ack 推演 + Jacobson RTO |
| | [第 8 章：传输层（下）——拥塞控制、状态机与排障](/computer-networks/08-tcp-states-and-troubleshooting.md) | **慢启动/拥塞避免/快重传/快恢复（Reno/BBR）**、TCP 11 种状态转换、TIME_WAIT/CLOSE_WAIT 排障、**粘包/拆包 3 解法**、断电与保活 | 🎬 TCP 拥塞控制 cwnd 曲线动画<br/>🐍 cwnd 模拟 + 防粘包编解码 |
| **四 · 应用实战** | [第 9 章：应用层基础——DNS、邮件、FTP 与 URL 全景](/computer-networks/09-dns-ftp-email-and-url-journey.md) | **DNS 层次树、递归与迭代查询、A/CNAME/MX/TXT、DoH**、FTP 主被动模式、SMTP/POP3/IMAP、**输入 URL 到渲染全链路复盘** | 🎬 DNS 递归迭代查询动画<br/>🐍 迷你 DNS 解析与 TTL 缓存 |
| | [第 10 章：现代 Web——HTTP/1.1/2/3、SSE 与缓存鉴权](/computer-networks/10-http-sse-websocket-and-evolution.md) | HTTP 报文与 GET/POST 幂等性、全谱状态码、**强缓存 vs 协商缓存（ETag）**、Cookie/Session/JWT、**HTTP/2 多路复用 & HTTP/3 QUIC**、SSE/WS、CDN/RPC | 🐍 ETag 协商缓存 + JWT 验签 + SSE |
| | [第 11 章：网络安全——密码学、HTTPS/TLS 与攻防](/computer-networks/11-https-tls-and-network-security.md) | 对称/非对称加密、SHA-256 与数字签名、**CA 证书链防 MITM**、**TLS 1.2 vs TLS 1.3 握手**、SYN Flood/ARP/XSS/CSRF/SQLi、防火墙/VPN | 🎬 TLS 1.3 握手加密动画<br/>🐍 Diffie-Hellman 密钥交换 + SHA256 |
| | [第 12 章：工程实战——CORS、Nginx、Linux 与抓包](/computer-networks/12-cors-nginx-socket-and-tools.md) | **CORS 同源与 OPTIONS 预检**、Nginx 反向代理与负载均衡（SSE 防缓冲）、Linux 收发包与 `epoll`、**curl/dig/ss/tcpdump/Wireshark** | 🐍 Nginx 负载均衡 + CORS 预检引擎 |

## 3. 先收好这张「大白话黑话对照表」

| 术语 | 一句大白话翻译 | 核心所在章节 |
| --- | --- | --- |
| **PDU（协议数据单元）** | 每一层对数据包的不同叫法：比特 → 帧 → IP分组 → 报文段 → 报文 | 第 1 章 |
| **香农定理 / 奈奎斯特定理** | 物理信道传输速度的“宇宙天花板”（有噪声看香农，无噪声看奈奎斯特） | 第 2 章 |
| **MTU（1500B）与 MSS（1460B）** | 链路层货车最多装 1500B（MTU），扣掉 20B IP 头和 20B TCP 头，TCP 正文最多装 1460B（MSS） | 第 3、5、7 章 |
| **最长前缀匹配** | 路由器查表时如果多条规则都命中，永远选网段范围最精确（`/xx` 数字最大）的那一条 | 第 4 章 |
| **ARP / NAT** | ARP：在局域网里靠 IP 喊话问 MAC；NAT：家里几十台内网设备共用 1 个公网 IP 上网 | 第 4、5 章 |
| **滑动窗口（rwnd vs cwnd）** | `rwnd` 是收件人喊“别把我内存撑爆”（流量控制）；`cwnd` 是探路防把中间路由器堵死（拥塞控制） | 第 6、7、8 章 |
| **QUIC（HTTP/3）** | Google 牵头用 UDP 重写了可靠传输 + 内置 TLS 1.3，彻底干掉 TCP 队头阻塞，Wi-Fi 切 5G 不断连 | 第 10 章 |

::: tip 高效学习法
1. **先点动画，再看文字**：遇到封装、IP/MAC 变化、滑动窗口、三次握手、拥塞曲线、DNS、TLS 这些动态过程，先点开页面里的**交互步进动画**走一遍，理解速度翻倍。
2. **动手改 Python 参数**：每一章都有 `<PythonRunner>`，试着改改宽带大小、MTU、丢包轮次或 JWT 内容重新点运行，比死背公式牢 10 倍。
3. **每章末尾刷通关自测**：做完 `<StageQuiz>` 查漏补缺，12 章通下来，无论是考研 408、后端/AI 面试还是线上排障都能胸有成竹！
:::

准备好了吗？直接进入 **[第 1 章：网络全景、性能指标与分层封装](/computer-networks/01-what-is-network-and-performance.md)**！
