export interface NetPythonPreset {
  title: string;
  code: string;
}

export const NET_PYTHON_PRESETS: Record<string, NetPythonPreset> = {
  "net-ch01-delay": {
    title: "动手试跑 01：4 种时延、时延带宽积与分组交换耗时计算器",
    code: `# 第 1 章实验：算清带宽、时延与分组交换的真实耗时
# 场景：把一个 10 MB 的文件，通过 100 Mbps 宽带发到 2000 km 外的北京机房

file_size_MB = 10
bandwidth_Mbps = 100           # 运营商标称 100 兆宽带 (bit/s)
distance_km = 2000             # 传输距离 2000 公里
signal_speed_km_s = 200_000    # 光纤中光速约为 2×10^5 km/s

# 1. 单位换算：1 Byte = 8 bits
file_bits = file_size_MB * 8 * 1_000_000
bandwidth_bps = bandwidth_Mbps * 1_000_000

# 2. 发送时延（推上高速耗时） vs 传播时延（在光纤里飞的耗时）
tx_delay_ms = (file_bits / bandwidth_bps) * 1000
prop_delay_ms = (distance_km / signal_speed_km_s) * 1000
rtt_ms = prop_delay_ms * 2  # 往返时延 RTT

# 3. 时延带宽积 = 传播时延 × 带宽（这条光纤里同一瞬间能“装”多少数据）
bdp_bits = (prop_delay_ms / 1000) * bandwidth_bps
bdp_KB = bdp_bits / 8 / 1024

print("=== 1. 单跳时延与带宽拆解 ===")
print(f"理论最大下载速度：{bandwidth_Mbps / 8:.2f} MB/s")
print(f"发送时延（把 10MB 推上网线）：{tx_delay_ms:.1f} ms")
print(f"传播时延（光跑 2000km）：     {prop_delay_ms:.1f} ms（往返 RTT ≈ {rtt_ms:.1f} ms）")
print(f"时延带宽积（光纤管道容量）：   {bdp_KB:.1f} KB")

# 4. 对比：报文交换（整块转发） vs 分组交换（拆成小包流水线转发，经过 3 跳链路）
hops = 3
total_data_kb = 1000   # 1000 KB
link_rate_kbps = 1000  # 每跳 1000 KB/s

def calc_transfer_ms(chunk_kb: int) -> float:
    chunks = total_data_kb // chunk_kb
    # 流水线公式：(包数量 + 跳数 - 1) × 单包单跳发送时间
    per_chunk_ms = (chunk_kb / link_rate_kbps) * 1000
    return (chunks + hops - 1) * per_chunk_ms

print("\\n=== 2. 经过 3 跳路由器：整包转发 vs 分组流水线 ===")
print(f"报文交换（1 个 1000KB 大包）：{calc_transfer_ms(1000):.0f} ms")
print(f"分组交换（拆成 10 个 100KB）：{calc_transfer_ms(100):.0f} ms")
print(f"分组交换（拆成 100 个 10KB）：{calc_transfer_ms(10):.0f} ms  <-- 流水线并发快了近 3 倍！")
`,
  },

  "net-ch02-shannon": {
    title: "动手试跑 02：奈奎斯特/香农极限速率、曼彻斯特编码与 CDMA 解码",
    code: `import math

# 1. 香农定理：C = W * log2(1 + S/N)
# 常见信噪比用分贝 dB 表示：SNR_dB = 10 * log10(S/N) -> S/N = 10^(dB/10)
W_hz = 20_000_000   # Wi-Fi 常见 20 MHz 信道带宽
snr_db = 30         # 信号很强：30 dB（信噪比 1000:1）
snr_linear = 10 ** (snr_db / 10)
shannon_mbps = (W_hz * math.log2(1 + snr_linear)) / 1_000_000

print("=== 1. 香农定理极限速率 ===")
print(f"带宽 {W_hz/1e6:.0f} MHz, 信噪比 {snr_db} dB (S/N={snr_linear:.0f})")
print(f"理论极限速率 C = {shannon_mbps:.2f} Mbps")

# 2. 奈奎斯特定理（无噪声）：C = 2 * W * log2(V)，V 是码元离散电平数
for V in [2, 4, 16, 256]:
    nyquist_mbps = (2 * W_hz * math.log2(V)) / 1_000_000
    print(f"  无噪奈奎斯特（{V:>3}-QAM，每码元 {int(math.log2(V))} bit）：{nyquist_mbps:.1f} Mbps")

# 3. 曼彻斯特编码（IEEE 802.3 约定：0 = 高->低 'HL', 1 = 低->高 'LH'）
bits = "1011001"
manchester = [("LH" if b == "1" else "HL") for b in bits]
print(f"\\n=== 2. 曼彻斯特编码（自带时钟跳变）===")
print(f"原始比特：{bits}")
print(f"编码波形：{' | '.join(manchester)}")

# 4. 码分复用 CDMA：两个正交码片同时叠加在空中传输，接收方用内积无损分离！
code_A = [ 1,  1, -1, -1]  # 站点 A 的码片序列
code_B = [ 1, -1,  1, -1]  # 站点 B 的码片序列（与 A 正交：内积为 0）

# 假设 A 发送比特 1 (+code_A)，B 发送比特 0 (-code_B)
signal_air = [a - b for a, b in zip(code_A, code_B)]

def decode_cdma(received, chip):
    dot = sum(r * c for r, c in zip(received, chip)) / len(chip)
    return 1 if dot > 0 else (0 if dot < 0 else None)

print("\\n=== 3. CDMA 码分复用叠加与分离 ===")
print(f"空中叠加后的混合信号：{signal_air}")
print(f"用 A 码片内积解码出 A 发了：{decode_cdma(signal_air, code_A)}（预期 1）")
print(f"用 B 码片内积解码出 B 发了：{decode_cdma(signal_air, code_B)}（预期 0）")
`,
  },

  "net-ch03-crc": {
    title: "动手试跑 03：零比特填充、CRC 模 2 校验与交换机 MAC 自学习",
    code: `# 1. 透明传输：零比特填充（逢 5 个连续 '1' 插一个 '0'，避免撞上帧定界符 01111110）
def bit_stuff(bits: str) -> str:
    return bits.replace("11111", "111110")

def bit_unstuff(bits: str) -> str:
    return bits.replace("111110", "11111")

raw_bits = "011111101111100"
stuffed = bit_stuff(raw_bits)
print("=== 1. 零比特填充（透明传输）===")
print(f"原始正文：{raw_bits}")
print(f"填充后：  {stuffed}  <-- 不会出现 6 个连续 1")
print(f"还原后：  {bit_unstuff(stuffed)}  (一致={bit_unstuff(stuffed) == raw_bits})")

# 2. CRC 循环冗余校验（按位异或模 2 除法）
def crc_remainder(data_bits: str, poly: str) -> str:
    padded = list(data_bits + "0" * (len(poly) - 1))
    for i in range(len(data_bits)):
        if padded[i] == "1":
            for j in range(len(poly)):
                padded[i + j] = "0" if padded[i + j] == poly[j] else "1"
    return "".join(padded[-(len(poly) - 1):])

data = "101001"
poly = "1101"  # 生成多项式 x^3 + x^2 + 1
fcs = crc_remainder(data, poly)
frame = data + fcs

print("\\n=== 2. CRC 循环冗余校验（模 2 除法）===")
print(f"原始数据：{data}，生成多项式：{poly}")
print(f"算出的 FCS 余数：{fcs} -> 实际发送帧：{frame}")
print(f"正常接收校验余数：{crc_remainder(frame, poly)}（全 0 表示无差错！）")

# 故意把第 3 位翻转（模拟雷电电磁干扰）
corrupted = frame[:2] + ("0" if frame[2] == "1" else "1") + frame[3:]
print(f"第 3 位翻车后帧：{corrupted} -> 校验余数：{crc_remainder(corrupted, poly)}（非 0，立刻丢弃！）")

# 3. 二层交换机自学习算法模拟
mac_table = {}
def switch_forward(in_port: int, src_mac: str, dst_mac: str):
    mac_table[src_mac] = in_port
    if dst_mac in mac_table:
        out = mac_table[dst_mac]
        action = f"精确单播 -> 仅从 {out} 号口转发" if out != in_port else "同口过滤丢弃"
    else:
        action = f"未知目的 MAC -> 向除 {in_port} 号口外的所有端口泛洪(Flood)"
    print(f"  收到 [{src_mac} -> {dst_mac}] @口{in_port} | {action} | 当前表: {mac_table}")

print("\\n=== 3. 交换机自学习全过程 ===")
switch_forward(1, "AA", "BB")
switch_forward(2, "BB", "AA")
switch_forward(3, "CC", "AA")
`,
  },

  "net-ch04-cidr": {
    title: "动手试跑 04：IPv4 二进制、CIDR 子网划分与最长前缀匹配引擎",
    code: `import ipaddress

# 1. IPv4 点分十进制 <-> 32 位二进制
ip = "192.168.10.25"
bin_str = ".".join(f"{int(x):08b}" for x in ip.split("."))
print(f"=== 1. IPv4 二进制透视 ===\\n{ip} ===> {bin_str}\\n")

# 2. VLSM 变长子网划分：把 192.168.1.0/24 切分成 4 个 /26 子网（每网 62 台主机）
parent = ipaddress.ip_network("192.168.1.0/24")
print("=== 2. 把 192.168.1.0/24 切成 4 个 /26 子网 ===")
for idx, sub in enumerate(parent.subnets(new_prefix=26), 1):
    hosts = list(sub.hosts())
    print(f"  部门 {idx}: {str(sub):<16} | 掩码 {sub.netmask} | 可用 {hosts[0]} ~ {hosts[-1]} ({len(hosts)}台)")

# 3. 路由器核心法则：最长前缀匹配（Longest Prefix Matching）
routing_table = [
    ("0.0.0.0/0",        "默认出口 -> 电信宽带网关"),
    ("10.0.0.0/8",       "公司内网核心路由器"),
    ("10.20.0.0/16",     "研发部汇聚交换机"),
    ("10.20.30.0/24",    "AI 实验室专线"),
    ("10.20.30.128/25",  "GPU 集群直连口"),
]

def route_lookup(dst_ip: str):
    addr = ipaddress.ip_address(dst_ip)
    matches = []
    for prefix, next_hop in routing_table:
        net = ipaddress.ip_network(prefix)
        if addr in net:
            matches.append((net.prefixlen, prefix, next_hop))
    # 按前缀长度从大到小排序，取最精确的一条！
    matches.sort(reverse=True)
    best = matches[0]
    print(f"  查 {dst_ip:<15} | 命中 {len(matches)} 条 | 最长匹配 /{best[0]} ({best[1]}) -> {best[2]}")

print("\\n=== 3. 路由器最长前缀匹配测试 ===")
for target in ["10.20.30.200", "10.20.30.5", "10.20.99.1", "8.8.8.8"]:
    route_lookup(target)
`,
  },

  "net-ch05-routing": {
    title: "动手试跑 05：IP 数据报 MTU 分片计算 + OSPF Dijkstra 最短路径路由",
    code: `import heapq

# 1. IP 数据报自动分片计算器（408 考研与排障超高频！）
def ip_fragment(total_len: int, header_len: int = 20, mtu: int = 1500):
    payload_len = total_len - header_len
    # 每片数据载荷必须是 8 字节的整数倍（因为片偏移以 8B 为单位！）
    max_data_per_frag = ((mtu - header_len) // 8) * 8
    frags = []
    offset_bytes = 0
    while offset_bytes < payload_len:
        chunk = min(max_data_per_frag, payload_len - offset_bytes)
        mf = 1 if (offset_bytes + chunk) < payload_len else 0
        frags.append({
            "片总长度": header_len + chunk,
            "数据长度": chunk,
            "MF(还有后续片)": mf,
            "片偏移(8B单位)": offset_bytes // 8,
        })
        offset_bytes += chunk
    return frags

print("=== 1. 3820 字节 IP 大包过 MTU=1500 以太网分片结果 ===")
for i, f in enumerate(ip_fragment(total_len=3820, header_len=20, mtu=1500), 1):
    print(f"  第 {i} 片: {f}")

# 2. OSPF 链路状态路由：用 Dijkstra 算出路由器 A 到全网的最短路径与下一跳
graph = {
    "A": [("B", 2), ("C", 5)],
    "B": [("A", 2), ("C", 2), ("D", 7)],
    "C": [("A", 5), ("B", 2), ("D", 1), ("E", 4)],
    "D": [("B", 7), ("C", 1), ("E", 1)],
    "E": [("C", 4), ("D", 1)],
}

def ospf_dijkstra(start: str):
    dist = {node: float("inf") for node in graph}
    prev = {}
    dist[start] = 0
    pq = [(0, start)]
    while pq:
        d, u = heapq.heappop(pq)
        if d > dist[u]:
            continue
        for v, w in graph[u]:
            if d + w < dist[v]:
                dist[v] = d + w
                prev[v] = u
                heapq.heappush(pq, (dist[v], v))
    return dist, prev

dist, prev = ospf_dijkstra("A")
print("\\n=== 2. OSPF Dijkstra 生成路由器 A 的转发表 ===")
for dst in sorted(graph):
    if dst == "A":
        continue
    # 回溯路径找第一跳（Next Hop）
    path = [dst]
    while path[-1] != "A":
        path.append(prev[path[-1]])
    path.reverse()
    print(f"  目的 {dst} | 最短代价 {dist[dst]} | 下一跳 {path[1]} | 完整路径 {' -> '.join(path)}")
`,
  },

  "net-ch06-udp-rdt": {
    title: "动手试跑 06：UDP 16 位反码检验和 + 停等 vs 滑动窗口信道利用率",
    code: `# 1. 真实实现 UDP / IP 通用的 16 位二进制反码求和检验和（Internet Checksum）
def internet_checksum(data: bytes) -> int:
    if len(data) % 2 == 1:
        data += b"\\x00"  # 奇数字节补 0
    total = 0
    for i in range(0, len(data), 2):
        word = (data[i] << 8) + data[i + 1]
        total += word
        # 高于 16 位的进位回卷加到低位（循环进位）
        total = (total & 0xFFFF) + (total >> 16)
    return (~total) & 0xFFFF  # 按位取反

msg = b"Hello UDP!"
csum = internet_checksum(msg)
print("=== 1. UDP 16 位反码检验和 ===")
print(f"原文：{msg} -> 计算出 Checksum = 0x{csum:04X}")
# 接收方把原文 + 检验和拼在一起再算一次，结果必为 0x0000！
verify = internet_checksum(msg + csum.to_bytes(2, "big"))
print(f"接收方校验结果：0x{verify:04X}（0x0000 代表数据完好！）")

# 2. 为什么必须用滑动窗口？对比停等协议 vs 流水线滑动窗口的信道利用率
# 假设每帧 1000 字节 (8000 bit)，带宽 100 Mbps，往返时间 RTT = 30 ms
frame_bits = 8000
bandwidth_bps = 100_000_000
rtt_s = 0.030
t_trans = frame_bits / bandwidth_bps  # 单帧发送时延 = 0.08 ms

print("\\n=== 2. 停等协议 vs 滑动窗口（100Mbps, RTT=30ms）===")
for W in [1, 10, 100, 376]:
    util = min(1.0, (W * t_trans) / (t_trans + rtt_s))
    role = "停等协议 (W=1)" if W == 1 else f"滑动窗口 (W={W})"
    print(f"  {role:<18} | 信道利用率 = {util * 100:6.2f}% | 实际吞吐 ≈ {util * 100:5.1f} Mbps")
`,
  },

  "net-ch07-tcp-rto": {
    title: "动手试跑 07：TCP 握手挥手序号推演 + Jacobson RTO 超时重传计算",
    code: `# 1. 模拟 TCP 三次握手 + 数据传输 + 四次挥手的 seq / ack 严格变化
c_seq, s_seq = 100, 300
print("=== 1. TCP 序号与确认号全流程自动推演 ===")
print(f"[握手①] C -> S: SYN=1, seq={c_seq}")
c_seq += 1  # SYN 消耗 1 个序号
print(f"[握手②] S -> C: SYN=1, ACK=1, seq={s_seq}, ack={c_seq}")
s_seq += 1  # SYN 消耗 1 个序号
print(f"[握手③] C -> S: ACK=1, seq={c_seq}, ack={s_seq}  --> 连接 ESTABLISHED！")

payload = b"GET /index.html HTTP/1.1"
print(f"[传数据] C -> S: PSH=1, ACK=1, seq={c_seq}, len={len(payload)}")
c_seq += len(payload)
print(f"[确认包] S -> C: ACK=1, seq={s_seq}, ack={c_seq}")

print(f"[挥手①] C -> S: FIN=1, ACK=1, seq={c_seq}, ack={s_seq}")
c_seq += 1  # FIN 消耗 1 个序号
print(f"[挥手②] S -> C: ACK=1, seq={s_seq}, ack={c_seq}  (S 进入 CLOSE_WAIT)")
print(f"[挥手③] S -> C: FIN=1, ACK=1, seq={s_seq}, ack={c_seq}")
s_seq += 1
print(f"[挥手④] C -> S: ACK=1, seq={c_seq}, ack={s_seq}  (C 进入 TIME_WAIT 等 2MSL)")

# 2. TCP 动态超时重传时间 RTO 计算（RFC 6298 / Jacobson 算法）
# SRTT = (1-a)*SRTT + a*SampleRTT, RTTVAR = (1-b)*RTTVAR + b*|SRTT-SampleRTT|
# RTO = SRTT + 4 * RTTVAR
samples_ms = [40, 42, 38, 95, 45, 41]  # 第 4 次突然抖动到 95ms！
alpha, beta = 0.125, 0.25
srtt = samples_ms[0]
rttvar = samples_ms[0] / 2

print("\\n=== 2. TCP 动态 RTO 超时闹钟自适应演化 ===")
for idx, rtt in enumerate(samples_ms, 1):
    if idx > 1:
        rttvar = (1 - beta) * rttvar + beta * abs(srtt - rtt)
        srtt = (1 - alpha) * srtt + alpha * rtt
    rto = srtt + 4 * rttvar
    print(f"  第 {idx} 轮 | 实测 RTT={rtt:>2}ms -> 平滑 SRTT={srtt:5.1f}ms | 波动 RTTVAR={rttvar:4.1f}ms | 闹钟 RTO={rto:5.1f}ms")
`,
  },

  "net-ch08-congestion": {
    title: "动手试跑 08：TCP 拥塞控制 cwnd 演化 + 长度前缀解决粘包/拆包",
    code: `import struct

# 1. 模拟 TCP Reno 拥塞控制（慢启动 -> 拥塞避免 -> 3冗余ACK快恢复 -> 超时归1）
cwnd = 1.0
ssthresh = 16.0
events = {6: "3dup_ack", 11: "timeout"}  # 第 6 轮轻度丢包，第 11 轮严重超时

print("=== 1. TCP Reno 拥塞窗口 cwnd 逐轮变化 ===")
for rtt in range(1, 16):
    ev = events.get(rtt)
    if ev == "3dup_ack":
        ssthresh = max(2.0, cwnd / 2)
        cwnd = ssthresh  # 快恢复：直接减半，不归 1
        phase = "🚨 3个冗余ACK -> 快重传 & 快恢复(减半)"
    elif ev == "timeout":
        ssthresh = max(2.0, cwnd / 2)
        cwnd = 1.0       # 超时：重度堵车，打回 1 重新慢启动
        phase = "💥 超时重传 -> cwnd 归 1，重回慢启动"
    else:
        if cwnd < ssthresh:
            phase = "慢启动 (指数翻倍)"
            cwnd = min(cwnd * 2, ssthresh) if rtt > 1 else 1.0
        else:
            phase = "拥塞避免 (线性 +1)"
            cwnd += 1.0
    bar = "█" * int(cwnd)
    print(f"  RTT {rtt:>2} | cwnd={cwnd:4.1f} | ssthresh={ssthresh:4.1f} | {bar:<18} {phase}")

# 2. 工业界最常用防粘包/拆包方案：4 字节大端长度头 + 消息体（Length-Prefixed）
def pack_msg(text: str) -> bytes:
    body = text.encode("utf-8")
    return struct.pack(">I", len(body)) + body

# 模拟发送方连发 2 条消息，但在 TCP 字节流里被粘成一坨，又在奇怪位置被拆成两段！
wire = pack_msg("你好TCP") + pack_msg("我是第二条完整消息")
chunks_from_tcp = [wire[:5], wire[5:16], wire[16:]]  # 故意乱切！

buf = bytearray()
decoded = []
for c in chunks_from_tcp:
    buf.extend(c)
    while len(buf) >= 4:
        body_len = struct.unpack(">I", buf[:4])[0]
        if len(buf) < 4 + body_len:
            break  # 半包：数据还没收齐，继续等下一段
        decoded.append(buf[4:4 + body_len].decode("utf-8"))
        del buf[:4 + body_len]

print("\\n=== 2. 长度前缀协议无损解开 TCP 粘包/半包 ===")
print("收到 3 个零碎 TCP 字节片 -> 精准还原出消息：", decoded)
`,
  },

  "net-ch09-dns": {
    title: "动手试跑 09：模拟 DNS 迭代解析 + TTL 缓存命中实验",
    code: `# 模拟一个迷你 DNS 解析器：本地缓存 -> 根服务器 -> 顶级域(.com) -> 权威服务器
DNS_SERVERS = {
    "ROOT":   {".com": "TLD_COM", ".cn": "TLD_CN"},
    "TLD_COM": {"openai.com": "AUTH_OPENAI", "github.com": "AUTH_GITHUB"},
    "AUTH_OPENAI": {"api.openai.com": ("104.18.7.192", 60)},   # (IP, TTL秒)
    "AUTH_GITHUB": {"github.com": ("140.82.114.4", 120)},
}

local_cache = {}  # {domain: (ip, expire_time)}

def resolve_dns(domain: str, now_sec: int):
    print(f"\\n🔍 [t={now_sec}s] 浏览器请求解析：{domain}")
    # 1. 先查本地 DNS 缓存
    if domain in local_cache:
        ip, exp = local_cache[domain]
        if now_sec < exp:
            print(f"  ⚡ 命中本地缓存！剩余 TTL={exp - now_sec}s -> 直接返回 {ip}（耗时 1ms）")
            return ip
        print("  ⏰ 本地缓存已过期，重新发起迭代查询...")

    # 2. 没命中：本地 DNS 帮客户端逐级迭代查询
    tld = "." + domain.split(".")[-1]
    root_domain = ".".join(domain.split(".")[-2:])

    tld_ns = DNS_SERVERS["ROOT"].get(tld)
    print(f"  ① 问根服务器(.) -> 推荐去找顶级域服务器 {tld_ns}")
    auth_ns = DNS_SERVERS[tld_ns].get(root_domain)
    print(f"  ② 问 {tld_ns} -> 推荐去找权威服务器 {auth_ns}")
    ip, ttl = DNS_SERVERS[auth_ns][domain]
    print(f"  ③ 问 {auth_ns} -> 拿到最终 A 记录：{ip}（TTL={ttl}s），写入本地缓存！")
    local_cache[domain] = (ip, now_sec + ttl)
    return ip

resolve_dns("api.openai.com", now_sec=0)    # 冷启动：3 轮迭代
resolve_dns("api.openai.com", now_sec=25)   # 25秒后：命中缓存
resolve_dns("api.openai.com", now_sec=70)   # 70秒后：TTL=60过期，重查
`,
  },

  "net-ch10-http-jwt": {
    title: "动手试跑 10：HTTP 协商缓存 ETag + SSE 解析 + JWT 签名校验",
    code: `import base64
import hashlib
import hmac
import json

# 1. 模拟 HTTP 协商缓存（ETag / 304 Not Modified）
server_doc = '{"version": 2, "notice": "计算机网络全套更新完毕！"}'
server_etag = '"' + hashlib.md5(server_doc.encode()).hexdigest()[:8] + '"'

for client_etag in ['"old_0000"', server_etag]:
    if client_etag == server_etag:
        print(f"请求带 If-None-Match={client_etag} -> ✅ 返回 304 Not Modified（省下全部流量！）")
    else:
        print(f"请求带 If-None-Match={client_etag} -> 📦 返回 200 OK + 新 ETag={server_etag}")

# 2. 亲手签发并验签一个标准 JWT（Header.Payload.Signature）
def b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()

secret = b"my-super-secret-key"
header = b64url(json.dumps({"alg": "HS256", "typ": "JWT"}).encode())
payload = b64url(json.dumps({"uid": 10086, "role": "student"}).encode())
sig = b64url(hmac.new(secret, f"{header}.{payload}".encode(), hashlib.sha256).digest())
jwt_token = f"{header}.{payload}.{sig}"

print(f"\\n=== 2. 签发标准 JWT ===\\n{jwt_token}")

def verify_jwt(token: str, key: bytes) -> bool:
    h, p, s = token.split(".")
    expected = b64url(hmac.new(key, f"{h}.{p}".encode(), hashlib.sha256).digest())
    return hmac.compare_digest(s, expected)

# 模拟黑客试图把 Payload 里的 student 改成 admin，但不知道密钥
fake_payload = b64url(json.dumps({"uid": 10086, "role": "admin"}).encode())
tampered = f"{header}.{fake_payload}.{sig}"
print(f"原版 JWT 验签：{verify_jwt(jwt_token, secret)}（放行）")
print(f"篡改 role=admin 后验签：{verify_jwt(tampered, secret)}（🛡️ 验签失败，秒拒！）")
`,
  },

  "net-ch11-crypto": {
    title: "动手试跑 11：Diffie-Hellman 密钥交换 + SHA-256 防篡改演示",
    code: `import hashlib

# 1. Diffie-Hellman 密钥交换（TLS 握手的核心数学魔法！）
# 即使黑客在公网上全程窃听 p, g, A, B，也几乎无法反推出共享会话密钥 K！
p = 23  # 公开大素数（真实场景是 2048 位以上）
g = 5   # 公开底数（原根）

a_private = 6   # 客户端私钥（绝不外传）
b_private = 15  # 服务器私钥（绝不外传）

A_public = pow(g, a_private, p)  # 客户端发给服务器
B_public = pow(g, b_private, p)  # 服务器发给客户端

# 双方各自用“对方的公钥 + 自己的私钥”独立算出完全一致的对称会话密钥！
client_shared = pow(B_public, a_private, p)
server_shared = pow(A_public, b_private, p)

print("=== 1. Diffie-Hellman 公网安全协商密钥 ===")
print(f"公网明文可见：p={p}, g={g}, A_pub={A_public}, B_pub={B_public}")
print(f"客户端本地算出共享密钥：{client_shared}")
print(f"服务器本地算出共享密钥：{server_shared}")
print(f"密钥完全一致？{client_shared == server_shared}（全程从未在网上传输过密钥本身！）")

# 2. SHA-256 雪崩效应：哪怕只改 1 个标点，摘要彻底面目全非
m1 = "转账给张三：100元"
m2 = "转账给张三：1000元"
h1 = hashlib.sha256(m1.encode()).hexdigest()
h2 = hashlib.sha256(m2.encode()).hexdigest()
print("\\n=== 2. SHA-256 完整性防篡改（雪崩效应）===")
print(f"原文1：{m1}\\n  SHA-256: {h1}")
print(f"原文2：{m2}\\n  SHA-256: {h2}")
`,
  },

  "net-ch12-lb-cors": {
    title: "动手试跑 12：Nginx 负载均衡策略模拟 + CORS 跨域预检决策器",
    code: `import hashlib

# 1. 模拟 Nginx 3 种经典反向代理负载均衡算法
backends = [("10.0.0.1:8000", 3), ("10.0.0.2:8000", 1), ("10.0.0.3:8000", 1)]

# 加权轮询序列（权重 3:1:1）
weighted_pool = [host for host, w in backends for _ in range(w)]
print("=== 1. Nginx 加权轮询（3:1:1）分发 6 次请求 ===")
for req_id in range(6):
    print(f"  请求 #{req_id + 1} -> {weighted_pool[req_id % len(weighted_pool)]}")

# IP Hash（保证同一用户总是打到同一台后端，解决有状态 Session 问题）
print("\\n=== 2. Nginx IP Hash 会话粘滞 ===")
for client_ip in ["203.0.113.10", "203.0.113.99", "203.0.113.10"]:
    idx = int(hashlib.md5(client_ip.encode()).hexdigest(), 16) % len(backends)
    print(f"  来自 {client_ip:<13} -> 固定路由至 {backends[idx][0]}")

# 2. 浏览器 CORS 跨域与预检请求（OPTIONS）判断器
def check_cors(page_origin: str, api_origin: str, method: str, headers: list[str]) -> str:
    if page_origin == api_origin:
        return "✅ 同源请求：直接放行，无需 CORS"
    simple_methods = {"GET", "HEAD", "POST"}
    simple_headers = {"accept", "content-type", "accept-language"}
    is_simple = method.upper() in simple_methods and all(h.lower() in simple_headers for h in headers)
    if is_simple:
        return "🟡 跨域简单请求：直接发请求，浏览器检查响应头 Access-Control-Allow-Origin"
    return "🔴 跨域复杂请求：必须先发 OPTIONS 预检请求！服务端需放行 Method 与自定义 Header"

print("\\n=== 3. 浏览器 CORS 跨域预检诊断 ===")
cases = [
    ("https://app.com", "https://app.com", "POST", ["Content-Type"]),
    ("http://localhost:5173", "http://localhost:8000", "GET", []),
    ("http://localhost:5173", "http://localhost:8000", "POST", ["Authorization", "Content-Type"]),
]
for p, a, m, h in cases:
    print(f"  {p} -> {a} [{m} {h}]\\n    => {check_cors(p, a, m, h)}")
`,
  },
};
