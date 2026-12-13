---
title: "14 · DNS 域名解析系统"
---

::: info 开源教程出处
本文翻译自 GitHub 开源项目 **[0xtbarkan/computer-networking](https://github.com/0xtbarkan/computer-networking/blob/main/docs/dns.md)**（协议：`MIT`），保留原仓库图文与结构。
:::

# 🗂️ DNS（域名系统）

**DNS（Domain Name System，域名系统）**是一个全球分布式的分层命名系统，负责将人类易记的域名（如 `www.example.com`）翻译为机器可路由的 IP 地址。它就像是互联网的“电话簿”，让我们无需死记硬背冗长的数字即可无缝访问各类网站与在线服务，是互联网易用性、可扩展性与安全性的核心支柱。

---

## 目录

1. [什么是 DNS？](#1-什么是-dns)
   - [DNS 在互联网中的角色](#dns-在互联网中的角色)
   - [为什么需要 DNS](#为什么需要-dns)
2. [DNS 的历史](#2-dns-的历史)
3. [DNS 是如何工作的？](#3-dns-是如何工作的)
   - [DNS 解析流程](#dns-解析流程)
   - [示例：打开一个网页](#示例打开一个网页)
   - [DNS 查询涉及的组件](#dns-查询涉及的组件)
   - [一次完整 DNS 查询的步骤](#一次完整-dns-查询的步骤)
4. [DNS 服务器的四种类型](#4-dns-服务器的四种类型)
   - [递归解析器（Recursive Resolver）](#递归解析器recursive-resolver)
   - [根域名服务器（Root Nameserver）](#根域名服务器root-nameserver)
   - [顶级域服务器（TLD Nameserver）](#顶级域服务器tld-nameserver)
   - [权威域名服务器（Authoritative Nameserver）](#权威域名服务器authoritative-nameserver)
5. [DNS 查询类型](#5-dns-查询类型)
   - [递归查询（Recursive Query）](#递归查询recursive-query)
   - [迭代查询（Iterative Query）](#迭代查询iterative-query)
   - [非递归查询（Non-Recursive Query）](#非递归查询non-recursive-query)
6. [DNS 记录详解](#6-dns-记录详解)
   - [常见 DNS 记录类型](#常见-dns-记录类型)
   - [DNS 区域配置示例](#dns-区域配置示例)
7. [DNS 缓存机制](#7-dns-缓存机制)
   - [浏览器 DNS 缓存](#浏览器-dns-缓存)
   - [操作系统级 DNS 缓存](#操作系统级-dns-缓存)
   - [运营商 / 递归解析器缓存](#运营商--递归解析器缓存)
8. [DNS 的强大之处](#8-dns-的强大之处)
   - [高扩展性与高可用性](#高扩展性与高可用性)
   - [安全演进](#安全演进)

---

## 1. 什么是 DNS？

DNS 的核心职责是将对人类友好的域名（如 `google.com`、`wikipedia.org`）翻译为计算机通信所需的数字 IP 地址。

### DNS 在互联网中的角色
把互联网想象成一座庞大无比的城市，每个网站都是一栋带门牌号的建筑。DNS 就是城市的黄页总目录：当你在浏览器输入网站名，DNS 瞬间查出其真实门牌（IP 地址），引导你的设备精准连上目标服务器。同时，网站站长可以随时更换服务器 IP、切换云厂商或挂载多台负载均衡节点，而用户访问的域名保持完全不变。

### 为什么需要 DNS
- **易用性**：人脑擅长记名字，不擅长记 IP 数字；
- **可扩展性**：分布式层级架构轻松支撑全球数十亿台设备与域名；
- **灵活性**：支持无缝迁移服务器、就近调度（CDN）与故障切换；
- **安全性**：结合 DNS 过滤与域名信誉库可拦截恶意站点；
- **高可靠**：全球多点冗余部署，局部故障不影响整体互联网运转。

---

## 2. DNS 的历史

在 DNS 诞生前，早期互联网依赖斯坦福研究所维护的一份集中式 `hosts.txt` 文件来映射主机名与 IP，随着主机数量激增迅速难以为继。1983 年，**Paul Mockapetris** 设计了分布式分层架构的 DNS。

关键里程碑：
- **1983 年**：DNS 正式提出并取代 `hosts.txt`；
- **1984 年**：首批根域名服务器上线；
- **20 世纪 90 年代**：万维网（WWW）爆发推动域名注册量激增；
- **21 世纪初**：推出 **DNSSEC** 等安全扩展以抵御劫持与缓存投毒；
- **今天**：DNS 结合 DoH/DoT 持续演进，支撑全球互联网实时互联。

---

## 3. DNS 是如何工作的？

### DNS 解析流程
DNS 解析是指将域名（如 `www.example.com`）一步步查出对应 IP 地址的过程，通常需要多个层级的服务器协同完成。

### 示例：打开一个网页
1. 浏览器先查**本地浏览器 DNS 缓存**；
2. 未命中则查询**操作系统 DNS 缓存**（及本地 `hosts` 文件）；
3. 仍未命中则向配置的**递归 DNS 解析器**（运营商 DNS 或 `8.8.8.8`/`1.1.1.1` 等公共 DNS）发起请求；
4. 递归解析器依次向根服务器、TLD 服务器和权威服务器查询；
5. 拿到 IP 地址后返回给浏览器，浏览器随即与目标服务器建立连接。

### DNS 查询涉及的组件
- **客户端设备**：发起请求的电脑或手机；
- **路由器**：将内网 DNS 请求转发至外网解析器；
- **递归解析器（DNS Resolver）**：代客户端完成全链路查询与缓存；
- **根域名服务器（Root）**：指引前往对应的顶级域服务器；
- **顶级域服务器（TLD）**：管理 `.com`、`.org`、`.cn` 等顶级域；
- **权威域名服务器（Authoritative）**：保存该域名的最终真实记录。

### 一次完整 DNS 查询的步骤
1. 客户端发起域名查询；
2. 请求抵达递归解析器；
3. 解析器未命中缓存时，先向**根服务器**查询；
4. 根服务器返回对应 **TLD 服务器**地址；
5. 解析器询问 TLD 服务器，获知该域名的**权威服务器**地址；
6. 解析器向权威服务器查得最终 IP 地址；
7. 解析器缓存结果并将 IP 返回给客户端，客户端建立连接。

### 延伸学习资源

| 资源 | 说明 |
|------|------|
| [Cloudflare: What is DNS?](https://www.cloudflare.com/learning/dns/what-is-dns/) | DNS 概念与原理全景讲解 |
| [GeeksforGeeks: Working of DNS Server](https://www.geeksforgeeks.org/computer-networks/working-of-domain-name-system-dns-server/) | DNS 服务器工作原理分步剖析 |
| [Digicert: How Does DNS Lookup Work?](https://www.digicert.com/faq/dns/how-does-dns-lookup-work) | DNS 查询流程详解 |
| [GeeksforGeeks: DNS Look Up](https://www.geeksforgeeks.org/computer-networks/dns-look-up/) | DNS 查找细节与示例 |

---

## 4. DNS 服务器的四种类型

### 递归解析器（Recursive Resolver）
客户端的“跑腿管家”：接收终端请求，必要时替客户端逐级查询其他 DNS 服务器，并缓存结果以加速后续访问（常由 ISP 或 Google/Cloudflare 等公共 DNS 运营）。

### 根域名服务器（Root Nameserver）
DNS 层级树的顶点。全球共有 **13 组逻辑根服务器地址**（通过任播 Anycast 技术在全球部署了上千个镜像节点），负责将请求导向对应的顶级域（TLD）服务器。

### 顶级域服务器（TLD Nameserver）
管理某一顶级域名后缀下的所有域名（如 `.com`、`.org`、`.net`），指引解析器找到具体域名的权威服务器。

### 权威域名服务器（Authoritative Nameserver）
域名解析记录的“最终真相来源”，由域名所有者或云解析服务商托管，直接返回该域名的权威 IP 或其他记录。

---

## 5. DNS 查询类型

### 递归查询（Recursive Query）
客户端要求 DNS 服务器必须返回最终答案（IP 或报错），全权委托服务器去完成后续查询。终端设备向本地 DNS 解析器发起的通常都是递归查询。

### 迭代查询（Iterative Query）
服务器若本地没有最终答案，不会替对方继续查，而是返回下一级推荐服务器的地址（Referral），由查询方自行继续逐级询问。递归解析器与根/TLD/权威服务器之间通常采用迭代查询。

### 非递归查询（Non-Recursive Query）
被询问的服务器本身就掌握该记录（来自权威数据或本地缓存），无需再问任何其他服务器即可当场给出最终答复。

---

## 6. DNS 记录详解

每条 DNS 记录通常包含四个核心字段：
- **主机名（Host Name）**：记录作用的域名或子域名（如 `example.com` 或 `www`）；
- **TTL（生存时间）**：允许解析器缓存该记录的秒数；
- **类型（Type）**：记录类别（`A`、`AAAA`、`CNAME`、`MX` 等）；
- **记录值（Value）**：具体指向的数据。

### 常见 DNS 记录类型

| 主机名 | TTL | 类型 | 记录值示例 | 用途 |
|--------|-----|------|------------|------|
| `example.com` | 3600 | **A** | `93.184.216.34` | 将域名映射到 **IPv4 地址** |
| `example.com` | 3600 | **AAAA** | `2606:2800:220:1:248:1893::` | 将域名映射到 **IPv6 地址** |
| `mail` | 3600 | **MX** | `10 mail.example.com` | 指定接收电子邮件的**邮件服务器**及优先级 |
| `www` | 3600 | **CNAME** | `example.com` | 为域名创建指向另一域名的**别名** |
| `_sip._tcp` | 3600 | **SRV** | `10 60 5060 sip.example.com` | 指定特定服务（如 VoIP）的主机与端口 |
| `example.com` | 3600 | **TXT** | `"v=spf1 include:_spf.google.com ~all"` | 存储任意文本，常用于域名所有权验证与邮件反垃圾（SPF/DKIM） |
| `_dmarc` | 3600 | **TXT** | `"v=DMARC1; p=none"` | 配置邮件身份认证策略（DMARC） |
| `example.com` | 86400 | **NS** | `ns1.example.com` | 指定该域名的**权威域名服务器** |
| `example.com` | 3600 | **PTR** | `34.216.184.93.in-addr.arpa` | **反向解析**：将 IP 地址映射回域名 |

### DNS 区域配置示例

```dns
$TTL 3600
@       IN  A       93.184.216.34
@       IN  AAAA    2606:2800:220:1:248:1893::
@       IN  MX 10   mail.example.com.
www     IN  CNAME   example.com.
@       IN  TXT     "v=spf1 include:_spf.google.com ~all"
_dmarc  IN  TXT     "v=DMARC1; p=none"
```

---

## 7. DNS 缓存机制

为了大幅降低查询延迟并减轻全球根/权威服务器负载，DNS 在多个层级都启用了缓存（受 TTL 控制）：
- **浏览器 DNS 缓存**：Chrome、Firefox、Edge 等自带独立缓存，加速高频访问站点，重启或超时失效。
- **操作系统级 DNS 缓存**：Windows/macOS/Linux 系统统一缓存结果供所有本地应用共享，记录变更时可手工刷新缓存。
- **运营商 / 递归解析器缓存**：服务成千上万用户的公共大缓存，命中率极高，但也意味着修改 DNS 记录后需等待旧 TTL 过期才能全球生效。

---

## 8. DNS 的强大之处

### 高扩展性与高可用性
分布式多层级架构彻底消除单点故障，借助多节点冗余与缓存机制，即便在海量并发或局部宕机时也能保持极低延迟与高可用。

### 安全演进
传统明文 DNS 容易遭遇窃听、劫持与缓存投毒，现代安全扩展有效补齐了短板：
- **DNSSEC**：为 DNS 记录附加数字签名，确保解析结果真实防篡改；
- **威胁拦截**：在解析层直接阻断已知钓鱼与恶意软件域名；
- **隐私加密**：**DoH（DNS over HTTPS）** 与 **DoT（DNS over TLS）** 加密 DNS 查询流量，防止中间人窃听。

## 🎉 恭喜！

现在你已经全面掌握了 DNS 域名系统的核心原理！

![Congrats GIF](https://media2.giphy.com/media/v1.Y2lkPTc5MGI3NjExY3hyODE3bjdqbXRrb3p5MWJ4Z3E5dW1kMmZlZDZiN3BkcG4xc3g5dyZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/3o6fJ1BM7R2EBRDnxK/giphy.gif)
