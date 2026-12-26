# 第一门课 · 第 2 周《神经网络的编程基础》事实与数值核验表

来源：`Deeplearning深度学习笔记v5.72.pdf` 第 30–89 页（§2.1–§2.18）

| 节号 | 页码 | 核心核验内容与精确数值 |
|---|---|---|
| 2.1 | p.30–34 | 猫/非猫二分类（1/0）；RGB 3 通道；$64\times 64\times 3 \Rightarrow n_x = 12{,}288$；示意小矩阵 $5\times 4$；样本按列堆叠 $X\in\mathbb{R}^{n_x\times m}$ (`X.shape == (n_x, m)`)，$Y\in\mathbb{R}^{1\times m}$ (`Y.shape == (1, m)`) |
| 2.2 | p.35–36 | $\hat{y} = P(y=1\mid x) = \sigma(w^T x + b)$，$\sigma(z)=\frac{1}{1+e^{-z}}$；$w\in\mathbb{R}^{n_x}$ 与实数 $b$ 分开表示而非合入 $\theta_0$ |
| 2.3 | p.37–38 | 单样本损失 $\mathcal{L}(\hat{y},y) = -\bigl(y\log\hat{y}+(1-y)\log(1-\hat{y})\bigr)$；全集代价 $J(w,b)=\frac{1}{m}\sum_{i=1}^m \mathcal{L}(\hat{y}^{(i)},y^{(i)})$；不用平方误差因其在逻辑回归下非凸、有多个局部最优 |
| 2.4 | p.39–42 | 凸碗全局最优；更新规则 $w := w - \alpha \frac{\partial J}{\partial w},\; b := b - \alpha \frac{\partial J}{\partial b}$；单变量用 $d$，多变量偏导用 $\partial$；斜率 $>0$ 向左、$<0$ 向右 |
| 2.5–2.6 | p.43–47 | 4 个微扰导数示例（$\Delta a = 0.001$）：$3a \to 3$（$a=2: 6\to 6.003$；$a=5: 15\to 15.003$）；$a^2 \to 2a$（$a=2\Rightarrow 4$，$a=5\Rightarrow 10$）；$a^3 \to 3a^2$（$a=2: 8\to 8.012$，斜率 12）；$\ln a \to 1/a$（$a=2: 0.69315\to 0.69365$，斜率 0.5） |
| 2.7–2.8 | p.48–54 | 计算图 $J(a,b,c)=3(a+bc)$，设 $u=bc, v=a+u, J=3v$；在 $a=5,b=3,c=2$ 处：$u=6, v=11, J=33$；反向导数 $dv=3, da=3, du=3, db=6, dc=9$；代码中以 `dvar` 表示 $\frac{dJ}{d\text{var}}$ |
| 2.9 | p.55–57 | 单样本逻辑回归计算图（$n_x=2$）：$da = -\frac{y}{a}+\frac{1-y}{1-a}$，$\frac{da}{dz}=a(1-a)$，链式法则相乘化简得 $dz = a - y$；$dw_1 = x_1 dz,\; dw_2 = x_2 dz,\; db = dz$ |
| 2.10 | p.58–60 | $m$ 样本显式双层循环（外层遍历 $m$ 样本，内层遍历 $n_x$ 特征），求平均后更新 $w, b$ |
| 2.11–2.12 | p.61–67 | 1,000,000 维点积对比：`np.dot(a,b)` 约 **1.5 ms** vs `for` 循环约 **500 ms**（约 **300×** 加速，相当于 1 分钟 vs 5 小时）；CPU/GPU 的 SIMD 指令；内置向量化函数 `np.dot, np.exp, np.log, np.abs, np.maximum` |
| 2.13–2.14 | p.68–73 | 5 行全向量化前向与反向传播：$Z = w^T X + b$ (`(1,m)`)，$A = \sigma(Z)$ (`(1,m)`)，$dZ = A - Y$ (`(1,m)`)，$dw = \frac{1}{m} X dZ^T$ (`(n_x,1)`)，$db = \frac{1}{m}\text{sum}(dZ)$ |
| 2.15 | p.74–77 | 食物 100g 卡路里 3×4 矩阵（Apples, Beef, Eggs, Potatoes × Carb, Protein, Fat）：`[[56.0, 0.0, 4.4, 68.0], [1.2, 104.0, 52.0, 8.0], [1.8, 135.0, 99.0, 0.9]]`；`cal = A.sum(axis=0)` 得 `[59.0, 239.0, 155.4, 76.9]`；`A / cal.reshape(1,4)` 利用广播得到百分比；`reshape` 为 $O(1)$ |
| 2.16 | p.78–81 | `np.random.randn(5)` 生成 shape `(5,)` 的 rank-1 一维数组，`a.T` 形状不变，`np.dot(a, a.T)` 返回标量而非 $5\times 5$ 矩阵；建议始终用 `(5,1)` 或 `(1,5)` 配合 `assert(a.shape == (5,1))` 与 `reshape` |
| 2.17 | p.82–85 | Jupyter Notebook 实操要点：`Shift+Enter` 运行 cell、前置导入单元格必须先执行、异常时 Kernel Restart |
| 2.18 | p.86–89 | 选修证明：合并条件概率 $p(y\mid x)=\hat{y}^y(1-\hat{y})^{1-y}$，取对数得 $-L(\hat{y},y)$；i.i.d. 联合似然 $\prod_{i=1}^m p(y^{(i)}\mid x^{(i)})$ 最大化等价于最小化 $J(w,b)=\frac{1}{m}\sum_{i=1}^m \mathcal{L}(\hat{y}^{(i)},y^{(i)})$ |
