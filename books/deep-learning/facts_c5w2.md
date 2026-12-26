# Course 5 Week 2 (`c5w2`) — 自然语言处理与词嵌入 · 原书事实与公式核验表

- **原书对应**：第五门课《序列模型》第 2 周，§2.1–§2.10，p.595–638（页内编号 583–626）
- **核心主题**：One-Hot 局限与 300 维特征化词嵌入、t-SNE 可视化、词嵌入迁移学习、词类比推理与余弦相似度、嵌入矩阵 $E$ 查表实现、神经语言模型上下文设计、Word2Vec（Skip-Gram / CBOW / 分级 Softmax）、负采样（$K+1$ 二分类与 $f(w)^{3/4}$ 分布）、GloVe 全局词向量、情感分类（平均陷阱 vs RNN）、词嵌入三步除偏（识别偏见轴 / 中和 / 均衡）。

## 关键原书数字与公式核验
1. **§2.1–§2.2 词嵌入与迁移学习（p.595–603）**
   - 任意两个不同 One-Hot 向量内积恒为 $0$（例：$O_{5391}$ 为 `man`、$O_{9853}$ 为 `woman`），无法把 `orange juice` 泛化到 `apple juice`。
   - 300 维稠密词嵌入（示例特征：Gender / Royal / Age / Food）；迁移学习三步：① 在 1 亿～100 亿无标签文本上预训练/下载词嵌入；② 迁移到小标注集（如 NER 识别 `"Robert Lin is a durian cultivator."`）；③ 仅当下游标注集较大时才考虑微调词嵌入。
   - 与人脸编码区别：人脸网络 $f(x)$ 可编码任意未见新人脸，词嵌入针对固定词表学习查找表 $e_1 \dots e_{10000}$。
2. **§2.3 类比推理与余弦相似度（Mikolov 等 2013，p.604–608）**
   - 4 维示例：$e_{\text{man}}-e_{\text{woman}} \approx [-2, 0, 0, 0]^T \approx e_{\text{king}}-e_{\text{queen}}$。
   - 寻找最匹配词：$w = \arg\max_w \text{Sim}(e_w,\; e_{\text{king}} - e_{\text{man}} + e_{\text{woman}})$；余弦相似度 $\text{CosineSim}(u, v) = \dfrac{u^T v}{\|u\|_2 \|v\|_2}$。
   - 重要提醒：t-SNE 是高度非线性降维，300 维空间中的平行四边形关系经 t-SNE 投影到 2D 后往往不再呈现平行四边形。
3. **§2.4–§2.5 嵌入矩阵 $E$ 与上下文学习（p.609–614）**
   - $E \in \mathbb{R}^{300 \times 10000}$，数学写作 $E O_j = e_j$（例：`orange` 索引 6257），工程实现一律用 `Embedding` 查表提取第 $j$ 列，绝不做稀疏矩阵乘法。
   - Bengio 等神经语言模型：取固定前 4 词窗口拼成 $4\times 300 = 1200$ 维向量预测下一词；若只为学词嵌入，上下文也可取左右各 4 词、前 1 词或邻近随机 1 词。
4. **§2.6–§2.7 Word2Vec 与负采样（Mikolov 等 2013，p.615–624）**
   - Skip-Gram Softmax：$P(t|c) = \dfrac{e^{\theta_t^T e_c}}{\sum_{j=1}^{10000} e^{\theta_j^T e_c}}$；分母求和太慢。
   - 分级 Softmax（Hierarchical Softmax）：二叉树将开销从 $O(|V|)$ 降至 $O(\log|V|)$，高频词放浅层、低频词放深层。
   - 负采样（Negative Sampling）：$P(y=1|c,t) = \sigma(\theta_t^T e_c)$；每步仅更新 1 个正样本 + $K$ 个随机负样本（共 $K+1$ 个二分类器；小数据 $K\in[5,20]$，大数据 $K\in[2,5]$）。
   - 负样本采样分布：$P(w_i) = \dfrac{f(w_i)^{3/4}}{\sum_{j} f(w_j)^{3/4}}$（折中语料频率与均匀分布）。
5. **§2.8 GloVe（Pennington 等 2014，p.625–628）**
   - 目标函数：$\min \sum_{i,j} f(X_{ij})(\theta_i^T e_j + b_i + b_j' - \log X_{ij})^2$，约定 $f(0)=0$（跳过共现为 0 的词对），平衡高频停用词与低频词权重；$\theta, e$ 完全对称故取平均 $e_w^{(\text{final})} = \frac{e_w+\theta_w}{2}$。
   - 可逆变换不变性：$(A\theta_i)^T(A^{-T}e_j) = \theta_i^T e_j$，解释为何单个学到的坐标轴不可直接解释，但平行四边形类比依然成立。
6. **§2.9 情感分类（p.629–631）**
   - 词向量求平均/求和模型忽略词序，会被 `"Completely lacking in good taste, good service, and good ambiance."`（含 3 个 `good` 的 1 星差评）骗过；多对一 RNN + 预训练词嵌入同时捕获否定词序并泛化到未见近义词（`absent`）。
7. **§2.10 词嵌入除偏（Bolukbasi 等 2016，p.633–638）**
   - 典型偏见：`Man:Computer Programmer :: Woman:Homemaker`、`Father:Doctor :: Mother:Nurse`。
   - 三步算法：① **识别偏见方向 $g$**（对性别词对差取平均或 SVD）；② **中和（Neutralize）**非性别定义词（`doctor, babysitter`），剔除其在 $g$ 轴投影：$e_w^{\text{debiased}} = e_w - \frac{e_w\cdot g}{\|g\|^2} g$；③ **均衡（Equalize）**性别定义词对（`grandmother/grandfather, actress/actor`），将二者对称移至距无偏子空间 $g_\perp$ 等距的位置，确保与所有中和词距离严格相等。
