# Course 5 Week 1 (`c5w1`) — 循环序列模型 · 原书事实与公式核验表

- **原书对应**：第五门课《序列模型（Sequence Models）》第 1 周，§1.1–§1.12，p.547–594（页内编号 535–582）
- **核心主题**：序列问题与符号体系、One-Hot 与词表、基础 RNN 前向方程与简化拼接写法、穿越时间反向传播（BPTT）、5 种 RNN 拓扑结构、语言模型与自回归采样、词级 vs 字符级语言模型、RNN 梯度消失与梯度修剪（Gradient Clipping）、GRU（更新门与相关门）、LSTM（更新/遗忘/输出三门与窥视孔）、双向 RNN（BRNN）与深层 RNN。

## 关键原书数字与公式核验
1. **§1.1–§1.2 序列符号与 One-Hot 词表（p.547–551）**
   - 命名实体识别（NER）例句：`"Harry Potter and Hermione Granger invented a new spell."`（$T_x = T_y = 9$）。
   - 符号：$x^{(i)\langle t\rangle}$ 表示第 $i$ 个样本的第 $t$ 个时间步，$T_x^{(i)}$、$T_y^{(i)}$ 为输入/输出长度。
   - 词典（教学 10,000 词，商业常为 3–5 万或 10 万+）：`a=1, Aaron=2, and=367, Harry=4075, Potter=6830, Zulu=10000`；词表外词记为 `<UNK>`。
2. **§1.3–§1.4 RNN 前向与 BPTT（p.552–560）**
   - 标准网络两大缺陷：① 输入输出长度不固定；② 不同位置无法共享学到的特征且参数量爆炸。
   - RNN 前向（$a^{\langle 0\rangle} = \vec{0}$，隐藏激活常用 `tanh` 或 ReLU，输出按任务用 Sigmoid/Softmax）：
     $$a^{\langle t\rangle} = g_1(W_{aa}a^{\langle t-1\rangle} + W_{ax}x^{\langle t\rangle} + b_a) = g_1\bigl(W_a[a^{\langle t-1\rangle}, x^{\langle t\rangle}] + b_a\bigr), \qquad \hat{y}^{\langle t\rangle} = g_2(W_y a^{\langle t\rangle} + b_y)$$
   - 矩阵拼接示例：$a$ 为 $100$ 维、$x$ 为 $10{,}000$ 维 $\Rightarrow W_{aa}:(100,100),\; W_{ax}:(100,10000),\; W_a = [W_{aa} \;\vdots\; W_{ax}]:(100, 10100)$。
   - 序列交叉熵总损失：$\mathcal{L}(\hat{y}, y) = \sum_{t=1}^{T_x} \mathcal{L}^{\langle t\rangle}(\hat{y}^{\langle t\rangle}, y^{\langle t\rangle})$，反向从右向左穿越时间（BPTT）更新共享参数 $W_a, b_a, W_y, b_y$。
3. **§1.5 五类 RNN 拓扑（Karpathy，p.561–564）**
   - 一对一（标准 NN）、一对多（音乐生成）、多对一（情感打分 1–5 星）、等长多对多（NER，$T_x=T_y$）、不等长多对多（机器翻译编码器-解码器，$T_x \ne T_y$）。
4. **§1.6–§1.7 语言模型与序列采样（p.565–573）**
   - 同音消歧例：$P(\text{"The apple and pair salad"}) = 3.2\times 10^{-13}$ vs $P(\text{"The apple and pear salad"}) = 5.7\times 10^{-10}$（高出千倍）。
   - 例句 `"Cats average 15 hours of sleep a day. <EOS>"`（9 步）；词表含 `<UNK>`、`<EOS>` 时 Softmax 输出 $10{,}002$ 维；训练时 $x^{\langle 1\rangle}=\vec{0},\; x^{\langle t\rangle}=y^{\langle t-1\rangle}$；联合概率链式法则 $P(y^{\langle 1\rangle}, y^{\langle 2\rangle}, y^{\langle 3\rangle}) = P(y^{\langle 1\rangle})P(y^{\langle 2\rangle}|y^{\langle 1\rangle})P(y^{\langle 3\rangle}|y^{\langle 1\rangle}, y^{\langle 2\rangle})$。
   - 采样时用 `np.random.choice` 从 Softmax 采出 $\hat{y}^{\langle t\rangle}$ 喂给 $x^{\langle t+1\rangle}$ 直至 `<EOS>`；字符级 LM 消除 `<UNK>` 但序列过长、难捕长程依赖且算力高昂。
