# 遥远的桥 · Far Bridge

#嘉立创EDA AI生态热身赛

**PCB 通过 DRC，接口也对准了，板子能从上方放进去吗？** Far Bridge 在浏览器中读取嘉立创 EDA 工程，在本机生成底壳初稿或复核配套 DXF。它能定位装入时的首次接触，给出画板 AI 可以使用的尺寸约束，再检查改回来的 PCB。

**3.0.0-rc.1 公开候选版**　[下载体验包](https://github.com/liyufuxin/Far-Bridge/releases/download/v3.0.0-rc.1/Far-Bridge-3.0.0-rc.1.zip) · [仅下载 HTML](https://github.com/liyufuxin/Far-Bridge/releases/download/v3.0.0-rc.1/Far-Bridge-3.0.0-rc.1.html) · [使用说明](coop/README.md) · [版本与校验](releases/3.0.0-rc.1/README.md)

### 第一次打开

解压后用 Chrome 或 Edge 打开 `Far-Bridge-3.0.0-rc.1.html`。无需登录或联网，演示中也可以直接点顶部的「垂直装入」。

1. 选「示例 A · 长母座」，点「播放装入」。六项静态检查均通过，下降时 J1 却会碰到窗口上方的实壁，距落座还有 **5.400 mm**。把光标放在白圈上滚动，可放大查看接触点。
2. 切换「示例 B · 短母座」再播放。同一个窗口，模拟母座前端收回 1.250 mm，板子能沿这条路径落座。
3. 关闭试装，点「双接口改版」。按提示移动开孔，查看隔墙为什么少了 **0.100 mm**，再比较改对和移错接口的两块板。

试自己的文件时点「检查我的工程」。只有 PCB 可选择「用这块板生成底壳」。请核对假设尺寸、孔位、支撑和元件高度。垂直装入按已读几何和名义尺寸检查一条固定路径，缺失信息会列为待核。演示副本不能直接投产。旧改版任务 JSON 请用原版本打开。

开发者从仓库根目录运行 `node coop/verify.cjs` 和 `node coop/build.cjs coop/dist`。3.0 版本号在 `coop/settings.json`。源码与样例随[本版标签](https://github.com/liyufuxin/Far-Bridge/releases/tag/v3.0.0-rc.1)提供。

## 2.0.0 稳定版与历史实测

下方的评委包、七家模型答复、宣传片和复现步骤对应 2.0.0。3.0 仅在原题上复算历史答复，未重新统计厂商实测。

**正式版 `2.0.0`**　[单文件工作台](Far-Bridge-2.0.0.html) · [评委包](releases/2.0.0/Far-Bridge-2.0.0-judge.zip) · [源码](releases/2.0.0/Far-Bridge-2.0.0-source.zip) · [模型补测包](releases/2.0.0/Far-Bridge-2.0.0-models.zip)

**[下载宣传片 · 03:18 · 1080p60](https://github.com/liyufuxin/Far-Bridge/releases/download/v2.0.0/Far-Bridge-2.0.0.mp4?cut=12)**　[七家实测与复算方法](docs/七家实测.md) · [GitHub Release](https://github.com/liyufuxin/Far-Bridge/releases/tag/v2.0.0)

连接 PCB 设计与机械装配之间的那0.1mm

**历史预览版 `2.0.0-preview.1`**　[保留的文件与摘要](releases/2.0.0-preview.1/)

**历史版 `1.9.8`**　[保留的工作台、评委包与源码](releases/1.9.8/) · [版本变更](CHANGELOG.md)

### 三步体验

1. 在电脑上完整解压评委包，用 Edge 或 Chrome 打开 `先打开这里.html`，点「打开 Far Bridge」。无需账号、网络、插件或模型密钥。
2. 同时选中 `ESP32-S3.epro2` 和 `Case-A.dxf`，一起拖入。展开「查看尺寸来源」。板厚与孔位来自板图，内腔、柱根和公差来自外壳参考图。
3. 点「模型提案」，导入演示用的 `Codex-AB.json`，生成候选图并复核。导出候选 DXF，点「更换外壳」重新读入。也可直接导入自己的 PCB，再选「外壳联检」。

### 可运行案例

| 操作 | 可核对的结果 |
|---|---|
| ① ESP32 与 A 图 | R12 内圆角干涉 0.681 mm，定位柱让板抬高约 0.200 mm |
| ② 生成并重读候选图 | 板角净距 0.147 mm，支撑筋到过孔和走线分别为 0.279 和 0.196 mm |
| ③ 把提案最后的 1.85 改成 1.86 再复核 | 最松间隙从 0.30 增至 0.31 mm，限位超限 |
| ④ 换板验证目录的 SMD 与 XY 图，再换偏移图 | 基准右移 0.32 mm，H1 孔柱径向余量变成 −0.120 mm |
| ⑤ SMD 搭配缺基准图 | 四项均待核 |

[目标验收表](ACCEPTANCE.md) · [外壳图层约定](examples/AutoCAD-图层与尺寸.md) · [操作说明与计算假设](examples/先读我.md) · [本机测试记录](docs/验证记录.md)

### 在自己的电脑上复现

直接使用单文件工作台无需安装。开发者在本仓库根目录或本版源码包中使用 Node.js 22 或更新版，运行以下命令，无需安装 npm 依赖。

```sh
node pack-studio.js
node test-all.cjs
node verify-response.cjs --task
node verify-response.cjs examples/Codex-AB.json
```

第一条生成 `Far-Bridge-2.0.0.html`。第二条运行 28 组测试。第三条输出与工作台相同的题面。第四条复算预置提案，预期 `passed` 为 `true`。在完整 Git 仓库中还可以运行 `node verify-release.cjs` 校验发布文件。`version.js` 提供工作台、子页和报告的版本号。

### 模型与证据

将「模型提案」里的文字交给选定的模型，再把原始 JSON 粘回工作台。模型只给候选尺寸，判定由本机解析 DXF 后执行。默认不向外发送工程，复制题面前请核对几何、网络名和位号是否允许分享。

本版以 `FB20-CASE-A-r2` 复核七家模型的七份原答。28 项本机检查通过，7 份候选 DXF 回读一致。完整仓库可运行 `node verify-seven.cjs` 重现结果。OpenAI 具体作答型号待核，截图未完整显示每次输入的题面与作答时间。实测采用手动传递文本的方式，未验证七家 API 直连。旧任务和预置提案单独记录。

[逐项结果与证据范围](docs/七家实测.md) · [验证方法](docs/模型验证.md) · [样例题面](examples/task.txt)

### 适用范围

支持部分嘉立创工程格式、多板选择、KiCad 板图、二维与简化三维查看、元件显隐和分层透视。专业版工程中可预览由多层无网络实心填充定义的单一闭合板内镂空。安装孔边距和单根圆柱投影考虑已识别镂空，支撑筋跨槽需另行复核。装配剖面可以手动补齐元件安装高度。未知项保持待核。

本例的外壳由项目为演示设计，采用约定图层的毫米文本 DXF。无外壳时支持手动起草平面内腔。支撑投影只检查可读取的过孔外盘、底层直线和按键中心。示例工程有 18 个未支持图元。请保留原图，候选文件只重建约定几何。局部试算不替代原生 DRC、强度分析、加工与实体装配验证。
