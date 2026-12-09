"""
案例 08：多模态看图识字 + Ollama 本地免费跑模型
运行方式：python examples/08_multimodal_and_ollama.py
"""
import base64
import os
from pathlib import Path

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass


def call_local_ollama(prompt: str, model: str = "qwen2.5:7b") -> str:
    """
    通过兼容 OpenAI 格式的接口，调用本机 Ollama 启动的开源大模型。
    前提：已安装 Ollama 并执行过 `ollama run qwen2.5:7b`
    """
    from openai import OpenAI

    client = OpenAI(
        base_url="http://localhost:11434/v1",
        api_key="ollama",  # 本地调用不需要真实 Key，随便填一个非空字符串即可
    )
    resp = client.chat.completions.create(
        model=model,
        messages=[{"role": "user", "content": prompt}],
        temperature=0.3,
    )
    return resp.choices[0].message.content


def call_multimodal_image(image_path: str, question: str) -> str:
    """
    把本地图片转成 Base64 编码，和文字问题一起发给多模态大模型（如 Qwen-VL / GPT-4o）。
    """
    api_key = os.getenv("OPENAI_API_KEY", "")
    base_url = os.getenv("OPENAI_BASE_URL", "https://dashscope.aliyuncs.com/compatible-mode/v1")
    model = os.getenv("VISION_MODEL", "qwen-vl-plus")

    if not api_key:
        return (
            "【离线演示结果】未配置 OPENAI_API_KEY，以下为多模态识别示例输出：\n"
            '{"company": "星辰科技有限公司", "item": "降噪耳机 Pro", "amount": 1299.00, "date": "2026-11-18"}'
        )

    img_bytes = Path(image_path).read_bytes()
    b64_img = base64.b64encode(img_bytes).decode("utf-8")

    from openai import OpenAI

    client = OpenAI(api_key=api_key, base_url=base_url)
    resp = client.chat.completions.create(
        model=model,
        messages=[
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": question},
                    {
                        "type": "image_url",
                        "image_url": {"url": f"data:image/jpeg;base64,{b64_img}"},
                    },
                ],
            }
        ],
    )
    return resp.choices[0].message.content


if __name__ == "__main__":
    print("=== 1. 尝试调用本机 Ollama 模型 ===")
    try:
        ans = call_local_ollama("用一句话向完全零基础的新手解释：什么是大模型？")
        print("Ollama 回复：", ans)
    except Exception as e:
        print("提示：本机未启动 Ollama 服务（这很正常，装好 Ollama 后就能免 Key 免费跑）。原因：", type(e).__name__)

    print("\n=== 2. 演示多模态看图识字请求结构 ===")
    demo_result = call_multimodal_image(
        image_path="invoice_sample.jpg",
        question="请识别这张发票中的公司抬头、商品名称、金额和日期，用 JSON 返回。",
    )
    print(demo_result)
