---
title: "09 · ARP 地址解析协议"
---

::: info 开源教程出处
本文翻译自 GitHub 开源项目 **[0xtbarkan/computer-networking](https://github.com/0xtbarkan/computer-networking/blob/main/docs/arp.md)**（协议：`MIT`），保留原仓库图文与结构。
:::

# ARP（地址解析协议）

## 什么是 ARP？
**ARP（Address Resolution Protocol，地址解析协议）**是一种基础网络协议，用于在局域网（LAN）中将**逻辑 IP 地址**解析为**物理 MAC 地址**。借助 ARP，同一网段内的设备才能获取通信所需的目标硬件地址，进而完成数据帧的发送。

## ARP 是如何工作的？
当一台设备想向同一局域网内的另一台设备发送数据时，必须先知道对方的 MAC 地址。如果它只知道目标 IP 地址，就会通过 ARP 发起解析：

1. **广播 ARP 请求**：发送方向局域网内所有设备广播一个 ARP Request 报文，询问：“谁拥有这个 IP 地址？”
2. **单播 ARP 应答**：拥有该 IP 地址的目标设备收到后，向发送方回复一个 ARP Reply 报文，告知自己的 MAC 地址。
3. **写入 ARP 缓存**：发送方将该“IP ↔ MAC”映射存入本地 ARP 缓存表，供后续通信直接复用，大幅提升传输效率。

### ARP 报文结构
- **ARP 请求（ARP Request）**：包含发送方的 IP 和 MAC 地址，以及待查询的目标 IP 地址。
- **ARP 应答（ARP Reply）**：包含目标设备的 IP 与 MAC 地址信息。

## ARP 表与缓存
每台主机和路由器都会维护一张 **ARP 表（ARP Cache）**，保存近期解析过的 IP 到 MAC 的映射记录，以减少重复广播并加速转发。缓存表项通常带有生存时间（TTL），超时后自动老化清除，也可由管理员手动删除。

## ARP 欺骗（ARP Spoofing）
由于传统 ARP 协议缺乏身份验证机制，容易遭受 **ARP 欺骗攻击**：攻击者向局域网伪造发送虚假的 ARP 应答，将自己的 MAC 地址与网关或受害主机的 IP 绑定，从而劫持流量，引发**中间人攻击（MITM）**、数据窃听或断网。  
常见防御措施包括配置**静态 ARP 绑定**以及在交换机上开启 **动态 ARP 检测（DAI，Dynamic ARP Inspection）**。

## 常用 ARP 命令行工具

| 命令 | 适用系统 | 功能说明 |
|------|----------|----------|
| `arp -a` | Windows / Linux / macOS | 查看当前 ARP 缓存表 |
| `arp -d <IP>` | Windows / Linux | 删除指定 IP 的 ARP 记录 |
| `arp -s <IP> <MAC>` | Windows / Linux | 添加一条静态 ARP 映射 |
| `ip neigh` | Linux | 查看现代 Linux 邻居表（ARP/NDP） |
| `show arp` / `arp` | Cisco IOS | 查看思科设备上的 ARP 表 |

### 使用示例
- 在 Linux 上查看 ARP 表：`arp -a` 或 `ip neigh`
- 在 Windows 上添加静态绑定：`arp -s 192.168.1.10 00-1A-2B-3C-4D-5E`
- 在 Linux 上删除单条缓存：`arp -d 192.168.1.10`

## 为什么 ARP 至关重要？
- 打通网络层（IP）与数据链路层（MAC）之间的“最后一公里”；
- 支撑同一局域网内所有基于 IPv4 的以太网与 Wi-Fi 通信；
- 是理解局域网转发、网关通信及内网安全攻防的基础。

## 延伸阅读
- [ARP - GeeksforGeeks](https://www.geeksforgeeks.org/address-resolution-protocol-arp/)
- [ARP Spoofing - Wikipedia](https://en.wikipedia.org/wiki/ARP_spoofing)
- [ARP Command - Microsoft Docs](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/arp)
