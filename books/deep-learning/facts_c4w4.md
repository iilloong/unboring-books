# Course 4 Week 4 (`c4w4`) — 人脸识别与神经风格转换 · 原书事实与公式核验表

- **原书对应**：第四门课《卷积神经网络》第 4 周，§4.1–§4.11，p.505–546（页内编号 493–534）
- **核心主题**：人脸验证（1:1）vs 人脸识别（1:K）、One-Shot 一次学习与相似度函数、Siamese 孪生网络（DeepFace）、Triplet 三元组损失与难样本挖掘（FaceNet）、二分类人脸验证与特征预计算、深层 CNN 特征可视化（Zeiler & Fergus）、神经风格迁移总/内容/风格（Gram 矩阵）代价函数（Gatys 等）、1D（心电）与 3D（CT/视频）卷积推广。

## 关键原书数字与公式核验
1. **§4.1–§4.2 人脸验证 vs 识别与 One-Shot 学习（p.505–510）**
   - 活体检测（Liveness detection）：区分真人与照片/工卡；验证为 1:1 问题，识别为 1:K 问题（在 $K=100$ 人库中，1% 的单次验证误差会放大百倍，需达到 $\ge 99.9\%$ 验证准确率）。
   - One-Shot 学习：库中每人仅 1 张照片（如 Kian / Danielle / Younes / Tian）；Softmax 分类不适用（样本极少且每加新员工都要重训）；改为学习差异函数 $d(\text{img}_1, \text{img}_2) \le \tau$。
2. **§4.3 Siamese 网络（DeepFace，p.511–512）**
   - 两个参数共享的相同 ConvNet 分别输出 128 维编码 $f(x^{(1)}), f(x^{(2)})$，定义距离 $d(x^{(1)}, x^{(2)}) = \|f(x^{(1)}) - f(x^{(2)})\|_2^2$。
3. **§4.4 Triplet 损失（FaceNet，p.513–519）**
   - 三元组 $(A, P, N)$：Anchor、Positive（同人）、Negative（异人）；引入间隔超参数 $\alpha$（如 $\alpha = 0.2$）防止平凡解 $f(x) \equiv 0$ 或全等坍缩：
     $$\|f(A) - f(P)\|^2 - \|f(A) - f(N)\|^2 + \alpha \le 0$$
     $$\mathcal{L}(A, P, N) = \max\Bigl(\|f(A) - f(P)\|^2 - \|f(A) - f(N)\|^2 + \alpha,\; 0\Bigr)$$
   - 训练阶段仍需同一人的多张照片（例：1000 人 × 10 张 = 10000 张）才能组成 $(A, P)$ 对；部署时才实现 One-Shot。
   - **难三元组挖掘（Hard Triplet Mining）**：随机三元组极易满足 $d(A,P)+\alpha \le d(A,N)$ 导致损失为 0、无梯度；必须专挑 $d(A,P) \approx d(A,N)$ 的难三元组训练。
4. **§4.5 人脸验证二分类与预计算部署（p.520–522）**
   - $\hat{y} = \sigma\bigl(\sum_{k=1}^{128} w_k |f(x^{(i)})_k - f(x^{(j)})_k| + b\bigr)$ 或 $\chi^2$ 相似度 $\frac{(f(x^{(i)})_k - f(x^{(j)})_k)^2}{f(x^{(i)})_k + f(x^{(j)})_k}$。
   - 部署加速：提前预计算并存储数据库中所有员工的 128 维编码，刷脸时仅对新图像运行一次 ConvNet。
5. **§4.6–§4.10 特征可视化与神经风格迁移（Gatys 等 2015，p.523–540）**
   - Zeiler & Fergus (2013) 层次可视化：L1 边缘/色块 → L2 纹理/条纹/圆弧 → L3 车轮/人形/蜂窝 → L4 狗脸/水/鸟爪 → L5 多样狗/键盘/文本/花朵。
   - 总代价函数：$J(G) = \alpha J_{\text{content}}(C, G) + \beta J_{\text{style}}(S, G)$；**冻结预训练网络权重，直接对生成图像 $G$ 的像素执行梯度下降** $G := G - \frac{\partial}{\partial G} J(G)$（从白噪声起步）。
   - 内容代价（选网络中间层 $l$）：$J_{\text{content}}^{[l]}(C, G) = \frac{1}{2} \|a^{[l](C)} - a^{[l](G)}\|^2$。
   - 风格矩阵（Gram 矩阵，$n_c^{[l]} \times n_c^{[l]}$ 方阵，通道间非去均值互相关）：
     $$G_{k k'}^{[l]} = \sum_{i=1}^{n_H^{[l]}} \sum_{j=1}^{n_W^{[l]}} a_{i,j,k}^{[l]} a_{i,j,k'}^{[l]}$$
     $$J_{\text{style}}^{[l]}(S, G) = \frac{1}{(2 n_H^{[l]} n_W^{[l]} n_c^{[l]})^2} \bigl\|G^{[l](S)} - G^{[l](G)}\bigr\|_F^2, \qquad J_{\text{style}}(S, G) = \sum_l \lambda^{[l]} J_{\text{style}}^{[l]}(S, G)$$
6. **§4.11 1D 与 3D 卷积推广（p.541–546）**
   - 1D（EKG 心电图）：$14\times 1 \ast 5\times 1\;(16\text{核}) \to 10\times 16 \ast 5\times 16\;(32\text{核}) \to 6\times 32$。
   - 2D（图像）：$14\times 14\times 3 \ast 5\times 5\times 3\;(16\text{核}) \to 10\times 10\times 16 \ast 5\times 5\times 16\;(32\text{核}) \to 6\times 6\times 32$。
   - 3D（CT 切片/视频动作）：$14\times 14\times 14\times 1 \ast 5\times 5\times 5\times 1\;(16\text{核}) \to 10\times 10\times 10\times 16 \ast 5\times 5\times 5\times 16\;(32\text{核}) \to 6\times 6\times 6\times 32$。
