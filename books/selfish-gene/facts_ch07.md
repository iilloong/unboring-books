# 第 07 章事实与数学核验表：好人终有好报——重复囚徒困境

## 1. 核心学术来源与原著坐标
- **原著对应**：
  - Richard Dawkins, *The Selfish Gene*, Chapter 10: "You Scratch My Back, I'll Ride on Yours"（1976 初版：互惠利他、吸血鸟/清洁鱼与群居合作基础）。
  - Richard Dawkins, *The Selfish Gene*, Chapter 12: "Nice Guys Finish First"（1989 修订版新增核心章节：系统引入阿克塞尔罗德锦标赛、重复囚徒困境、一战壕沟「自己活也让别人活」以及威尔金森 1984 吸血蝙蝠实证）。
- **奠基与关键论文**：
  - Robert L. Trivers (1971), "The Evolution of Reciprocal Altruism", *The Quarterly Review of Biology*, 46(1): 35–57（首次系统提出互惠利他理论，分析清洁鱼、报警鸣叫与人类互惠情绪机制）。
  - Robert Axelrod & William D. Hamilton (1981), "The Evolution of Cooperation", *Science*, 211(4489): 1390–1396（计算机锦标赛、未来阴影 $w^*$ 门槛定理与聚类入侵理论）。
  - Robert Axelrod (1984), *The Evolution of Cooperation*, Basic Books（两轮计算机锦标赛完整生态演化分析、TFT 四大性质与一战壕沟案例）。
  - Gerald S. Wilkinson (1984), "Reciprocal food sharing in the vampire bat", *Nature*, 308: 181–184（哥斯达黎加普通吸血蝙蝠 *Desmodus rotundus* 非亲缘反哺与非线性饥饿曲线实证）。
  - Tony Ashworth (1980), *Trench Warfare 1914–1918: The Live and Let Live System*, Macmillan（一战西线静态壕沟自发停火机制史料）。
  - Martin A. Nowak & Karl Sigmund (1992), "Tit for tat in heterogeneous populations", *Nature*, 355: 250–253（宽容型 Generous TFT 分析）；Martin A. Nowak & Karl Sigmund (1993), "A strategy of win-stay, lose-shift that outperforms tit-for-tat in the Prisoner's Dilemma game", *Nature*, 364: 56–58（噪音环境下 Pavlov / WSLS 战胜 TFT 与 GTFT 的经典证明）。
  - William H. Press & Freeman J. Dyson (2012), "Iterated Prisoner's Dilemma contains strategies that dominate any evolutionary opponent", *PNAS*, 109(26): 10409–10413（零行列式策略 ZD 与勒索型策略；后续 Stewart & Plotkin 2013、Adami & Hintze 2013 指出勒索策略在大型演化种群中无法自我稳定，反而是慷慨型 ZD 更具演化稳定性）。
  - Martin A. Nowak & Karl Sigmund (1998, 2005), *Nature*（大型陌生人社会中的间接互惠 Indirect Reciprocity 与声誉形象分 Image Scoring）。

## 2. 囚徒困境（Prisoner's Dilemma）收益结构严格核验

### 2.1 记分符号与两大定义条件
设两名玩家同时选择合作（C）或背叛（D），行玩家的单轮收益记为：
- 双方合作（C, C）：$R$（Reward，合作奖赏）
- 己方背叛、对方合作（D, C）：$T$（Temptation，背叛诱惑）
- 双方背叛（D, D）：$P$（Punishment，互相背叛惩罚）
- 己方合作、对方背叛（C, D）：$S$（Sucker's payoff，傻瓜代价）

重复囚徒困境（IPD）必须同时满足两条不等式：
1. **单局背叛严格占优且互助优于互背**：
   $$T > R > P > S$$
   在单次博弈中，无论对手出 C（$T > R$）还是出 D（$P > S$），出 D 永远严格优于出 C；因此唯一纳什均衡是（D, D），双方落入次优陷阱 $P < R$。
