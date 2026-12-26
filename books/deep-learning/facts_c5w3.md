# Course 5 Week 3 (`c5w3`) — 序列模型和注意力机制 · 原书事实与公式核验表

- **原书对应**：第五门课《序列模型》第 3 周，§3.1–§3.11，p.639–681（页内编号 627–669）
- **核心主题**：Seq2Seq（机器翻译与图像描述）、条件语言模型与贪心搜索陷阱、集束搜索（Beam Search）、对数防下溢与长度归一化（$T_y^\alpha$）、集束搜索误差分析（$P(y^*|x)$ vs $P(\hat{y}|x)$）、BLEU 截断精确度与简短惩罚 BP、注意力模型（Attention 权重 $\alpha^{\langle t, t'\rangle}$ 与上下文向量 $c^{\langle t\rangle}$）、语音识别声谱图与 CTC 折叠规则、触发词检测连续 `1` 标注技巧、全书结语。

## 关键原书数字与公式核验
1. **§3.1–§3.2 Seq2Seq 与条件语言模型（p.639–645）**
   - 机器翻译例：法语 `"Jane visite l'Afrique en septembre."` ($T_x=5$) → 英语 `"Jane is visiting Africa in September."` ($T_y=6$)。
   - 图像描述（Image Captioning）：预训练 CNN（如去 Softmax 后的 AlexNet 4096 维特征）作编码器输入 Decoder RNN 输出 `"A cat sitting on a chair."`。
   - 翻译是条件语言模型 $\arg\max_y P(y^{\langle 1\rangle}\dots y^{\langle T_y\rangle} \mid x)$；贪心搜索因 `"Jane is going"` 局部高频而掉入冗长劣质译文 `"Jane is going to be visiting Africa in September."`；穷举 $10{,}000^{10}$ 不可行。
2. **§3.3–§3.4 Beam Search 与长度归一化（p.646–654）**
   - 集束宽 $B=3$，词表 $10{,}000$：第 1 步保留前 3 词（`in, jane, september`）；第 2 步仅用 3 个解码器副本评估 $3\times 10{,}000 = 30{,}000$ 组合，保留前 3 词对（`in september, jane is, jane visits`）。$B=1$ 即退化为贪心搜索。
   - 防浮点下溢改用对数和，为消除对短句的偏袒引入长度归一化（常用 $\alpha \approx 0.7$）：
     $$\arg\max_y \; \frac{1}{T_y^\alpha} \sum_{t=1}^{T_y} \log P\bigl(y^{\langle t\rangle} \mid x, y^{\langle 1\rangle}, \dots, y^{\langle t-1\rangle}\bigr)$$
   - 生产常用 $B \approx 10$；科研刷榜可达 $1000\sim 3000$（收益递减）。
3. **§3.5 集束搜索误差分析（p.655–658）**
   - 比较人工优译 $y^*$（`"Jane visits Africa in September"`）与模型劣译 $\hat{y}$（`"Jane visited Africa last September"`）：
     - 若 $P(y^*|x) > P(\hat{y}|x)$（例：$2\times 10^{-10} > 1\times 10^{-10}$）→ **归咎集束搜索（B）**，增大 $B$ 有效；
     - 若 $P(y^*|x) \le P(\hat{y}|x)$ → **归咎 RNN 模型（R）**，需改网络/加数据/正则化，增大 $B$ 无效。
4. **§3.6 BLEU 得分（Papineni 等 2002，p.659–664）**
   - 参考句：`Ref 1: "The cat is on the mat."`、`Ref 2: "There is a cat on the mat."`。
   - 一元截断精确度 $p_1$：译文 `"the the the the the the the"` 朴素精确度 $7/7$，截断计数上限 $\max(2,1)=2 \Rightarrow p_1 = \mathbf{2/7}$。
   - 二元截断精确度 $p_2$：译文 `"The cat the cat on the mat"` 含 6 个 bigram，截断计数之和 $= 1 + 0 + 1 + 1 + 1 = 4 \Rightarrow p_2 = \mathbf{4/6 = 2/3}$。
   - 综合得分与简短惩罚 BP：$\text{BLEU} = \text{BP} \cdot \exp\bigl(\frac{1}{4}\sum_{n=1}^4 \log p_n\bigr)$，其中 $\text{BP} = 1$（若 $\text{MT\_len} > \text{Ref\_len}$），否则 $\exp(1 - \text{Ref\_len}/\text{MT\_len})$；适用于机器翻译、图像描述（多优解），不用于语音识别。
5. **§3.7–§3.8 注意力模型（Bahdanau 等 2014，p.665–673）**
   - 解决普通 Seq2Seq 超过 30–40 词后 BLEU 断崖式暴跌的“定长向量记忆瓶颈”。
   - 底层双向 RNN 生成各源词特征 $a^{\langle t'\rangle} = [\overrightarrow{a}^{\langle t'\rangle}, \overleftarrow{a}^{\langle t'\rangle}]$；顶层解码器状态 $s^{\langle t\rangle}$ 读取动态上下文：
     $$c^{\langle t\rangle} = \sum_{t'=1}^{T_x} \alpha^{\langle t, t'\rangle} a^{\langle t'\rangle}, \qquad \alpha^{\langle t, t'\rangle} = \frac{\exp(e^{\langle t, t'\rangle})}{\sum_{k=1}^{T_x}\exp(e^{\langle t, k\rangle})}, \qquad e^{\langle t, t'\rangle} = \text{SmallNN}\bigl(s^{\langle t-1\rangle}, a^{\langle t'\rangle}\bigr)$$
   - 总注意力参数量为 $T_x \times T_y$（平方级复杂度 $O(T_x T_y)$；原书 p.672 中文翻译误将 quadratic 译作“三次方”，教材中予以精确澄清）。
6. **§3.9–§3.10 语音识别（CTC）与触发词检测（p.674–679）**
   - 声谱图输入端到端取代手工音位（phonemes）；10 秒 × 100 Hz = **1000** 输入帧对应 19 字符 `"the quick brown fox"`。
   - **CTC 折叠规则**：折叠未被特殊空白符 `_` 隔开的重复字符，再删去所有 `_`（例：`ttt_h_eee___ ␣ ___qqq__` → `"the q"`；`l_l` 折叠为双 `ll`）。
   - **触发词检测**（`Alexa / 小度你好 / Hey Siri / Okay Google`）：在刚说完唤醒词后连续设置一小段 **`11111`** 而非单个 `1`，显著缓解正负样本极度不平衡。
