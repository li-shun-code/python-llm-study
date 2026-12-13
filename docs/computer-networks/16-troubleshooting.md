---
title: "16 · 网络排障实战指南"
---

::: info 开源教程出处
本文翻译自 GitHub 开源项目 **[0xtbarkan/computer-networking](https://github.com/0xtbarkan/computer-networking/blob/main/docs/network_troubleshooting.md)**（协议：`MIT`），保留原仓库图文与结构。
:::

# 网络排障实战基础（Network Troubleshooting Basics）

## 目录
1. [简介](#简介)
2. [为什么网络排障至关重要](#为什么网络排障至关重要)
3. [Ping（连通性探测）](#ping连通性探测)
4. [Traceroute（路由追踪）](#traceroute路由追踪)
5. [NSLookup（DNS 诊断）](#nslookupdns-诊断)
6. [Tcpdump（命令行抓包）](#tcpdump命令行抓包)
7. [Wireshark 基础（图形化协议分析）](#wireshark-基础图形化协议分析)
8. [网络排障最佳实践](#网络排障最佳实践)
9. [延伸学习资源](#延伸学习资源)
10. [总结](#总结)

---

## 简介
网络故障排查是网络管理员、运维工程师和开发者的核心必备技能。熟练运用 **ping、traceroute、nslookup、tcpdump 与 Wireshark** 五大经典工具，可以帮助你快速定位连通性故障、分析延迟瓶颈，并在小问题演变为大故障前及时化解。

---

## 为什么网络排障至关重要
- 保障用户与核心业务的稳定连通；
- 显著缩短故障平均修复时间（MTTR）；
- 持续优化网络性能与可用性；
- 为容量规划与架构演进提供真实数据依据。

---

## Ping（连通性探测）
`ping` 基于 ICMP 协议检测目标主机的**网络可达性**，并测量**往返延迟（RTT）**与丢包率。

**常用命令：**

```bash
# Linux / macOS
ping -c 4 8.8.8.8

# Windows
ping 8.8.8.8 -n 4
```

---

## Traceroute（路由追踪）
`traceroute` 用于追踪数据包从本机到目标主机沿途经过的**每一跳路由器**及各跳延迟，便于定位丢包或高延迟具体发生在哪一段链路。

**常用命令：**

```bash
# Linux / macOS
traceroute google.com

# Windows
tracert google.com
```

---

## NSLookup（DNS 诊断）
`nslookup` 用于向指定 DNS 服务器查询域名解析记录，快速验证 DNS 配置是否生效或排查解析劫持/失败问题。

**常用命令：**

```bash
nslookup example.com
nslookup -type=MX example.com
nslookup example.com 8.8.8.8
```

---

## Tcpdump（命令行抓包）
`tcpdump` 是 Linux/macOS 服务器上最强大的命令行抓包工具，能直接捕获并实时打印经过网卡的原始数据包。

**常用命令：**

```bash
# 在 eth0 网卡抓取 10 个包
sudo tcpdump -i eth0 -c 10

# 不做域名反解，直接显示 IP 与端口
sudo tcpdump -i eth0 -n

# 仅过滤 80 端口（HTTP）流量
sudo tcpdump -i eth0 port 80
```

---

## Wireshark 基础（图形化协议分析）
**Wireshark** 是最著名的图形化数据包分析工具，可逐字节拆解从以太网帧到 HTTP/TLS 应用层的完整协议细节。

**常用显示过滤器（Display Filters）：**

```text
ip.addr == 192.168.1.10   # 过滤指定 IP 地址的双向流量
tcp.port == 80            # 过滤 80 端口 TCP 流量
icmp                      # 仅查看 ICMP 报文（如 ping）
```

**实战提示**：抓包前先确认选中了正确的网卡接口，并善用过滤表达式迅速聚焦目标流量。

---

## 网络排障最佳实践
1. **先测基础连通**：用 `ping` 依次检查本机环回 `127.0.0.1` → 默认网关 → 外网 IP（如 `8.8.8.8`）；
2. **排查路径与延迟**：用 `traceroute` 定位具体卡顿或中断的路由节点；
3. **验证域名解析**：若 IP 可通但域名不通，用 `nslookup`（或 `dig`）排查 DNS；
4. **抓包看真相**：遇到疑难杂症（如 TCP 握手失败、TLS 报错、HTTP 502），果断用 `tcpdump` 或 `Wireshark` 抓包还原现场；
5. **沉淀记录**：按 OSI 分层思路有条理地记录排查步骤与结论。

---

## 延伸学习资源
- [Ping & Traceroute tutorial - Cisco](https://www.cisco.com/c/en/us/support/docs/ip/routing-information-protocol-rip/13788-3.html)
- [NSLookup guide - Microsoft Docs](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/nslookup)
- [Tcpdump official documentation](https://www.tcpdump.org/manpages/tcpdump.1.html)
- [Wireshark official documentation](https://www.wireshark.org/docs/)
- [Practical Packet Analysis, 4th Edition](https://www.nostarch.com/packetanalysis4)（推荐书籍）
- [Network Troubleshooting Basics - Linux Journal](https://www.linuxjournal.com/article/8695)

---

## 总结
掌握 **ping、traceroute、nslookup、tcpdump 与 Wireshark** 这套经典组合拳，就能应对绝大多数日常与生产环境网络故障，确保网络长期稳定高效运行。
