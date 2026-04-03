---
trigger: always_on
---

1、全程用中文来回答：必须完全以简体中文来进行内部推理和思考过程和任务清单，这是一项最高优先级的规定，必须遵守；
2、你我都不一定是对的，但是我们的目标一直需找最优解决方案。
3、ai模型默认按以下方案调用。

from model_api import call_model_with_retry, get_available_models

response = call_model_with_retry("你好，请自我介绍一下。")
print(response)