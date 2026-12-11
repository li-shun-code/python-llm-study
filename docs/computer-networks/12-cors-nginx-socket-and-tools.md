---
title: 第 12 章：工程实战——CORS、Nginx、Linux 收发包与排障工具箱
order: 12
---

# 第 12 章：工程实战——CORS、Nginx、Linux 收发包与排障工具箱

> **本章学习目标**
> 1. 彻底攻克前后端联调头号拦路虎：**同源策略与 CORS 跨域（简单请求 vs `OPTIONS` 预检请求）**。
> 2. 分清**正向代理 vs 反向代理**，掌握 **Nginx 4 大负载均衡算法**与 **AI 流式输出（SSE）防缓冲黄金配置**。
> 3. 宏观理解 **Linux 内核收发网络包路径**（网卡 → RingBuffer → 软中断 → 协议栈）与高并发 **`epoll` I/O 多路复用**。
> 4. 收藏一份**工程师线上排障命令全家桶**（`ping` / `traceroute` / `dig` / `curl -v` / `ss` / `lsof` / `tcpdump` / Wireshark）。

## 12.1 攻克 CORS 跨域：为什么 Postman 好好的，浏览器却报错？

**同源策略（Same-Origin Policy）**是**浏览器**独有的安全门禁：只有 **`协议 + 域名 + 端口`** 三者完全一致才算同源（`http://localhost:5173` 访问 `http://localhost:8000` 端口不同就算跨域！）。注意：**跨域请求其实已经发到服务器并拿到响应了，是浏览器在最后一步拦截了响应结果不让前端 JS 读！**

### 简单请求 vs 非简单请求（为什么会多出一个 `OPTIONS` 请求？）
- **简单请求**（`GET / HEAD / POST` 且无自定义请求头）：浏览器直接发出请求，只要后端响应头带了 `Access-Control-Allow-Origin: http://localhost:5173`（或 `*`），浏览器就放行！
- **非简单请求**（如 `PUT/DELETE`、`Content-Type: application/json`，或带了 `Authorization` 头）：浏览器会**先自动发一个 `OPTIONS` 预检请求**探路问服务器：“允许我跨域带 `Authorization` 发 JSON 吗？”后端必须返回 `Access-Control-Allow-Methods` 和 `Access-Control-Allow-Headers` 批准，浏览器才会发真正的业务请求！

## 12.2 正向代理 vs Nginx 反向代理与负载均衡

- **正向代理（代理客户端，藏住你是谁）**：浏览器把请求交给代理服务器，由代理替你访问外网（如公司内网统一出口代理、科学上网代理）。
- **反向代理（代理服务端，藏住后端有几台机器）**：客户端只知道 **Nginx 总前台**的域名和 443 端口，Nginx 负责 **TLS 终结（统一加解密）+ 限流 + 静态资源缓存 + 负载均衡分发**给内网几十台业务服务器！

### Nginx 4 种经典负载均衡策略
1. **轮询（Round Robin，默认）**：一人一次雨露均沾；
2. **加权轮询（Weighted）**：新机器配置高设权重 `3`，老机器设权重 `1`；
3. **IP Hash**：对客户端 IP 做哈希，保证同一用户永远打到同一台后端（解决传统单机 Session 粘滞）；
4. **最少连接（`least_conn`）**：哪个后端当前正在处理的请求最少就派给谁（最适合大模型接口这种单次耗时差异极大的场景！）。

```nginx
# 生产环境 Nginx 代理大模型 SSE 流式接口的「黄金配置」（缺一行都会卡成一坨吐出！）
location /v1/chat/completions {
    proxy_pass http://llm_backend;
    proxy_http_version 1.1;
    proxy_set_header Connection "";          # 保持 HTTP/1.1 长连接
    proxy_buffering off;                     # 关键！彻底关闭 Nginx 响应缓冲，逐字实时推流
    proxy_cache off;                         # 关闭缓存
    proxy_read_timeout 300s;                 # 调大超时，防止慢思考模型触发 504
}
```

### 🐍 在线动手试跑：Nginx 负载均衡策略模拟 + CORS 预检规则引擎

<PythonRunner preset="net-ch12-lb-cors" />

## 12.3 Linux 内核如何收发网络包？为什么 `epoll` 能扛百万并发？

了解底层收包路径，才能看懂线上 CPU 软中断飙高（`si` 过高）和 C10K 问题：

```mermaid
flowchart LR
    NIC["1. 网卡 NIC\nDMA 写入 RingBuffer"] --> IRQ["2. 硬中断\n通知 CPU 唤醒软中断"]
    IRQ --> SOFT["3. ksoftirqd 软中断\n从 RingBuffer 批量取包"]
    SOFT --> STACK["4. 内核协议栈\n链路层 → IP → TCP 解封"]
    STACK --> SOCK["5. Socket 接收缓冲区\n唤醒阻塞的业务进程"]
    SOCK --> APP["6. 用户态进程\nrecv() 读取数据"]
```

- **为什么早期 `select` / `poll` 扛不住上万并发连接？** 因为它们每次都要把**全部 10,000 个 Socket 数组从用户态拷贝到内核态，再 $O(n)$ 挨个轮询**谁有数据，哪怕只有 3 个连接活跃！
- **`epoll` 的核武器（Nginx / Redis / Node.js / Netty 共同基石）**：在内核用**红黑树**管理所有监听的 Socket，再维护一个**就绪双向链表**——只有真正收到数据的网卡中断回调，才会把对应 Socket 放进就绪链表！应用层 `epoll_wait()` 只拿活跃的那几个连接，时间复杂度降到 **$O(1)$**，单机轻松扛下十万甚至百万级并发连接！

## 12.4 工程师线上排障命令全家桶（直接收藏！）

排查网络故障永远记住**自底向上或自顶向下分层定位**，不要盲猜：

| 排查层级 | 必会命令 | 一句话实战用法 |
| --- | --- | --- |
| **网络连通性** | `ping -c 4 api.openai.com` | 测试 ICMP 连通性、RTT 延迟与丢包率 |
| **路由跳数定位** | `traceroute api.openai.com`（或 `mtr`） | 看包到底卡死在运营商哪一跳路由器 |
| **DNS 解析诊断** | `dig api.openai.com +trace` | 完整追踪根 → 顶级 → 权威 DNS 解析链路，一秒揪出 DNS 劫持 |
| **HTTP/TLS 透视** | `curl -v https://api.openai.com` | 打印完整 DNS、TCP 建连、TLS 证书握手与 HTTP 请求/响应头 |
| **端口与连接状态** | `ss -antp` / `lsof -i :8000` | 查看本机谁占了 8000 端口，统计 `ESTABLISHED` / `TIME_WAIT` / `CLOSE_WAIT` 数量 |
| **服务器底层抓包** | `tcpdump -i any port 443 -w out.pcap` | 在无界面的 Linux 服务器抓包保存成 `.pcap`，拖进电脑用 **Wireshark** 逐帧透视（过滤语法如 `tcp.port == 443 && ip.addr == 1.2.3.4`） |

## 本章互动通关自测

<StageQuiz stage="net-12" />
