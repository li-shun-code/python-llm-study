---
title: 01. 从零装好 Python 并跑通第一行代码
order: 1
---

# 01. 从零装好 Python 并跑通第一行代码

很多初学者学 Python 的第一道坎，并不是语法本身，而是「装了一堆版本不知道终端里跑的是哪一个」「装个包报错刷屏」「代码明明看着对，一算账就多出 `0.00000000000000004`」。

这一章不走马观花。我们会用零基础也能听懂的大白话，把 **Python 解释器的底层运行机制**、**2025-2026 现代工具链（VS Code + 虚拟环境 + `uv`）**、**变量与对象的内存心智模型**、**`Decimal` 精确计费与高级 `f-string`** 以及 **Type Hints 类型标注** 一次性讲透，最后亲手写出一个能算清多模型月度 Token 账单的命令行工具。

::: tip 零配置在线试跑（不想先装环境也可以先动手）
如果你现在用的是平板、公司受限电脑，或者只想先体验 5 分钟代码运行：
- **[Python Tutor](https://pythontutor.com/)**：强烈推荐！不仅能在线跑 Python，还能**逐行动画演示内存里变量如何指向对象**，配合本章第五节的「标签引用模型」一起看效果极佳。
- **[Programiz Python Online Compiler](https://www.programiz.com/python-programming/online-compiler/)**：免登录、打开即写即运行，适合快速验证几行语法或 `f-string` 格式。
:::

## 一、Python 到底是怎么跑起来的？（CPython 解释器原理）

我们平时说的「安装 Python」，装的其实是官方默认实现 **CPython**（用 C 语言写成的 Python 解释器）。很多人以为 Python 是「读一行、翻译一行、执行一行」的纯解释型语言，其实并不准确——CPython 内部藏着一个**先编译成字节码，再由虚拟机执行**的两阶段流水线：

```mermaid
flowchart LR
    A["源码文件 (.py)"] --> B["词法与语法分析 (生成 AST)"]
    B --> C["编译器 (生成字节码 .pyc)"]
    C --> D["Python 虚拟机 (PVM 逐条执行)"]
    D --> E["操作系统与终端输出"]
```

1. **词法与语法分析**：CPython 先把你写的 `.py` 文本拆成词法单元（Token），检查缩进和括号有没有写错，生成抽象语法树（AST）。如果这一步就出错，程序一行都不会执行，直接抛出 `SyntaxError`。
2. **编译为字节码（Bytecode）**：语法通过后，CPython 会把代码编译成一种平台无关的中间指令，称为**字节码**。当你导入（`import`）某个模块时，Python 会把字节码缓存到同级目录的 `__pycache__/模块名.cpython-312.pyc` 里，下次导入跳过编译步骤，启动更快。
3. **PVM 执行**：Python 虚拟机（Python Virtual Machine）本质上是一个庞大的 C 语言循环，逐条读取字节码并调用底层 C 函数完成运算和系统调用。

::: info 工程小常识：`__pycache__` 可以删吗？
完全可以删，下次运行会自动重新生成。也正因为它是机器生成的缓存，**永远不要把 `__pycache__/` 提交到 Git 仓库**，务必在 `.gitignore` 中忽略它。
:::

## 二、安装 Python 3.12 / 3.13 与平台避坑指南

### 1. 选哪个版本？

2025-2026 年学习和大模型开发，推荐直接安装 **Python 3.12** 或 **Python 3.13**：
- **语法与体验升级**：Python 3.12（PEP 701）彻底解除了 `f-string` 里引号嵌套、换行和注释的限制，并大幅强化了报错时的 `Did you mean ...?` 拼写提示；Python 3.13 进一步优化了交互式终端（REPL）的多行编辑与彩色报错。
- **AI 生态兼容性好**：PyTorch、FastAPI、Pydantic v2、OpenAI SDK、LangChain 等主流库对 3.12/3.13 的预编译二进制包（Wheel）支持都非常成熟。

### 2. Windows 避坑清单

1. **官网下载**：前往 [python.org/downloads](https://www.python.org/downloads/) 下载 Windows installer (64-bit)。
2. **必勾选项**：安装界面最底部的 **`Add python.exe to PATH`** 一定要勾选！漏勾会导致终端里输入 `python` 提示「不是内部或外部命令」。
3. **解除路径长度限制**：安装完成的最后一步如果出现 `Disable path length limit`，点击它，能避免后续安装深度学习依赖时因路径超过 260 字符报错。
4. **关掉 Microsoft Store 空壳别名**：Windows 自带一个指向应用商店的假 `python.exe`。打开「设置 → 应用 → 高级应用设置 → 应用执行别名」，把 `python.exe` 和 `python3.exe` 两个开关**关闭**。
5. **善用 `py` 启动器**：Windows 安装官方 Python 后会附带 `py` 启动器。多版本共存时，用 `py -0` 查看所有已装版本，用 `py -3.12` 精准启动指定版本。

### 3. macOS 避坑清单

1. **绝不要动系统自带 Python**：macOS 里的 `/usr/bin/python3` 是给系统工具或 Xcode Command Line Tools 用的，权限受限且版本老旧，不要往里面 `pip install`。
2. **推荐安装方式**：
   - **方式一（最省心，2025-2026 推荐）**：直接装后文介绍的 `uv`，一行 `uv python install 3.13` 自动下载独立、干净的 Python，完全不污染系统。
   - **方式二（传统方式）**：从官网下载 macOS `.pkg` 安装包，或通过 Homebrew 执行 `brew install python@3.12`。
3. **命令名差异**：macOS 终端默认使用 `python3` 和 `pip3`（激活虚拟环境后可以直接用 `python`）。

### 4. 验证安装是否干净

打开终端（Windows 用 PowerShell / Windows Terminal，macOS 用 Terminal），依次运行：

```bash
# macOS / Linux
python3 --version
which python3

# Windows (PowerShell)
python --version
where.exe python
```

只要能看到类似 `Python 3.12.x` 或 `Python 3.13.x`，且路径不是 WindowsApps 空壳目录，环境就过关了。

## 三、现代开发工作台：VS Code 核心配置与调试器入门

写大模型应用，不要停留在记事本或系统自带 IDLE。**VS Code** 是目前 Python 与 AI 工程最通用的免费编辑器。

### 1. 必装的 3 个插件

在 VS Code 左侧扩展市场（`Ctrl/Cmd + Shift + X`）搜索安装：
- **Python**（Microsoft 官方）：提供运行、调试、虚拟环境识别。
- **Pylance**（Microsoft 官方）：提供毫秒级代码补全、悬停文档、**Type Hints 类型错误标红**。
- **Ruff**（Astral 官方）：2025-2026 事实标准的代码检查与格式化工具（取代旧的 Flake8 + Black + isort），保存自动整理代码。

### 2. 选对解释器（90% 新手报错的源头）

很多时候你在终端装好了包，VS Code 里 `import` 却报红线，原因几乎都是 **VS Code 选错了 Python 解释器**。
- 按下 `Ctrl + Shift + P`（macOS 为 `Cmd + Shift + P`）打开命令面板。
- 输入 `Python: Select Interpreter`，选择当前项目下的 `.venv` 虚拟环境。
- 确认窗口右下角状态栏显示的是 `Python 3.12.x ('.venv': venv)`。

### 3. 告别 `print` 盲猜：5 分钟上手调试器（Debugger）

遇到变量值不对时，到处加 `print()` 既低效又容易忘删。学会用断点调试是工程入门的分水岭：
1. **打断点（Breakpoint）**：在代码行号左侧空白处点一下，出现一个**小红点**，程序运行到这一行之前会自动暂停。
2. **启动调试**：按 `F5`（选择 `Python File`），程序停在小红点处。
3. **控制执行流**：
   - `F10`（单步跳过 Step Over）：执行当前行，停在下一行。
   - `F11`（单步进入 Step Into）：如果当前行调用了函数，钻进函数内部逐行看。
   - `F5`（继续 Continue）：一路跑到下一个断点。
4. **观察状态**：左侧面板的 **Variables（变量）** 会实时列出当前所有局部/全局变量的值和类型；**Watch（监视）** 可以输入任意表达式（比如 `len(prompt)` 或 `cost > 10`），每走一步自动重新计算。

## 四、虚拟环境底层原理与工具链：`venv/pip` vs `uv`

### 1. 为什么必须用虚拟环境？

假设项目 A 依赖 `pydantic==1.10`，项目 B（新版 Agent 框架）要求 `pydantic>=2.9`。如果全装在全局 Python 里，后装的会把先装的覆盖掉，导致老项目瞬间崩溃。

**虚拟环境（Virtual Environment）** 不是什么沉重的虚拟机，它的底层原理非常朴素：
1. 在项目根目录创建一个 `.venv/` 文件夹，里面放一份指向基础 Python 的轻量软链接/启动器、一个配置文件 `pyvenv.cfg` 以及独立的 `site-packages/` 依赖目录。
2. 当你「激活」虚拟环境时，激活脚本本质上只做了一件事：**把 `.venv/bin`（Windows 为 `.venv\Scripts`）插到环境变量 `PATH` 的最前面**。
3. 之后你在终端敲 `python`，操作系统按 `PATH` 顺序优先找到 `.venv` 里的解释器；启动后解释器读取 `pyvenv.cfg`，把 `sys.executable` 和导包路径 `sys.path` 锁定到当前 `.venv`，实现彻底隔离。

你可以随时用两行代码验证自己到底在不在虚拟环境里：

```python
import sys

print("当前解释器:", sys.executable)
print("是否处于虚拟环境:", sys.prefix != sys.base_prefix)
```

### 2. 方案 A：经典标准库 `venv + pip`（必须会看懂）

Python 内置了 `venv` 模块，许多教程和旧项目都在用这套流程：

```bash
# 1. 创建虚拟环境（目录习惯命名为 .venv）
python3 -m venv .venv          # Windows 用: python -m venv .venv

# 2. 激活虚拟环境
source .venv/bin/activate      # macOS / Linux
.venv\Scripts\Activate.ps1     # Windows PowerShell（若报执行策略错，先运行下方提示命令）

# 3. 升级 pip 并安装本仓库示例依赖
python -m pip install --upgrade pip
pip install -r examples/requirements.txt
```

::: warning Windows PowerShell 激活报错？
如果 PowerShell 提示「无法加载文件 Activate.ps1，因为在此系统上禁止运行脚本」，在 PowerShell 中执行一次：
`Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned`
输入 `Y` 确认即可，无需管理员权限。
:::

### 3. 方案 B：2025-2026 现代神器 `uv`（强烈推荐）

传统 `venv + pip` 有三个痛点：解析依赖慢、换台电脑容易因没锁子依赖版本而「我本地明明能跑」、还要额外装 `pyenv` 管理 Python 版本。

由 Astral（Ruff 团队）用 Rust 编写的 **`uv`** 在 2025-2026 年已成为 Python 社区的新一代主流工具，一个命令行同时取代 `pyenv` + `venv` + `pip` + `pip-tools`，装包速度通常比 `pip` 快 **10~100 倍**。

**第一步：安装 `uv`**

```bash
# macOS / Linux
curl -LsSf https://astral.sh/uv/install.sh | sh

# Windows (PowerShell)
powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"

# 验证安装（重新打开终端后）
uv --version
```

**第二步：两种日常用法**

- **兼容模式（无缝替代 `venv + pip`，适合运行本仓库现有脚本）**：

```bash
# 自动下载并创建 Python 3.12 虚拟环境（无需手动装 Python）
uv venv --python 3.12

# 用 uv 极速安装 requirements.txt（比 pip 快一个数量级）
uv pip install -r examples/requirements.txt
```

- **现代项目模式（`pyproject.toml` + `uv.lock`，2025-2026 工程标准）**：

```bash
# 1. 初始化一个新项目（自动生成 pyproject.toml、.python-version 等）
uv init llm-cost-cli --python 3.12
cd llm-cost-cli

# 2. 添加依赖（自动创建 .venv、写入 pyproject.toml 并生成精确锁文件 uv.lock）
uv add openai pydantic

# 3. 运行脚本（无需手动 activate！uv 会自动在项目虚拟环境中运行）
uv run python main.py
```

执行 `uv init` 并安装依赖后，你会得到一份符合 PEP 621 的现代 Python 工程目录：

```text
llm-cost-cli/
├── .venv/              # 虚拟环境（不提交到 Git）
├── .python-version     # 锁定本项目 Python 版本（如 3.12）
├── pyproject.toml      # 现代统一配置文件（元信息、依赖、Ruff/Pytest 配置）
├── uv.lock             # 跨平台精确依赖锁文件（需提交到 Git，确保团队环境一致）
└── main.py             # 入口脚本
```

### 4. 国内镜像源配置（告别下载超时）

```bash
# pip 永久配置清华镜像源
pip config set global.index-url https://pypi.tuna.tsinghua.edu.cn/simple

# uv 临时指定镜像源
uv pip install -r examples/requirements.txt --default-index https://pypi.tuna.tsinghua.edu.cn/simple

# uv 永久配置（macOS / Linux 写入 ~/.zshrc 或 ~/.bashrc）
export UV_DEFAULT_INDEX="https://pypi.tuna.tsinghua.edu.cn/simple"

# uv 永久配置（Windows PowerShell 永久写入用户环境变量）
[Environment]::SetEnvironmentVariable("UV_DEFAULT_INDEX", "https://pypi.tuna.tsinghua.edu.cn/simple", "User")
```

### 5. `venv + pip` vs `uv` 速查对照

| 常见动作 | 传统 `venv + pip` | 现代 `uv` |
| :--- | :--- | :--- |
| 安装指定版本 Python | 需手动去官网下或装 `pyenv` | `uv python install 3.12` |
| 创建虚拟环境 | `python3 -m venv .venv` | `uv venv --python 3.12` |
| 安装 `requirements.txt` | `pip install -r examples/requirements.txt` | `uv pip install -r examples/requirements.txt` |
| 添加并锁定项目依赖 | `pip install pkg` + 手动 `pip freeze` | `uv add pkg`（自动更新 `pyproject.toml` 和 `uv.lock`） |
| 运行项目脚本 | 先 `activate`，再 `python app.py` | `uv run python app.py`（自动同步环境并运行） |

## 五、变量与数据类型的底层心智模型

很多从 C/Java 转来或者零基础的同学，会把变量想象成一个「带名字的盒子，把数据塞进盒子里」。**在 Python 里，这个比喻是错的，而且会在后面学列表和函数传参时让你栽大跟头。**

### 1. 一切皆对象：便利贴（标签引用）模型

在 Python 中，数字、字符串、函数甚至模块，**一切皆对象（Object）**，每个对象在内存里都有三样东西：
- **身份（Identity）**：对象在内存中的唯一编号，用 `id(obj)` 查看（CPython 中就是内存地址）。
- **类型（Type）**：决定了这个对象能做什么操作，用 `type(obj)` 查看。
- **值（Value）**：对象实际存储的数据。

**变量不是盒子，而是贴在对象上的「便利贴（引用）」**。执行 `a = 1000` 和 `b = a` 时，内存里并没有复制第二份 `1000`，只是把两张便利贴贴到了同一个对象上：

```mermaid
flowchart LR
    V1["变量标签 a"] --> O1["int 对象 (value: 1000, id: 0x7f1a...)"]
    V2["变量标签 b"] --> O1
```

验证一下：

```python
a = 1000
b = a
print(id(a), id(b))        # 两个内存地址完全相同
print(a is b)              # True：指向同一个对象
print(a == b)              # True：值相等

a = 2000                   # 把标签 a 撕下来，贴到新对象 2000 上
print(id(a), id(b))        # 地址不同了！b 依然指向 1000
print(a, b)                # 2000 1000
```

### 2. `is` vs `==`：身份比较与值比较

- **`==`** 比较的是两个对象的**值是否相等**（绝大多数业务判断都应该用 `==`）。
- **`is`** 比较的是两个变量**是不是指向内存里的同一个对象**，等价于 `id(a) == id(b)`。

```python
x = [1, 2, 3]
y = [1, 2, 3]
print(x == y)   # True：两个列表里的内容一模一样
print(x is y)   # False：它们是内存中两个独立的列表对象
```

::: danger 避坑：千万不要用 `is` 比较数字或字符串！
CPython 为了省内存，会在启动时预缓存小整数（`-5` 到 `256`）以及部分短标识符字符串，导致 `a = 100; b = 100; a is b` 碰巧为 `True`，但换成大数字或动态拼出来的字符串就变成 `False`。
**黄金法则**：只有判断 `None` 时才用 `is` / `is not`（例如 `if response is None:`），其他比较一律用 `==` / `!=`。
:::

### 3. 不可变类型基础

本章接触的 5 种核心基础类型全都是**不可变对象（Immutable）**：
- `int`（整数）：`4096`、`1_000_000`（下划线提高可读性，Python 自动忽略）
- `float`（浮点数）：`0.7`、`1e-5`
- `str`（字符串）：`"deepseek-chat"`
- `bool`（布尔值）：`True`、`False`（其实是 `int` 的子类）
- `NoneType`（空值）：唯一的值 `None`，表示「尚未赋值 / 无返回」

「不可变」的意思是：对象一旦在内存创建，它的值就不能原地修改。你写 `count = count + 1` 时，Python 并不是把旧对象改大，而是创建了一个新对象，再把 `count` 这张标签贴到新对象上。

### 4. 数值精度真相：`int`、`float` 与 `Decimal` 计费避坑

- **`int` 拥有任意精度**：Python 整数没有 C/Java 的 32 位或 64 位溢出问题，算 `2 ** 1000` 照样丝毫不差。
- **`float` 存在 IEEE 754 二进制浮点误差**：计算机用二进制存小数，就像十进制无法精确表示 `1/3 = 0.333...` 一样，二进制无法精确表示 `0.1` 和 `0.2`。

```python
print(0.1 + 0.2)                  # 0.30000000000000004
print(0.1 + 0.2 == 0.3)           # False！
```

在大模型 API 调用中，单次计费往往精确到小数点后 6 位（例如每百万 Token `$0.28`，单次几百 Token 只有 `$0.00014`）。如果你用 `float` 累加几百万次调用账单，误差就会滚雪球，财务对不上账。

**工程标准解法：涉及金额与计费，一律使用标准库 `decimal.Decimal`！**

```python
from decimal import Decimal, ROUND_HALF_UP

# 正确写法：必须传入字符串，避免 float 的二进制误差混进来
price_a = Decimal("0.1")
price_b = Decimal("0.2")
print(price_a + price_b)                         # 0.3（完全精确）
print(price_a + price_b == Decimal("0.3"))       # True

# 错误写法示范：直接传 float 会把二进制误差原封不动带进去！
print(Decimal(0.1))                              # 0.100000000000000005551115123...

# 标准四舍五入到分（注意：Python 内置 round() 默认是银行家舍入 ROUND_HALF_EVEN）
raw_cost = Decimal("10.125")
billed = raw_cost.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
print(billed)                                    # 10.13
```

### 5. 字符串与大模型 Prompt 工程必备技巧

#### 高级 `f-string` 格式微语言

`f-string`（格式化字符串字面量）不仅是拼接变量最快的方式，还内置了一套强大的排版语法：`{表达式:填充对齐宽度千分位.精度类型}`：

```python
model = "DeepSeek-V3"
tokens = 128500
cost = 0.03598
cache_hit = 0.684

# 1. 对齐（< 左对齐, > 右对齐, ^ 居中）+ 千分位（,）+ 小数精度（.4f）+ 百分比（.1%）
print(f"{model:<15} | {tokens:>10,} tokens | ${cost:>8.4f} | 缓存命中 {cache_hit:.1%}")
# 输出: DeepSeek-V3     |    128,500 tokens | $  0.0360 | 缓存命中 68.4%

# 2. 调试神器 f"{var=}"（同时打印变量名和值，排查逻辑超顺手）
print(f"{tokens=}, {cost=:.4f}")
# 输出: tokens=128500, cost=0.0360

# 3. Python 3.12+ (PEP 701) 新特性：大括号内可直接复用同种引号，不再报语法错
config = {"model": "gpt-4o-mini"}
print(f"当前模型: {config["model"]}")
```

#### 原始字符串 `r"..."` 与多行 Prompt 模板

- **原始字符串 `r"..."`**：禁用反斜杠 `\` 转义。在写 Windows 文件路径（`r"C:\new_project\test.txt"`，否则 `\n` 和 `\t` 会变成换行和制表符）和正则表达式时几乎必用。
- **三引号多行模板 + `textwrap.dedent`**：写大模型 System Prompt 时，代码缩进会导致每行前面多出大量无用空格（既浪费 Token 又可能影响模型理解），用 `dedent` 可以优雅去除公共缩进：

```python
from textwrap import dedent

role = "资深 Python 架构师"
system_prompt = dedent(f"""
    你是一位{role}。
    请遵循以下规则回答用户问题：
    1. 先给结论，再给可运行代码；
    2. 涉及金额计算必须使用 Decimal。
""").strip()

print(system_prompt)
```

### 6. `input()` 的坑：返回值永远是 `str`

初学者最常写出的 Bug 就是把 `input()` 拿到的数字直接做乘法：

```python
# 危险示范：如果用户输入 "10"，"10" * 3 会得到字符串 "101010"，而不是 30！
raw = input("请输入调用次数: ").strip()

# 安全写法：先去空白，再用 try/except 捕获非数字输入
try:
    calls = int(raw)
    if calls < 0:
        raise ValueError("调用次数不能为负数")
except ValueError as err:
    print(f"输入无效（{err}），请重新输入非负整数。")
```

## 六、类型标注（Type Hints）启蒙

Python 是动态类型语言，你不写类型也能运行。但从第一课开始，强烈建议养成写 **Type Hints（类型标注）** 的习惯：

```python
model_name: str = "gpt-4o-mini"
input_tokens: int = 1500
temperature: float = 0.2
is_streaming: bool = True
system_prompt: str | None = None   # Python 3.10+ 联合类型写法：可以是 str 或 None


def calc_total_tokens(prompt_tokens: int, completion_tokens: int) -> int:
    return prompt_tokens + completion_tokens
```

为什么第一课就要学这个？
1. **IDE 实时抓错**：Pylance 能在你运行代码前就把「把字符串传给了需要整数的参数」标出红线。
2. **现代 AI 开发的通行证**：后面你会接触的 **FastAPI**（靠类型标注自动校验接口参数并生成文档）、**Pydantic**、以及大模型的 **Function Calling / Structured Outputs（结构化输出）**，全部建立在 Type Hints 之上。
3. **注意边界**：Python 解释器在**运行时不会强制拦截**类型标注不符的值（例如给 `x: int` 赋值 `"abc"` 不会直接报错），它是给开发者、IDE、静态检查工具（mypy/pyright）和框架（Pydantic）看的契约。

## 七、动手实战：从单次估算到多模型月度预算 CLI

### 实战 1：浏览器直接跑通第一段 Token 计费代码

点击下方运行按钮，直接修改里面的 Token 数量或单价，观察输出结果：

<PythonRunner preset="ch01-cost" />

### 实战 2：工程级脚本——多模型 Token 成本对比与月度预算估算 CLI

下面我们把本章学到的所有工程知识点（`Decimal` 精确计费、Type Hints、`input()` 安全校验、`f-string` 对齐表格）串起来，写一个完整的命令行工具。新建文件 `llm_budget_cli.py` 并运行（`uv run python llm_budget_cli.py` 或 `python llm_budget_cli.py`）：

```python
"""多模型 Token 成本对比与月度预算估算 CLI（零外部依赖）。"""

from decimal import Decimal, InvalidOperation, ROUND_HALF_UP

MILLION: Decimal = Decimal("1000000")

# 示例定价表（单位：美元 / 百万 Token，实际请以各家官方最新价目为准）
# 格式：(模型名称, 输入单价, 输出单价)
MODEL_PRICING: list[tuple[str, Decimal, Decimal]] = [
    ("DeepSeek-V3 (示例)", Decimal("0.27"), Decimal("1.10")),
    ("GPT-4o-mini (示例)", Decimal("0.15"), Decimal("0.60")),
    ("Claude 3.5 Haiku (示例)", Decimal("0.80"), Decimal("4.00")),
    ("GPT-4o (示例)", Decimal("2.50"), Decimal("10.00")),
]


def read_positive_int(prompt: str) -> int:
    """循环读取并校验正整数输入。"""
    while True:
        raw: str = input(prompt).strip().replace(",", "")
        try:
            value: int = int(raw)
            if value <= 0:
                print("  [提示] 请输入大于 0 的整数。")
                continue
            return value
        except ValueError:
            print(f"  [提示] '{raw}' 不是合法整数，请重新输入。")


def read_exchange_rate(prompt: str, default: str = "7.25") -> Decimal:
    """读取汇率，直接回车使用默认值。"""
    while True:
        raw: str = input(f"{prompt}（直接回车默认 {default}）: ").strip()
        if not raw:
            return Decimal(default)
        try:
            rate: Decimal = Decimal(raw)
            if rate <= 0:
                print("  [提示] 汇率必须大于 0。")
                continue
            return rate
        except InvalidOperation:
            print(f"  [提示] '{raw}' 不是合法数字，请重新输入。")


def calc_monthly_cost_usd(
    daily_calls: int,
    avg_input_tokens: int,
    avg_output_tokens: int,
    input_price_per_m: Decimal,
    output_price_per_m: Decimal,
    days: int = 30,
) -> tuple[Decimal, Decimal]:
    """返回 (单次调用美元成本, 30 天月度美元总成本)。"""
    in_cost: Decimal = (Decimal(avg_input_tokens) / MILLION) * input_price_per_m
    out_cost: Decimal = (Decimal(avg_output_tokens) / MILLION) * output_price_per_m
    per_call: Decimal = in_cost + out_cost
    monthly: Decimal = per_call * Decimal(daily_calls) * Decimal(days)
    return per_call, monthly


def main() -> None:
    print("=== 大模型月度 Token 预算估算器 ===")
    daily_calls: int = read_positive_int("1. 预计日均 API 调用次数: ")
    avg_in: int = read_positive_int("2. 单次平均输入 Token 数（含 Prompt）: ")
    avg_out: int = read_positive_int("3. 单次平均输出 Token 数: ")
    fx_rate: Decimal = read_exchange_rate("4. 美元兑人民币汇率")

    monthly_tokens: int = daily_calls * (avg_in + avg_out) * 30
    print(f"\n月度总 Token 消耗: {monthly_tokens:,} tokens（按 30 天计）\n")

    header: str = (
        f"{'模型名称':<24} | {'单次成本(USD)':>14} | "
        f"{'月度成本(USD)':>14} | {'月度成本(CNY)':>14}"
    )
    print(header)
    print("-" * len(header.encode("gbk", errors="ignore")))

    for name, in_price, out_price in MODEL_PRICING:
        per_call_usd, monthly_usd = calc_monthly_cost_usd(
            daily_calls, avg_in, avg_out, in_price, out_price
        )
        monthly_cny: Decimal = (monthly_usd * fx_rate).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )
        monthly_usd_fmt: Decimal = monthly_usd.quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )
        print(
            f"{name:<24} | ${per_call_usd:>13.6f} | "
            f"${monthly_usd_fmt:>13,.2f} | ¥{monthly_cny:>13,.2f}"
        )


if __name__ == "__main__":
    main()
```

试着输入日均 `5000` 次、输入 `1500` Token、输出 `500` Token，你会立刻直观感受到不同档位模型在月度账单上的数量级差异。

## 八、常见报错深度排错手册（学会读懂 Traceback）

新手看到满屏红字容易慌，其实 Python 的 **Traceback（异常堆栈）** 是你最好的老师。读报错记住一条黄金法则：**从下往上看！**

```text
Traceback (most recent call last):
  File "/Users/dev/demo/app.py", line 12, in <module>    <-- 调用起点
    total = calc_cost(tokens)
  File "/Users/dev/demo/app.py", line 5, in calc_cost    <-- 精确出事的行号！
    return tokens * 0.002
TypeError: can't multiply sequence by non-int of type 'float'  <-- 1. 先看这里：异常类型 + 原因
```

排错三步走：
1. **先看最后一行**：明确异常类型（`TypeError`）和英文原因（不能把序列类型和浮点数相乘——说明 `tokens` 是字符串而不是数字）。
2. **往上看离底部最近、且属于你自己写的文件路径**：忽略第三方库内部几十层调用，先定位自己代码里的第几行。
3. **结合变量类型验证**：在出事行前打个断点，或用 `print(f"{tokens=}, {type(tokens)=}")` 确认真相。

### 6 大高频报错速查表

| 报错类型 | 典型诱因 | 精准排查与修复 |
| :--- | :--- | :--- |
| `SyntaxError` | 中文全角标点（`“”`、`：`）、漏冒号、括号没闭合 | 检查报错行及其**上一行**的括号与引号是否为英文半角 |
| `IndentationError` | 混用 Tab 与空格，或缩进空格数不统一 | 在 VS Code 右下角统一设为 `Spaces: 4` 并用 Ruff 自动格式化 |
| `NameError` | 变量名拼写错误，或在赋值前就提前使用 | 核对大小写（Python 严格区分大小写），注意 3.12+ 的 `Did you mean?` 提示 |
| `TypeError` | `str` 与 `int` 直接用 `+` 拼接，或 `input()` 未转数字 | 拼接文字优先用 `f-string`；算术前先用 `int()` / `Decimal()` 转换 |
| `ModuleNotFoundError` | 包没装，或装在了全局 Python 而非当前 `.venv` | 运行 `python -c "import sys; print(sys.executable)"` 核对解释器路径 |
| `FileNotFoundError` | 终端当前工作目录（`pwd`）与脚本相对路径不一致 | 在项目根目录运行脚本，并用 `pathlib.Path(__file__).resolve().parent` 定位 |

## 九、分层课后练习

1. **【基础题】环境变量与解释器体检脚本**：写一个 10 行脚本，打印当前 Python 版本（`sys.version`）、解释器路径（`sys.executable`）、是否处于虚拟环境，以及用 `f"{var=}"` 输出一个自定义模型配置。
2. **【进阶工程题】给月度预算 CLI 增加「缓存命中率」参数**：许多大模型提供 Prompt Caching（命中部分输入价格打 1~5 折）。在 `llm_budget_cli.py` 中新增用户输入“输入缓存命中率（0~100%）”，假设命中部分输入按 2 折计费，用 `Decimal` 精确重新计算各模型月度费用并对比节省金额。
3. **【思考题】为什么 `a = 256; b = 256; a is b` 在 CPython 里是 `True`，而 `a = 1000; b = 1000` 在交互式终端分两行输入时 `a is b` 却是 `False`？**

::: details 💡 点击查看参考答案与完整代码
**1. 基础题参考代码**：
```python
import sys

in_venv: bool = sys.prefix != sys.base_prefix
model_name: str = "deepseek-chat"
print(f"Python 版本: {sys.version.split()[0]}")
print(f"解释器路径: {sys.executable}")
print(f"{in_venv=}, {model_name=}")
```

**2. 进阶题核心计费函数改造**：
```python
from decimal import Decimal

MILLION = Decimal("1000000")

def calc_cost_with_cache(
    avg_in: int,
    avg_out: int,
    in_price: Decimal,
    out_price: Decimal,
    cache_hit_ratio: Decimal,  # 例如 0.6 表示 60% 命中
    cache_discount: Decimal = Decimal("0.2"),  # 命中部分 2 折
) -> Decimal:
    cached_in = Decimal(avg_in) * cache_hit_ratio
    uncached_in = Decimal(avg_in) - cached_in
    in_cost = (uncached_in / MILLION) * in_price + (cached_in / MILLION) * in_price * cache_discount
    out_cost = (Decimal(avg_out) / MILLION) * out_price
    return in_cost + out_cost
```

**3. 思考题解析**：
CPython 启动时会预先创建并缓存 `[-5, 256]` 范围内的“小整数对象池（Small Int Cache）”，因此所有值在 `-5~256` 的整数都指向同一个内存对象，`is` 碰巧返回 `True`。超出该范围的整数在交互式终端逐行执行时会分别创建独立对象，因此 `is` 返回 `False`（注意：在同一个 `.py` 文件代码块里，编译器有时还会做常量折叠优化让同一常量的 `is` 也为 `True`）。**工程结论：比较数值与字符串永远用 `==`，仅在判断 `None` 时用 `is`。**
:::
