---
title: 04. 类与对象、异常处理与网络请求
order: 4
---

# 04. 类与对象、异常处理与网络请求

> **本章学习目标**
> 1. 用“模具和月饼”的例子 5 分钟听懂 **类（`class`）和对象**，以后看懂大模型 SDK 代码不再发怵。
> 2. 学会用 **`try / except`（异常处理）** 给程序系上安全带，网络抖动也不会直接崩溃报错。
> 3. 学会用 **`httpx` + `json`** 向网上的接口发请求，并用 **Pydantic** 自动检查数据格式对不对。

## 1. 类与对象（`class`）：模具和做出来的饼干

前面我们学了变量和函数，但做大模型应用时，你会天天见到这种写法：

```python
client = OpenAI(api_key="sk-xxx")
reply = client.chat.completions.create(...)
```

为什么 `OpenAI(...)` 后面可以跟一个点（`.`）去调用功能？因为 `OpenAI` 就是一个 **类（Class）**，而 `client` 是它造出来的一个 **对象（Object）**。

打个生活比方：
- **类（`class`）** 就像一张 **宠物登记表模板**（规定了每只宠物都有名字、电量，还会打招呼）。
- **对象** 就是你拿模板填出来的具体宠物（比如“旺财”、“咪咪”）。

自己动手写一个 10 行的类，瞬间就能看懂：

```python
class ChatBot:
    def __init__(self, name: str, role: str):
        # __init__ 是“出生初始化”方法，把名字和人设记在自己（self）身上
        self.name = name
        self.role = role

    def greet(self, user: str) -> str:
        return f"你好 {user}！我是 {self.name}，擅长 {self.role}。"

# 用模板造出两个不同人设的机器人对象
cs_bot = ChatBot(name="小星", role="解答订单与售后问题")
coach_bot = ChatBot(name="小艾", role="陪练英语口语")

print(cs_bot.greet("小明"))
print(coach_bot.greet("小红"))
```

以后再看到 `client = OpenAI(...)`，你就明白了：这只是照着 `OpenAI` 这张模板，造出一个专门帮你发请求的“跑腿专员” `client`！

## 2. 异常处理（`try / except`）：给程序系上安全带

调用大模型接口时，经常会遇到断网、超时、余额不足或者 AI 返回的文字少了个括号。如果不做保护，整个程序会直接弹出一大段红色报错然后死掉。

用 `try / except` 把“可能会出意外的代码”包起来，就像装了一个**安全气囊**：

```python
def safe_divide(total_price: float, count: int) -> float:
    try:
        return total_price / count
    except ZeroDivisionError:
        print("提示：数量不能为 0，已自动返回 0。")
        return 0.0
    except Exception as e:
        print(f"遇到其他意外错误：{e}")
        return 0.0

print(safe_divide(100, 0))  # 程序不会崩溃，而是优雅提示
```

::: tip 新手铁律
所有涉及**读写文件、联网调大模型、解析 JSON** 的地方，都养成套一层 `try / except` 的好习惯，程序立刻稳如老狗！
:::

## 3. 用 `httpx` 发网络请求 + 解析 JSON

后面调大模型 API、查天气、连本地模型，本质上全都是**用代码给某个网址（API）发一段 JSON 文字，再收一段 JSON 回来**。

安装现代好用的请求库：`pip install httpx`。下面 10 行代码演示怎么向网络接口发一次请求并取出里面的文字：

```python
import httpx

try:
    # 发送一次 GET 请求，并设置 5 秒超时（防止无限卡死）
    resp = httpx.get("https://httpbin.org/json", timeout=5.0)
    resp.raise_for_status()  # 如果对方返回 404/500 错误，立刻触发异常
    data = resp.json()       # 把对方返回的 JSON 自动变成 Python 字典
    print("请求成功！拿到的标题是：", data["slideshow"]["title"])
except httpx.TimeoutException:
    print("网络太慢超时了，请稍后重试！")
except Exception as e:
    print("请求失败：", e)
```

## 4. Pydantic：大模型开发的“数据安检员”

大模型有时很调皮，你让它返回数字 `299`，它偏给你返回文字 `"299元"`；你让它返回手机号，它漏写了。**Pydantic** 就是专门帮我们检查数据格式的小安检员，后面写 FastAPI 网页接口和强制 AI 输出 JSON 时天天都要用！

```python
from pydantic import BaseModel, Field

class OrderQuery(BaseModel):
    order_id: str = Field(min_length=5, description="订单编号")
    amount: float = Field(gt=0, description="订单金额必须大于 0")

# 1. 合法数据：自动把字符串 "129.9" 转成小数 129.9
ok = OrderQuery(order_id="ORD-001", amount="129.9")
print("安检通过：", ok.model_dump())

# 2. 非法数据（金额是负数）：安检员立刻拦下并告诉你哪错了
try:
    OrderQuery(order_id="ORD-002", amount=-50)
except Exception as e:
    print("安检拦截成功！原因：", e)
```

## 5. 课后动手练习

1. 把上面的 `ChatBot` 类加上一个 `count` 属性（初始为 `0`），每次调用 `greet()` 时让 `self.count += 1`，打印“这是我第 X 次打招呼”。
2. 用 `Pydantic` 定义一个 `UserFeedback`（用户反馈）模型，要求包含 `score`（1 到 5 之间的整数）和 `comment`（字符串），试试传入 `score=10` 看看会不会被拦下。

::: details 💡 点击查看参考答案与思路
1. 在 `ChatBot.__init__` 中增加 `self.count = 0`，在 `greet()` 里先执行 `self.count += 1`，再返回 `f"这是我第 {self.count} 次打招呼，你好 {user}！"`。
2. Pydantic 校验模型：
```python
from pydantic import BaseModel, Field

class UserFeedback(BaseModel):
    score: int = Field(ge=1, le=5)
    comment: str

UserFeedback(score=10, comment="很好")  # 会触发 ValidationError，被成功拦截！
```
:::