5. **§1.8 梯度消失与梯度爆炸（p.574–576）**
   - 长程主谓一致：`"The cat, which already ate ..., was full."` vs `"The cats, which already ate ..., were full."`
   - 梯度爆炸会触发 `NaN` 溢出，可用**梯度修剪（Gradient Clipping）**稳健解决；梯度消失更棘手，需要 GRU / LSTM 门控记忆机制。
6. **§1.9 GRU 与 §1.10 LSTM（p.577–589）**
   - **完整 GRU**（$a^{\langle t\rangle} = c^{\langle t\rangle}$，2 门：更新门 $\Gamma_u$ + 相关门 $\Gamma_r$）：
     $$\Gamma_u = \sigma(W_u[c^{\langle t-1\rangle}, x^{\langle t\rangle}] + b_u), \qquad \Gamma_r = \sigma(W_r[c^{\langle t-1\rangle}, x^{\langle t\rangle}] + b_r)$$
     $$\tilde{c}^{\langle t\rangle} = \tanh(W_c[\Gamma_r * c^{\langle t-1\rangle}, x^{\langle t\rangle}] + b_c), \qquad c^{\langle t\rangle} = \Gamma_u * \tilde{c}^{\langle t\rangle} + (1 - \Gamma_u) * c^{\langle t-1\rangle}$$
   - **标准 LSTM**（分离 $c^{\langle t\rangle}$ 与 $a^{\langle t\rangle}$，3 门：更新 $\Gamma_u$、遗忘 $\Gamma_f$、输出 $\Gamma_o$，可选窥视孔连接 peephole）：
     $$\tilde{c}^{\langle t\rangle} = \tanh(W_c[a^{\langle t-1\rangle}, x^{\langle t\rangle}] + b_c)$$
     $$\Gamma_u = \sigma(W_u[a^{\langle t-1\rangle}, x^{\langle t\rangle}] + b_u), \quad \Gamma_f = \sigma(W_f[a^{\langle t-1\rangle}, x^{\langle t\rangle}] + b_f), \quad \Gamma_o = \sigma(W_o[a^{\langle t-1\rangle}, x^{\langle t\rangle}] + b_o)$$
     $$c^{\langle t\rangle} = \Gamma_u * \tilde{c}^{\langle t\rangle} + \Gamma_f * c^{\langle t-1\rangle}, \qquad a^{\langle t\rangle} = \Gamma_o * \tanh(c^{\langle t\rangle})$$
   - 选型权衡：GRU 结构更简、算得更快、易扩更大模型；LSTM 历史默认、三门更灵活强大。
7. **§1.11 双向 BRNN 与 §1.12 深层 RNN（p.590–594）**
   - 双向消歧例：`"He said Teddy Roosevelt..."` vs `"He said Teddy bears are on sale!"`；$\hat{y}^{\langle t\rangle} = g(W_y[\overrightarrow{a}^{\langle t\rangle}, \overleftarrow{a}^{\langle t\rangle}] + b_y)$；局限是需拿到完整序列才能预测。
   - 深层 RNN：$a^{[l]\langle t\rangle} = g(W_a^{[l]}[a^{[l]\langle t-1\rangle}, a^{[l-1]\langle t\rangle}] + b_a^{[l]})$；受时间展开长度影响，3 层循环层即已相当深。