2. **防止交替剥削压过稳定互助**：
   $$2R > T + S$$
   保证双方长期（C, C）的轮均收益 $R$ 严格高于轮流背叛（D, C）/（C, D）的轮均收益 $\frac{T+S}{2}$。

### 2.2 阿克塞尔罗德经典基准记分
- $T = 5,\quad R = 3,\quad P = 1,\quad S = 0$
- 检验条件 1：$5 > 3 > 1 > 0$（成立）。
- 检验条件 2：$2R = 6 > 5 + 0 = T + S$（成立）。

## 3. 未来阴影门槛 $w^*$ 严格推导（Axelrod & Hamilton, 1981）

设双方每结束一轮后，下一轮继续重逢的概率为 $w \in [0, 1)$（亦称折现因子或「未来阴影」），预期交手轮数为 $\mathbb{E}[N] = \frac{1}{1-w}$。计算三种策略对抗「一报还一报（TFT）」的无限期折现总分 $V$ 与折现轮均分 $\bar{v} = (1-w)V$：

1. **TFT 对 TFT**：每轮皆为（C, C），得 $R$：
   $$V(\text{TFT}, \text{TFT}) = R + wR + w^2 R + \cdots = \frac{R}{1-w}, \qquad \bar{v} = R$$
2. **ALLD（永远背叛）对 TFT**：首轮（D, C）得 $T$，第 2 轮起永久（D, D）得 $P$：
   $$V(\text{ALLD}, \text{TFT}) = T + wP + w^2 P + \cdots = T + \frac{wP}{1-w}, \qquad \bar{v} = (1-w)T + wP$$
   TFT 抵御 ALLD 入侵的条件 $V(\text{TFT}, \text{TFT}) \ge V(\text{ALLD}, \text{TFT})$ 等价于：
   $$R \ge (1-w)T + wP \iff w \ge w_1 = \frac{T - R}{T - P}$$
3. **CDCD（交替背叛：首轮 D、次轮 C、循环）对 TFT**：首轮（D, C）得 $T$，次轮（C, D）得 $S$，之后两轮一循环：
   $$V(\text{CDCD}, \text{TFT}) = T + wS + w^2 T + w^3 S + \cdots = \frac{T + wS}{1 - w^2}, \qquad \bar{v} = \frac{T + wS}{1 + w}$$
   TFT 抵御交替背叛的条件 $V(\text{TFT}, \text{TFT}) \ge V(\text{CDCD}, \text{TFT})$ 等价于：
   $$R(1 + w) \ge T + wS \iff w \ge w_2 = \frac{T - R}{R - S}$$
   - **关键推论**：$w_2 < 1 \iff T - R < R - S \iff 2R > T + S$。一旦 $2R \le T + S$（例如 $T=9, R=3, P=1, S=0$ 时 $w_2 = 6/3 = 2 > 1$），交替背叛对 TFT 在任何 $w \in [0, 1)$ 下都占优，印证了条件 2 的必要性。

4. **综合稳定门槛（Axelrod 定理）**：
   TFT 成为集体稳定策略（能抵御所有突变体入侵）的充要条件为：
   $$w \ge w^* = \max\left(\frac{T - R}{T - P},\ \frac{T - R}{R - S}\right)$$
   - **经典值 $(5, 3, 1, 0)$ 核验**：
     - 防 ALLD 门槛：$w_1 = \frac{5-3}{5-1} = \frac{2}{4} = 50.0\%$；
     - 防交替背叛门槛：$w_2 = \frac{5-3}{3-0} = \frac{2}{3} \approx 66.7\%$；
     - 总门槛：$w^* = \frac{2}{3} \approx 66.7\%$。
   - **典型探测点核验**（经典值下）：
     - $w = 10\%$（预期 $1.11$ 轮）：$\bar{v}(\text{TFT})=3.00 < \bar{v}(\text{CDCD})=4.55 < \bar{v}(\text{ALLD})=4.60$，背叛横行。
     - $w = 60\%$（灰区 $w_1 < w < w_2$）：$\bar{v}(\text{ALLD})=2.60 < \bar{v}(\text{TFT})=3.00 < \bar{v}(\text{CDCD})=3.125$，压住 ALLD 却防不住交替剥削。
     - $w = 90\%$（预期 $10$ 轮）：$\bar{v}(\text{ALLD})=1.40 < \bar{v}(\text{CDCD})=2.63 < \bar{v}(\text{TFT})=3.00$，总分 $V(\text{TFT})=30.0$ 远超 $V(\text{ALLD})=14.0$。

