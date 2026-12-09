---
title: 第 8 章：网络安全攻防与抓包实战（攻击防御、防火墙与 tcpdump / Wireshark）
order: 8
---

# 第 8 章：网络安全攻防与抓包实战（攻击防御、防火墙与 tcpdump / Wireshark）

> **本章学习目标**
> 1. 识破互联网最常见的 **5 大网络与 Web 攻击**（中间人、SYN Flood / DDoS、DNS 劫持、XSS、CSRF）及标准防线。
> 2. 用大白话分清 **防火墙 / 云安全组** 与 **VPN** 分别在保护什么。
> 3. 掌握后端与运维排查疑难杂症的终极武器：**`tcpdump` 5 条保命命令** 与 **Wireshark 过滤语法**。
> 4. 用 10 行极简 Python **Socket** 代码，看透所有高级网络框架（FastAPI / httpx）最底层的真面目。

## 8.1 开发者必知的 5 大高频网络攻击与防线

| 攻击类型 | 大白话作案手法 | 标准防御措施 |
| --- | --- | --- |
| **1. 中间人攻击（MITM）** | 黑客在公共 Wi-Fi 或路由器中间偷偷截获并篡改你和服务器的明文通信 | **全站强制 HTTPS（TLS + 正规 CA 证书）**，绝不在明文 HTTP 传密码/API Key |
| **2. SYN Flood / DDoS** | 控制成千上万台“肉鸡”疯狂发 TCP 第一次握手 `SYN`（但不回第三次 `ACK`）或海啸般发请求，耗干服务器连接队列与带宽 | 开启内核 **SYN Cookie**、接入云厂商 **高防清洗 / WAF / CDN**、Nginx 限流 |
| **3. DNS 劫持** | 篡改本地 DNS 返回假 IP，把你访问正常网站引导到钓鱼网站 | 使用加密 DNS（**DoH / DoT**）+ **HTTPS 证书校验**（假网站拿不到真域名证书会立刻红屏告警） |
| **4. XSS（跨站脚本攻击）** | 攻击者在评论区输入 `<script>偷Cookie()</script>`，如果网页直接原样渲染，别的访客打开就会中招 | **所有用户输入输出前严格转义（前端框架默认开启）** + Cookie 加上 **`HttpOnly`** 禁止 JS 读取 |
| **5. CSRF（跨站请求伪造）** | 你刚登录网银没退出，点进黑客钓鱼页，钓鱼页偷偷利用浏览器会自动带 Cookie 的特性替你发转账请求 | Cookie 设置 **`SameSite=Lax/Strict`** + 敏感接口校验 **CSRF Token** 或改用 Header 传 Bearer Token |

## 8.2 防火墙（安全组）与 VPN 大白话

1. **防火墙 / 云服务器安全组（小区保安白名单）**：
   - 本质就是一套**按 IP、端口、协议放行或拦截的规则表**（Linux 底层常见 `iptables` / `nftables`）。
   - **生产铁律（最小权限原则）**：公网只开放 `80 / 443` 端口给 Web 入口（Nginx），`22`（SSH）只对自己的固定 IP（`/32`）开放，**数据库 `3306` / Redis `6379` 绝对禁止暴露到 `0.0.0.0/0` 公网！**
2. **VPN（虚拟专用网络，加密地下专属隧道）**：
   - 在家办公想连公司内网的数据库或 GitLab 怎么办？VPN 会在你的电脑和公司网关之间挖一条**加密虚拟隧道**，把你的数据包整包加密穿过去，让你在家里就像插着公司办公室网线一样安全访问内网资源。

## 8.3 抓包实战：日志看不出问题时，直接看原始数据包！

当客户端说“我明明发了请求”而服务器说“我压根没收到”时，**抓包是唯一不会说谎的铁证**。

### 1. 服务器端终端神器：`tcpdump` 5 条保命命令

```bash
# 1. 抓 8000 端口的所有流量（-i any 监听所有网卡，-nn 不反查域名更快）
sudo tcpdump -i any port 8000 -nn

# 2. 只抓和某台指定服务器 IP 的通信
sudo tcpdump -i any host 10.0.1.25 -nn

# 3. 排查连不上/超时：只抓 TCP 握手（SYN）和断开（FIN/RST）包
sudo tcpdump -i any 'tcp[tcpflags] & (tcp-syn|tcp-fin|tcp-rst) != 0' -nn

# 4. 排查 DNS 解析失败：抓 53 端口 DNS 查询
sudo tcpdump -i any port 53 -nn

# 5. 把抓到的包存成 .pcap 文件，拖回自己电脑用 Wireshark 图形化慢慢分析！
sudo tcpdump -i any port 8000 -w capture.pcap
```

### 2. 桌面图形化神器：Wireshark 高频过滤语法

打开 `.pcap` 文件后，在顶部过滤栏直接输入以下表达式秒筛目标包：
- `http` / `dns` / `tls`：只看指定协议；
- `ip.addr == 192.168.1.10`：只看和某个 IP 相关的流量；
- `tcp.port == 8000`：只看 8000 端口；
- `tcp.analysis.retransmission`：**一键揪出网络里的丢包重传！**（排查接口莫名卡顿神技）

## 8.4 透视底层：10 行 Python Socket 看懂网络编程本质

不管你用的是 `httpx`、`FastAPI`、`OpenAI SDK` 还是浏览器，在操作系统底层调用的都是同一套接口——**Socket（套接字，可以理解成操作系统提供的“网络插口”）**：

```python
import socket

# 1. 创建一个 IPv4 (AF_INET) + TCP (SOCK_STREAM) 插口
sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
sock.settimeout(5)

# 2. 发起 TCP 三次握手，连到 example.com 的 80 端口
sock.connect(("example.com", 80))

# 3. 亲手发出一封最原始的 HTTP/1.1 纯文本请求！
sock.sendall(b"GET / HTTP/1.1\r\nHost: example.com\r\nConnection: close\r\n\r\n")

# 4. 读取服务器返回的前 500 字节原始响应并关闭连接
print(sock.recv(500).decode("utf-8", errors="ignore"))
sock.close()
```

看，去掉所有华丽框架的外壳，互联网通信的本质就这么朴素清晰：**建 Socket → 连 IP:端口 → 按协议发字节 → 收字节 → 关连接！**

## 本章互动通关自测

<StageQuiz stage="net-8" />
