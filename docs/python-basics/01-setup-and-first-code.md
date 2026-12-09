---
title: 01. 从零装好 Python 并跑通第一行代码
order: 1
---

# 01. 从零装好 Python 并跑通第一行代码

> **本章学习目标（完全零基础也能 30 分钟学会）**
> 1. 在你的电脑上装好 **Python** 和写代码的编辑器 **VS Code**。
> 2. 搞懂“终端（命令行）”和“虚拟环境（`.venv`）”到底是什么，不再被黑框框吓到。
> 3. 亲手写出并运行你的第一段 Python 代码，掌握 **变量、文字、数字、`print` 输出、`input` 输入**。

## 1. 先打消焦虑：零基础真的能学大模型应用开发吗？

完全可以！很多人以为“做 AI 开发”就是每天推导高等数学公式、从头训练大模型，那是算法博士干的活。

我们学的 **大模型应用开发**，本质上是：**学会用 Python 这门最像英语大白话的语言，把现成的强大 AI（比如 DeepSeek、通义千问、ChatGPT）和自己的文档、数据、网页串起来，做出真正能用的工具（比如智能客服、个人知识库助手）。**

你只需要掌握 Python 最核心的 20% 语法，剩下的边做项目边学就够了！

## 2. 第一步：安装两个免费工具

### 工具 ①：Python 解释器（让电脑能看懂 Python 代码）
- 打开官网 `python.org`，点击 **Downloads** 下载 **Python 3.10 ~ 3.12** 任意版本。
- **Windows 用户极重要提醒**：安装界面最底部有一个勾选框 **`Add python.exe to PATH`**，**一定要勾上**，然后再点 Install Now！
- **macOS 用户**：可以直接在官网下载安装包双击安装，或用 Homebrew 安装。

### 工具 ②：VS Code（最舒服的免费写代码软件）
- 打开官网 `code.visualstudio.com` 下载安装。
- 打开 VS Code，点击左侧栏的“方块图标（扩展 / Extensions）”，搜索并安装两个插件：
  1. **Chinese (Simplified)**（把界面变成中文）
  2. **Python**（微软官方插件，提供代码高亮和一键运行）

### 验证安装是否成功

打开终端（Windows 按 `Win + R` 输入 `cmd` 回车；macOS 按 `Command + 空格` 搜「终端」打开），输入下面命令并回车：

```bash
python3 --version
```

如果看到类似 `Python 3.11.9` 的输出，恭喜你，安装成功！（Windows 上如果提示找不到 `python3`，改成输入 `python --version` 即可。）

## 3. 什么是虚拟环境（`.venv`）？用“工具箱”秒懂

以后你可能会做很多项目：项目 A 需要旧版本工具包，项目 B 需要新版本工具包。如果全都装在电脑全局里，两个项目就会互相打架。

**虚拟环境（`.venv`）就是给当前项目单独准备一个“专属工具箱”**，所有装进去的第三方包只对当前文件夹生效，删掉文件夹就干干净净，永远不会搞乱你的电脑！

在项目文件夹里执行下面 3 条命令（只需建一次，以后每次打开终端只需执行第 2 条激活）：

```bash
# 1. 创建专属工具箱（会在当前目录下多出一个 .venv 文件夹）
python3 -m venv .venv

# 2. 激活工具箱
# macOS / Linux 输入：
source .venv/bin/activate
# Windows PowerShell 输入：
# .venv\Scripts\Activate.ps1

# 激活成功后，命令行最左边会出现 (.venv) 字样！
# 3. 安装本教程小案例需要的工具包
pip install -r examples/requirements.txt
```

## 4. 写下你的第一行 Python 代码

在 VS Code 里新建一个文件，起名叫 `hello.py`，输入下面这一行代码并保存：

```python
print("你好，世界！这是我的第一行 Python 代码！")
```

在终端里输入 `python hello.py` 并回车，屏幕上就会立刻打印出这句话！

## 5. 编程世界最基础的 4 个积木

### 积木 ①：变量（贴了标签的收纳盒）

你可以把**变量**想象成家里贴了标签的透明收纳盒：盒子外面贴着名字，里面装着数据。在 Python 里，用等号 `=` 往盒子里放东西：

```python
# 文字（专业名字叫「字符串 str」，必须用双引号或单引号包起来）
bot_name = "小智客服"

# 整数（int）
max_retry = 3

# 小数（float）
price = 599.5

# 是/否开关（布尔值 bool，只有 True 和 False 两种，注意首字母大写！）
is_vip = True

print(bot_name, price, is_vip)
```

### 积木 ②：`f-string` 拼接文字（写 AI 提示词天天用！）