## 4. 阿克塞尔罗德锦标赛与噪音生态核验

### 4.1 锦标赛史实与 TFT 四大特征
- **第一轮（1979–1980）**：14 个参赛程序 + 1 个随机策略（每对打 200 轮）。多伦多大学数理心理学家阿纳托尔·拉波波特（Anatol Rapoport）提交的仅 4 行代码程序 **Tit-for-Tat（一报还一报）** 夺冠。
- **第二轮（1980）**：62 个来自六国的参赛程序 + 1 个随机策略（每轮后以 $w = 0.99654$ 概率继续，平均约 151 轮），参赛者已知首轮结果且不少人试图专门克制 TFT，结果 Rapoport 的 TFT **再次夺冠**。
- **TFT 获胜的四大性质（Axelrod, 1984）**：
  1. **善良（Nice）**：绝不首先背叛；
  2. **可激怒 / 报复（Retaliatory）**：对方一旦背叛，立刻回击，不被白嫖；
  3. **宽容（Forgiving）**：对方恢复合作后立刻停止惩罚，避免无休止血仇；
  4. **清晰（Clear）**：规则一眼可懂，对方能迅速摸清合作最划算。
- **非零和悖论**：TFT 在任何单场一对一对局中都**不可能**得分超过对手（最多打平，遇先手背叛者还少 1 次 $T-S$）；但它靠与众多善良策略稳定刷出大量 $R=3$，靠累积总分夺冠。

### 4.2 误传噪音 $\eta$ 与策略生态演化
设每次意图执行时，有概率 $\eta \in [0, 0.20]$ 发生动作翻转（C 误传为 D 或 D 误传为 C）：
- **纯 TFT 的血仇脆弱性**：两台 TFT 相遇时，哪怕单方出现一次误传，就会触发（C, D）→（D, C）→（C, D）的往复报复回声，直到下一次噪音偶然打断；在任意 $\eta > 0$ 的长期极限下，两台 TFT 的平稳分布落向四结局均等，轮均得分跌至 $\frac{T+R+P+S}{4} = 2.25$。
- **冷酷触发（Grim）的崩溃**：一次误传便永久锁死互相背叛，长期轮均得分逼近 $P=1$（含噪音约 $1.29$），在噪音下崩塌最快。
- **宽容两报还一报（TF2T）**：容忍单次孤立背叛、连续两次才回击；面对 $\eta = 10\%$ 误传时，连错两次概率仅 $\eta^2 = 1\%$，互碰均分仍高达 $\sim 2.85$，迅速碾压 TFT 与 Grim；但对无噪音蓄意剥削者略吃亏。
- **赢留输变（Pavlov / WSLS，Nowak & Sigmund 1993）**：上轮拿 $R$ 或 $T$（双方同出或占便宜）则保持，拿 $S$ 或 $P$（吃亏或互背）则变招（即双方同出则下轮出 C，异出则下轮出 D）。
  - 噪音自纠：一次误传（C, D）→ 下轮同输转（D, D）→ 下轮同输恢复（C, C），2 步自动复位；在 $\eta = 10\%$ 下平稳互碰均分为 $0.82(2.89) + 0.18(1.29) \approx 2.60$，胜过 TFT 的 $2.25$；
  - 防止老实人漂变：噪音触发后能持续收割 ALLC（甚至周期性收割 TF2T），弥补了 TFT 无法防止 ALLC 中性漂变的缺陷；
  - 短板：对抗 ALLD 时会反复 C-D 交替被收割（仅得 $(S+P)/2 = 0.5$，而 ALLD 得 $(T+P)/2 = 3.0$），因此在 ALLD 占绝对多数的初期环境里无法独立破局。
