# 遥远的桥 · Far Bridge

#嘉立创EDA AI生态热身赛

**PCB 通过 DRC 后，装进外壳还差多少间隙？** Far Bridge 在浏览器中读取嘉立创 EDA 工程和外壳 DXF，检查板角、定位柱、按键下的支撑筋与限位公差。让模型提出一组修改尺寸，再用原图的几何和公差在本机复算。可以导出候选 DXF，重新读入并核对结果。

**当前预览版 `2.0.0-preview.1`**　[下载评委包](https://github.com/liyufuxin/Far-Bridge/releases/download/v2.0.0-preview.1/Far-Bridge-2.0.0-preview.1-judge.zip) · [下载源码](https://github.com/liyufuxin/Far-Bridge/releases/download/v2.0.0-preview.1/Far-Bridge-2.0.0-preview.1-source.zip) · [模型补测包](https://github.com/liyufuxin/Far-Bridge/releases/download/v2.0.0-preview.1/Far-Bridge-2.0.0-preview.1-models.zip) · [全部发布文件](releases/2.0.0-preview.1/)

**稳定版 `1.9.8`**　[保留的工作台、评委包与源码](releases/1.9.8/) · [版本变更](CHANGELOG.md)

## 三步体验

1. 在电脑上完整解压评委包，用 Edge 或 Chrome 打开 `先打开这里.html`，点「打开 Far Bridge」。无需账号、网络、插件或模型密钥。
2. 同时选中 `ESP32-S3.epro2` 和 `Case-A.dxf`，一起拖入。展开「查看尺寸来源」。板厚与孔位来自板图，内腔、柱根和公差来自外壳参考图。
3. 点「模型提案」，导入演示用的 `Codex-AB.json`，生成候选图并复核。导出候选 DXF，点「更换外壳」重新读入。也可直接导入自己的 PCB，再选「外壳联检」。

## 可运行案例

| 操作 | 可核对的结果 |
|---|---|
| ① ESP32 与 A 图 | R12 内圆角干涉 0.681 mm，定位柱让板抬高约 0.200 mm |
| ② 生成并重读候选图 | 板角净距 0.147 mm，支撑筋到过孔和走线分别为 0.279 和 0.196 mm |
| ③ 把提案最后的 1.85 改成 1.86 再复核 | 最松间隙从 0.30 增至 0.31 mm，限位超限 |
| ④ 换板验证目录的 SMD 与 XY 图，再换偏移图 | 基准右移 0.32 mm，H1 孔柱径向余量变成 −0.120 mm |
| ⑤ SMD 搭配缺基准图 | 四项均待核 |

[目标验收表](ACCEPTANCE.md) · [外壳图层约定](examples/AutoCAD-图层与尺寸.md) · [操作说明与计算假设](examples/先读我.md) · [本机测试记录](docs/验证记录.md)

## 在自己的电脑上复现

直接使用单文件工作台无需安装。开发者在本仓库根目录或本版源码包中使用 Node.js 22 或更新版，运行以下命令，无需安装 npm 依赖。

```sh
node pack-studio.js
node test-all.cjs
node verify-response.cjs --task
node verify-response.cjs examples/Codex-AB.json
```

第一条生成 `Far-Bridge-2.0.0-preview.1.html`。第二条运行 25 组测试。第三条输出与工作台相同的题面。第四条复算预置提案，预期 `passed` 为 `true`。在完整 Git 仓库中还可以运行 `node verify-release.cjs` 校验发布文件。`version.js` 提供工作台、子页和报告的版本号。

## 模型与证据

将「模型提案」里的文字交给选定的模型，再把原始 JSON 粘回工作台。模型只给候选尺寸，判定由本机解析 DXF 后执行。默认不向外发送工程，复制题面前请核对几何、网络名和位号是否允许分享。

本版统一任务为 `FB20-CASE-A-r1`。按同一作品版本、题面和样例记录每家模型的名称、版本、平台、完整回答和运行证据。**本版七家补测尚未完成。** 1.8 旧样板记录与本版分开统计。[补测方法](docs/模型验证.md) · [样例题面](examples/task.txt)

## 适用范围

支持部分嘉立创工程格式、多板选择、KiCad 板图、二维与简化三维查看、元件显隐和分层透视。装配剖面可以手动补齐元件安装高度。未知项保持待核。

本例的外壳由项目为演示设计，采用约定图层的毫米文本 DXF。无外壳时支持手动起草平面内腔。支撑投影只检查可读取的过孔外盘、底层直线和按键中心。示例工程有 18 个未支持图元。请保留原图，候选文件只重建约定几何。局部试算不替代原生 DRC、强度分析、加工与实体装配验证。