想把变量里的内容自然地插进一句话里，只要在引号前面加一个字母 **`f`**，然后用花括号 **`{变量名}`** 把变量放进去：

```python
user_name = "小明"
order_id = "ORD-2026001"
amount = 599.0

# 记住这个写法：f"文字{变量}文字"
message = f"您好 {user_name}！您的订单 {order_id} 金额为 {amount} 元，已安排发货。"
print(message)
```

运行输出：
```text
您好 小明！您的订单 ORD-2026001 金额为 599.0 元，已安排发货。
```

### 积木 ③：三引号多行文字（用来写长段 AI 提示词）

如果一段话有很多行，用三个双引号 `""" ... """` 包起来即可，里面可以直接回车换行：

```python
system_prompt = """你是一位热情、耐心的电商客服助手。
回答规则：
1. 语气礼貌友好；
2. 不确定的信息不要瞎编。"""

print(system_prompt)
```

### 积木 ④：`input()` 让程序听懂你的键盘输入

`print()` 是电脑对你说话，`input()` 是你在黑框里打字给电脑听：

```python
name = input("请问怎么称呼您？请输入后按回车：")
question = input(f"您好 {name}，请问您想咨询什么问题？")
print(f"收到！正在帮 {name} 查询关于「{question}」的答案...")
```

## 6. 本章小案例：不用装环境，直接在网页里跑 Python！

还没来得及装好本机 Python？别急！本教程的所有核心章节都内置了 **浏览器端真 Python 3.12 引擎（基于 WebAssembly）**，不需要任何服务器，点一下 **「▶ 运行 Python」** 就能在当前页面直接执行并改代码看结果：

<PythonRunner preset="ch01-cost" />

::: tip 额外推荐：2 个免安装的外部在线 Python 网站
如果你想逐行看“变量在内存里怎么变”，或者运行带 `input()` 键盘交互的脚本，也可以随时打开这两个免费网站辅助练习：
- **[Python Tutor（可视化单步执行神器）](https://pythontutor.com/visualize.html)**：能像放慢动作一样，一步一步画箭头展示每个变量、列表、字典的变化，零基础强烈推荐。
- **[Programiz Online Python](https://www.programiz.com/python-programming/online-compiler/)**：打开即写的全屏在线 Python 终端，支持 `input()` 键盘输入。
:::

如果你已经在自己电脑上装好了 VS Code，也可以新建 `calc_cost.py` 体验带键盘输入 `input()` 的版本：

```python
print("=== 大模型调用费用估算器 ===")
# input() 拿到的一律是文字，需要用 int() 或 float() 转成数字才能做加减乘除
daily_chats = int(input("预计每天有多少次客服对话？（例如输入 100）："))
cost_per_chat = 0.002  # 假设每次对话约 2 厘钱

monthly_cost = daily_chats * cost_per_chat * 30
print(f"按每天 {daily_chats} 次对话估算，每月大约花费：{monthly_cost:.2f} 元！")
```

预期运行效果：
```text
=== 大模型调用费用估算器 ===
预计每天有多少次客服对话？（例如输入 100）：100
按每天 100 次对话估算，每月大约花费：6.00 元！
```

## 7. 新手最常踩的 3 个报错（看到别慌！）

1. **`SyntaxError: invalid character '“'`**
   - **原因**：不小心在中文输入法下打了中文引号 `“”` 或中文括号 `（）`！
   - **解决**：写代码时除了引号里面的中文内容，**所有标点符号（引号、括号、逗号、冒号）必须用英文半角符号**。
2. **`TypeError: can only concatenate str (not "int") to str`**
   - **原因**：想把文字和数字直接用 `+` 拼在一起（比如 `"金额：" + 599`）。
   - **解决**：最省心的方法是永远用 **`f"金额：{599}"`**，完全不会报错！
3. **运行 `python hello.py` 提示 `No such file or directory`**
   - **原因**：终端当前所在的文件夹不对。
   - **解决**：在 VS Code 里按 ``Ctrl + ` ``（数字 1 左边的反引号）打开内置终端，它会自动定位到你的项目文件夹里。

## 8. 课后动手练习

1. 修改 `calc_cost.py`，多问一个问题：“你打算用几天？”，然后计算并打印总费用。
2. 用三引号 `"""..."""` 和 `f-string` 打印一张属于你自己的“学习名片”（包含姓名、每天学习时间、想用 AI 做的第一个小工具）。

::: details 💡 点击查看参考答案与思路
- 只要终端打印出 `Python 3.11+` 且能成功运行 `print("你好，大模型！")`，说明基础环境已完全就绪；
- 养成每个新项目先建 `python3 -m venv .venv` 的习惯，可以彻底避免不同项目的依赖版本互相打架。
:::