- **抱团入侵门槛（Clustering）**：即使在全 ALLD 海洋里，只要一小撮 TFT（占比 $p > \frac{1}{2M - 3}$，$M=30$ 轮时仅需 $>1.75\%$）能够彼此相遇或形成小集群，就能靠互助红利反客为主。

## 5. 生物学经典实证与现代科学边界

### 5.1 普通吸血蝙蝠（*Desmodus rotundus*，Wilkinson 1984）
- 觅食失败风险高：成年个体每晚约 7%–8% 概率空手而归，不足两岁的幼蝠失败率高达约 33%。
- 致命饥饿悬崖：连续约 60–72 小时（约 3 晚）未进血即会饿死。
- **非线性边际收益（正和互惠引擎）**：体重衰减呈减速曲线，饱腹个体反哺约 5%–10% 体重的鲜血，只缩短自己约 6–12 小时的耐饥时间（代价小），却能让濒临 60 小时死亡线的伙伴延长约 18–24 小时生命（收益极大，直接活到明晚再觅食）。
- 威尔金森在哥斯达黎加的野外观察与圈养实验证实，血缘之外的长期同巢伙伴间存在显著定向互惠：个体优先反哺过去曾喂过自己的伙伴，拒绝向长期白嫖者吐血。

### 5.2 清洁鱼（*Labroides dimidiatus*，Trivers 1971）与一战壕沟（Ashworth 1980; Axelrod 1984）
- **清洁隆头鱼与大鱼客户**：大型掠食鱼游入清洁站任由小鱼钻进鳃部和口腔啄食寄生虫，完事后并不顺口吞掉小鱼——因为大鱼反复造访同一固定清洁站（极高 $w$），吞掉小鱼只赚一顿微小零食，却永远失去长期除虫服务。
- **一战西线壕沟「自己活也让别人活」**：1914–1918 年间相对静止的战线上，对峙营连长期面对同一批敌军（高 $w$），双方自发在吃饭时间、物资补给时段与雨天停火，甚至故意把炮弹打偏到固定空地以敷衍上级；一旦某侧越界开火，对侧便以成比例的精准回击惩罚（高度类似 TFT）。军方高层最终通过「高频轮换防区」和「强制夜间突袭」刻意砍断双方重逢概率 $w$，才重新迫使前线陷入血战。

### 5.3 科学边界与后续修正
1. **零行列式策略（Zero-Determinant Strategies，Press & Dyson 2012）**：在固定二人重复囚徒困境中，存在能单方面锁定双方收益线性关系的「勒索型策略」，迫使对方只能以更低分成陪跑；但后续演化动力学研究（Stewart & Plotkin 2013；Adami & Hintze 2013）表明，勒索策略互碰得分低、在演化大种群中并不稳定，反而是**慷慨型 ZD 策略**与合作均衡更耐打。
2. **大型陌生人社会的直接互惠失灵**：当群体扩大到数千万人、多数交易变成一锤子买卖（$w \to 0$）时，个人记忆与直接报复双双失灵，必须依靠**间接互惠（声誉/信用分，Nowak & Sigmund 1998）**、第三方仲裁与契约制度接棒。
3. **非对称权力与噪音成本**：真实世界里，双方重逢概率 $w$ 与识别误差 $\eta$ 往往不对等，且惩罚本身也耗费成本（昂贵惩罚的二阶搭便车问题），不可把 4 行 TFT 代码当成放之四海而皆准的万能处世公式。
