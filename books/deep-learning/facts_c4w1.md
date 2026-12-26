# Course 4 Week 1 (`c4w1`) — 卷积神经网络基础 · 原书事实与公式核验表

- **原书对应**：第四门课《卷积神经网络（Convolutional Neural Networks）》第 1 周，§1.1–§1.11，p.359–412（页内编号 347–400）
- **核心主题**：计算机视觉维度挑战、2D 边缘检测与可学习滤波器、Padding（Valid/Same）、步长 Stride 与向下取整公式、互相关 vs 数学卷积、3D 立体卷积与多通道堆叠、单层卷积参数量与张量符号规范、Max/Average Pooling、类 LeNet-5 经典架构与激活/参数分布、参数共享与稀疏连接。

## 关键原书数字与公式核验
1. **§1.1 全连接参数灾难（p.361）**
   - $64 \times 64 \times 3 = 12{,}288$ 维；$1000 \times 1000 \times 3 = 3{,}000{,}000$（300 万）维。
   - 若第一隐藏层有 $1000$ 个神经元，全连接权重矩阵 $W^{[1]}$ 尺寸为 $1000 \times 3\text{M} = 30\text{ 亿}$ 个参数。
2. **§1.2–§1.3 边缘检测与经典滤波器（p.363–373）**
   - $6 \times 6$ 经典数字矩阵与垂直边缘核 $\begin{bmatrix}1&0&-1\\1&0&-1\\1&0&-1\end{bmatrix}$ 卷积输出 $4 \times 4$：首行 $[-5, -4, 0, 8]$，次行 $[-10, -2, 2, 3]$，末元素 $-16$。
   - 亮→暗阶跃（左 10 右 0）与垂直核卷积：中间两列输出 $+30$（正边）；暗→亮翻转（左 0 右 10）输出 $-30$（负边）。
   - 棋盘亮块（左上 3×3 与右下 3×3 为 10，其余 0）与水平核 $\begin{bmatrix}1&1&1\\0&0&0\\-1&-1&-1\end{bmatrix}$ 卷积：出现 $+30$、$+10$（过渡带）、$-30$。
   - **Sobel 垂直滤波器**：$\begin{bmatrix}1&0&-1\\2&0&-2\\1&0&-1\end{bmatrix}$；**Scharr 垂直滤波器**：$\begin{bmatrix}3&0&-3\\10&0&-10\\3&0&-3\end{bmatrix}$。
   - 深度学习核心思想：把 $3 \times 3$ 核的 9 个元素设为可学习参数 $w_1 \dots w_9$，由反向传播自动学习任意角度与语义特征。
3. **§1.4 Padding 与 §1.5 Stride（p.374–382）**
   - 输出尺寸通式：$n_{\text{out}} = \left\lfloor \frac{n + 2p - f}{s} \right\rfloor + 1$。
   - Valid 卷积：$p = 0$，输出 $(n-f+1)\times(n-f+1)$；Same 卷积（$s=1$）：$p = (f-1)/2$（故 $f$ 通常取奇数 1, 3, 5, 7 以保证对称填充与明确中心像素）。
   - Stride 实例（p.378–380）：$7 \times 7$ 输入，$f=3, p=0, s=2 \Rightarrow \lfloor(7-3)/2\rfloor+1 = 3 \times 3$，输出元素为 $[91, 100, 83;\; 69, 91, 127;\; 44, 72, 74]$。
   - 深度学习惯例不做 $180^\circ$ 核翻转（数学严格称为**互相关 cross-correlation**），仅在信号处理严格卷积中翻转以满足结合律 $(A*B)*C=A*(B*C)$。
4. **§1.6–§1.7 3D 立体卷积与单层符号（p.383–393）**
   - $n \times n \times n_c \;\ast\; f \times f \times n_c \;\text{(共 } n_c' \text{ 个核)} \to \left(\lfloor\frac{n+2p-f}{s}\rfloor+1\right) \times \left(\lfloor\frac{n+2p-f}{s}\rfloor+1\right) \times n_c'$。
   - 过滤器通道数必须等于输入通道数 $n_c^{[l-1]}$；输出通道数等于过滤器个数 $n_c^{[l]}$。
   - 单层参数量：$W^{[l]}:(f^{[l]}, f^{[l]}, n_c^{[l-1]}, n_c^{[l]})$，$b^{[l]}:(1,1,1,n_c^{[l]})$，总参数 $= (f^{[l]2} n_c^{[l-1]} + 1) n_c^{[l]}$。
   - 原书练习（p.390）：10 个 $3 \times 3 \times 3$ 过滤器 → 每个 $27 + 1 = 28$ 参数，总计 $280$ 个参数，与输入图像分辨率（$1000\times 1000$ 或 $5000\times 5000$）完全无关。
   - 小批量激活张量：$A^{[l]}: (m, n_H^{[l]}, n_W^{[l]}, n_c^{[l]})$（NHWC 惯例）。
5. **§1.8 简单 ConvNet 示例（p.394–397）**
   - 输入 $39\times 39\times 3 \xrightarrow{f=3,s=1,p=0,10\text{核}} 37\times 37\times 10 \xrightarrow{f=5,s=2,p=0,20\text{核}} 17\times 17\times 20 \xrightarrow{f=5,s=2,p=0,40\text{核}} 7\times 7\times 40$，展平为 $1960$ 维接 Logistic/Softmax。
6. **§1.9 池化层（p.398–402）**
   - 原书 $4\times 4$ Max Pooling（$f=2, s=2$）：输出 $\begin{bmatrix}9&2\\6&3\end{bmatrix}$；同矩阵 Average Pooling 输出 $\begin{bmatrix}3.75&1.25\\4&2\end{bmatrix}$。
   - 通道独立池化：$n_c$ 不变；超参数只有 $f, s$（极少用 $p$），**零可学习参数**。
7. **§1.10 类 LeNet-5 架构（p.403–408）**
   - $32\times 32\times 3$ (3072) → CONV1 ($f=5,s=1,6$ 核): $28\times 28\times 6$ (4704) → POOL1 ($f=2,s=2$): $14\times 14\times 6$ (1176) → CONV2 ($f=5,s=1,16$ 核): $10\times 10\times 16$ (1600) → POOL2 ($f=2,s=2$): $5\times 5\times 16$ (400) → FC3 (120, $400\times 120+120=48{,}120$ 参数) → FC4 (84, $120\times 84+84=10{,}164$ 参数) → Softmax (10, $84\times 10+10=850$ 参数)。
   - 注：p.409 讲解参数对比时，原书对 $5\times 5$ 单个二维平面举了 $(25+1)\times 6=156$ 的简化示意，而在三通道 RGB 输入下实际精确参数量为 $(5\times 5\times 3 + 1)\times 6 = 456$；全连接等价层为 $4704\times 3072 \approx 1445\text{ 万}$（原书文字有一处笔误写成了 4074）。教材正文精确标注两者差异以消歧。
8. **§1.11 为什么使用卷积（p.409–412）**
   - 两大机制：**参数共享（Parameter Sharing）** 与 **稀疏连接（Sparsity of Connections）**，并自然赋予网络**平移不变性（Translation Invariance）**。
