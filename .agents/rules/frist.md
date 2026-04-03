---
trigger: glob
---



1、全程用中文来回答：必须完全以简体中文来进行内部推理和思考过程和任务清单，这是一项最高优先级的规定，必须遵守；
2、你我都不一定是对的，但是我们的目标一直需找最优解决方案。
3、ai模型默认按以下方案调用。
1) 其它项目（同步代码）怎么接
from test_priority_fallback import call_with_priority_fallback
prompt = "请帮我总结这段文本..."
result = call_with_priority_fallback(prompt)
if result is None or "调用失败" in str(result):
    # 兜底处理
    print("AI 调用失败")
else:
    print(result)
适合 Flask/Django 同步视图、普通脚本、定时任务等。

2) 其它项目（异步代码）怎么接
from test_priority_fallback import async_main_pipeline
async def run():
    prompt = "提取正文中的关键信息，输出 JSON"
    result = await async_main_pipeline(prompt)
    print(result)
适合 FastAPI async 路由、爬虫、异步 worker。