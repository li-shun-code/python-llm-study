"""第 05 篇小案例：带滑动窗口与自动摘要压缩的 Memory 管理器"""
from common import get_client


class ConversationMemory:
    def __init__(self, system_prompt: str, max_recent_turns: int = 2):
        self.system_prompt = system_prompt
        self.max_recent_turns = max_recent_turns
        self.summary: str = ""
        self.recent_messages: list[dict] = []

    def add_turn(self, user_text: str, assistant_text: str) -> None:
        self.recent_messages.append({"role": "user", "content": user_text})
        self.recent_messages.append({"role": "assistant", "content": assistant_text})

        max_msgs = self.max_recent_turns * 2
        if len(self.recent_messages) > max_msgs:
            evicted = self.recent_messages[:2]
            self.recent_messages = self.recent_messages[2:]
            self._compress_into_summary(evicted)

    def _compress_into_summary(self, evicted_msgs: list[dict]) -> None:
        client, model = get_client()
        evicted_text = "\n".join(f"{m['role']}: {m['content']}" for m in evicted_msgs)
        prompt = (
            f"已有历史摘要：{self.summary or '无'}\n"
            f"新增待压缩对话：\n{evicted_text}\n\n"
            "请合并生成一段不超过 100 字的精简摘要，务必保留人名、订单号、核心诉求等关键事实。"
        )
        resp = client.chat.completions.create(
            model=model,
            temperature=0.0,
            messages=[{"role": "user", "content": prompt}],
        )
        self.summary = resp.choices[0].message.content.strip()

    def build_messages(self, current_user_input: str) -> list[dict]:
        messages = [{"role": "system", "content": self.system_prompt}]
        if self.summary:
            messages.append(
                {"role": "system", "content": f"【历史对话摘要】{self.summary}"}
            )
        messages.extend(self.recent_messages)
        messages.append({"role": "user", "content": current_user_input})
        return messages


if __name__ == "__main__":
    client, model = get_client()
    memory = ConversationMemory(
        system_prompt="你是耐心细致的个人学习顾问，请结合历史信息简短回答。",
        max_recent_turns=2,
    )

    dialogues = [
        "你好，我叫阿明，完全没有编程基础，想从零学 Python 大模型应用开发。",
        "我每天下班后大概有 1 小时学习时间。",
        "RAG 和微调我应该先学哪一个？",
        "对了，结合我刚才说的背景和每天的时间，给我定个本周学习小目标吧。",
    ]

    for q in dialogues:
        msgs = memory.build_messages(q)
        resp = client.chat.completions.create(model=model, temperature=0.3, messages=msgs)
        ans = resp.choices[0].message.content
        memory.add_turn(q, ans)
        print(f"用户：{q}\n助手：{ans}\n当前摘要：{memory.summary or '（尚未触发压缩）'}\n")
