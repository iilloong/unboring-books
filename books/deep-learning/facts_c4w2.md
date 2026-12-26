# Course 4 Week 2 (`c4w2`) — 深度卷积网络：实例探究 · 原书事实与公式核验表

- **原书对应**：第四门课《卷积神经网络》第 2 周，§2.1–§2.11，p.413–461（页内编号 401–449）
- **核心主题**：三大经典网络（LeNet-5 / AlexNet / VGG-16）、残差网络 ResNets 与恒等函数学习原理、1×1 卷积（Network in Network）、Inception 模块与瓶颈层计算成本压缩、GoogLeNet 辅助分支、开源实现使用、迁移学习冻结策略、数据增强与 10-Crop / 集成等视觉现状辨析。

## 关键原书数字与公式核验
1. **§2.2 经典网络（p.415–421）**
   - **LeNet-5（1998，Yann LeCun）**：输入 $32\times 32\times 1$ 灰度图 → CONV1 ($6\times 5\times 5, s=1$): $28\times 28\times 6$ → AvgPool ($f=2, s=2$): $14\times 14\times 6$ → CONV2 ($16\times 5\times 5, s=1$): $10\times 10\times 16$ → AvgPool ($f=2, s=2$): $5\times 5\times 16=400$ → FC(120) → FC(84) → 10 类输出；总参数约 **6 万**；原文用 Sigmoid/Tanh，Valid 卷积。
   - **AlexNet（2012，Krizhevsky, Sutskever, Hinton）**：输入 $227\times 227\times 3$（论文误写 224，227 刚好整除 $(227-11)/4+1=55$）→ CONV1 ($96\times 11\times 11, s=4$): $55\times 55\times 96$ → MaxPool ($3\times 3, s=2$): $27\times 27\times 96$ → CONV2 ($256\times 5\times 5$ Same，原书 p.417 文字有一处 OCR 误印 276，实际为 256): $27\times 27\times 256$ → MaxPool: $13\times 13\times 256$ → CONV3/4/5 ($384, 384, 256$, $3\times 3$ Same) → MaxPool: $6\times 6\times 256 = 9216$ → FC(4096) → FC(4096) → Softmax(1000)；约 **6000 万**参数；引入 ReLU（当年含双 GPU 拆分与现已弃用的 LRN 层）。
   - **VGG-16（2014，Simonyan & Zisserman）**：极简规整架构，全部卷积均为 $3\times 3, s=1$ Same 卷积，全部池化均为 $2\times 2, s=2$ MaxPool；输入 $224\times 224\times 3$，5 组卷积-池化通道规律翻倍 $64 \to 128 \to 256 \to 512 \to 512$，空间逐次减半 $224 \to 112 \to 56 \to 28 \to 14 \to 7$ → FC(4096) → FC(4096) → Softmax(1000)；16 个含权重层，约 **1.38 亿**参数（另有 VGG-19，性能相近）。
2. **§2.3–§2.4 残差网络 ResNet（p.422–429，何恺明等 2015）**
   - 残差块前向方程：$z^{[l+1]} = W^{[l+1]}a^{[l]} + b^{[l+1]}$，$a^{[l+1]} = g(z^{[l+1]})$，$z^{[l+2]} = W^{[l+2]}a^{[l+1]} + b^{[l+2]}$，**$a^{[l+2]} = g\bigl(z^{[l+2]} + a^{[l]}\bigr)$**（捷径加在第二层线性变换之后、ReLU 激活之前）。
   - 普通深网（Plain Network）随着深度增加，训练误差先降后升（优化退化）；ResNet 在 >100 层甚至 1000 层仍能持续降低训练误差。
   - **恒等映射机制**：在 L2 正则/权重衰减把 $W^{[l+2]}, b^{[l+2]}$ 压向 $0$ 时，因 ReLU 输出非负，有 $a^{[l+2]} = g(0 + a^{[l]}) = a^{[l]}$；学习恒等函数极其轻松，故加深网络至少不会变差。
   - 维度对齐：多数层用 Same 卷积保持等维；若维度变化（如 $128 \to 256$），改用 $a^{[l+2]} = g(z^{[l+2]} + W_s a^{[l]})$，其中 $W_s \in \mathbb{R}^{256\times 128}$（可学习投影矩阵或固定零填充）。
3. **§2.5 1×1 卷积（Network in Network，p.430–432）**
   - 对 $6\times 6\times 32$ 施加 $n_c'$ 个 $1\times 1\times 32$ 滤波器，本质是在 36 个空间位置共享一个从 32 维到 $n_c'$ 维的全连接层 + ReLU 非线性。
   - 核心功能：压缩通道数（如 $28\times 28\times 192 \to 28\times 28\times 32$，不同于池化压缩高宽）、保持通道加非线性、或扩张通道。
4. **§2.6–§2.7 Inception 模块与 GoogLeNet（p.433–442，Szegedy 等）**
   - 并行执行 $1\times 1$ (64)、$3\times 3$ Same (128)、$5\times 5$ Same (32) 与 $3\times 3$ Same MaxPool ($s=1$, 后接 $1\times 1$ 降维到 32)，沿通道拼接为 $28\times 28\times (64+128+32+32) = 28\times 28\times 256$。
   - **瓶颈层（Bottleneck）乘法成本对比**：
     - 直接 $5\times 5$（$28\times 28\times 192 \to 28\times 28\times 32$）：$28\times 28\times 32 \times 5\times 5\times 192 = 120{,}422{,}400 \approx \mathbf{1.20\text{ 亿}}$ 次乘法。
     - 经 16 通道 $1\times 1$ 瓶颈层：$28\times 28\times 16\times 192 = 2{,}408{,}448$（约 $241$ 万）$+ \; 28\times 28\times 32\times 5\times 5\times 16 = 10{,}035{,}200$（约 $1004$ 万）$= 12{,}443{,}648 \approx \mathbf{1244\text{ 万}}$ 次乘法（缩减约 **10 倍**；原书口播处近似写成 1204 万）。
   - GoogLeNet 含中间辅助 Softmax 分支，迫使隐藏层同样具备判别能力并发挥正则化防过拟合作用。
5. **§2.8–§2.11 工程实战：开源、迁移学习、数据增强与视觉现状（p.443–461）**
   - **迁移学习**（Tigger / Misty / Neither 三分类例）：数据极少→冻结全部前置层、可预先计算倒数第二层特征落盘、只训新 Softmax；数据中等→解冻后几层微调；数据极大→预训练权重作初始化全网训练。
   - **数据增强**：水平镜像、随机裁剪、旋转/剪切/扭曲、RGB 颜色偏移与 AlexNet PCA 颜色增强；大规模训练时由 CPU 多线程实时读盘增强并流水线喂给 GPU。
   - **基准竞赛技巧 vs 生产部署**：模型集成（3–15 个网络平均预测 $\hat{y}$，**切勿平均权重**）与测试时多裁剪（如 10-Crop：中心+四角 × 原图/镜像）可提点 1%–2%，但算力与内存代价高，通常仅用于竞赛/基准刷榜。
