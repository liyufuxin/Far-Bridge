# 遥远的桥 Far Bridge
#嘉立创EDA AI生态热身赛

机电协同设计审查助手。先从一个具体问题开始：PCB 改版后，四个定位孔还能对准外壳上的销吗？

名字的灵感来自《遥远的桥》。它也记录了一名机械工程学生从二维制图走向电子设计和编程的尝试。

[打开二维核孔演示](pair.html)（下载后在本地打开）

双击 index.html，保持 check.js 在同一目录。内置案例均为手写模拟数据。浏览器本地运行，无需安装依赖。选择案例后修改文本即可重新检查，切换案例会重置输入。

|点击案例|预期结果|
|---|---|
|正常改版|R1 改为 1k，通过|
|意外断连|D1 的 K 从 GND 变为 NC，拦截。把右栏 NC 改回 GND 后通过|
|漏改阻值|R1 仍为 330，拦截|
|误换封装|R1 从 0603 变为 0402，拦截|
|重复位号|第 5 行报错|

## 复现与集成

命令行已在 Node.js 26.13.0 测试，无第三方依赖。在项目目录运行 `node test.js`，预期 8 checks passed。将页面改版前、改版后和允许改动分别存为 UTF-8 文本后运行 `node check.js before.csv after.csv plan.csv`。返回码 0 通过，1 差异，2 输入错误。自动化流程应在任何非零返回码时暂停并交由人复核。建议由人提前保存目标，避免改板工具同时重写验收条件。

自定义简表仅接受如示例所示的英文逗号分列，无引号转义。每行一个位号，字母加数字，所有引脚以竖线分隔。计划字段可用 value、package、pin:K 等。按文本精确比对，要求前后位号稳定、网络名稳定且输入完整。两侧同时遗漏的引脚无法发现。NC 是示例标记。尚不能直接读嘉立创工程，未验证真实设计。详见 PLAN.md。

## 0.2 板壳配合演示

打开 fit.html。孔位偏移应显示干涉 0.0121 mm，接口偏移应显示干涉 0.4000 mm，相切时两项都提示复核，居中后余量分别为 0.20 和 1.00 mm。运行 node test.js 还会输出 6 geometry checks passed。这里的 pass 只表示无名义重叠，相切仍需复核。独立模拟，尚未从 PCB 提取数据。

## 0.3 二维核孔 · 从这里开始

打开 pair.html。先选 pins.dxf 作为定位销，offset.dxf 作为板孔，点击检查。H3 的 X 偏移应为 +0.50 mm，余量 −0.30 mm。将第二个文件换成 fixed.dxf 后复检，四孔余量均为 +0.20 mm。临界案例应显示相切。node test.js 另输出 6 DXF checks passed。

自己画图时，用毫米和同一个左下角原点。H1 至 H4 四个图层各放一个独立圆，圆心依次为 (5,5)、(55,5)、(55,35)、(5,35)。销直径 3，孔直径 3.4。把孔图的 H3 向右移动 0.5。另存为 ASCII DXF。输入只支持 ENTITIES 内 XY 平面独立 CIRCLE，忽略其他图层，不支持块、单位换算、自动对齐或公差。漏画同一对孔销无法自动发现。样图为程序生成的最简 DXF，尚未验证 AutoCAD 或 EDA 往返导出。

已用三份外部 CAD 图完成四孔板测试。在项目目录运行 `node verify-cad.js 图纸目录`，目录应包含 PCB_V1.dxf（四孔正常）、PCB_V2.dxf（H3 右移 0.50 mm）、PCB_V3.dxf（H2 缩至 Ø2.80 mm）。预期 12 项符合，原图未随源码分发。
## 0.4 真实 PCB 与 DXF 核孔

在嘉立创 EDA 专业版 4.1.126 中创建并回读 FB-01 双层机械样板。板框 60 × 40 mm，四个 Ø3.4 mm 非金属化圆孔。仓库内 fb01.json 是实际回读值。执行 `node test-fb01.js` 用三组模拟 DXF 验证 12 个孔位结果及 7 个错误输入。另可用 `node test-fb01.js 图纸目录` 复核上面的三份 AutoCAD 原图。

在 PowerShell 7 中，打开单独的空白 PCB，执行 `lceda-pro session list` 找到窗口。下面第一行查询 PCB 编号。第二行会绘图并保存，只在新建空板上执行。重开 PCB 后执行第三行导出数据。

```powershell
lceda-pro invoke --session SESSION --code 'return await eda.dmt_Pcb.getCurrentPcbInfo()' | Out-String
lceda-pro invoke --session SESSION --code-file build-fb01.eda.js --args '{"pcb":"PCB_UUID"}' | Out-String
lceda-pro invoke --session SESSION --code-file read-fb01.eda.js | Out-String | Set-Content -Encoding utf8NoBOM measured.json
node compare-fb01.js measured.json PCB_V1.dxf PCB_V2.dxf PCB_V3.dxf
```

将 SESSION 和 PCB_UUID 换成实际编号。退出码 0 表示一致，1 表示有差异，2 表示输入错误。预期 V1 一致，V2 H3 右移约 0.50 mm，V3 H2 直径减少 0.60 mm。比较方向为 DXF 减 PCB。接口返回的孔心坐标取整至 0.1 mil，单轴及孔径阈值取 0.002 mm，仅用于数据比对。此检查不计算装配间隙。

仅支持本样板零原点、固定轴向和矩形板框路径，DXF 须声明毫米，H1 至 H4 与焊盘编号一一对应。仅比较孔位与孔径，未比对 DXF 外形、制造公差或电路。工程未布线，未做 DRC。
## 0.5 板框与孔位联合核对

执行 `node board.js fb01.json wide.dxf`。这是合成案例，四孔正确，CAD 右边比 PCB 多出 0.50 mm，宽度也增加 0.50 mm。退出码 1 表示检测到差异。换成自己的图纸可一次传入多个 DXF。运行 `node test-outline.js` 验证正常、加宽、整体平移及五个异常输入。

沿用 0.4 的四孔和固定基准要求。CAD 需在 Outline 图层上提供单个闭合、无圆弧、平行坐标轴的四顶点 LWPOLYLINE。检查四条边的位置和宽高，暂不检查机壳内腔、元件高度、装卸路径。原始三份 CAD 图的板框均为 60 × 40 mm。
## 0.6 装配余量与极限偏差

打开 tolerance.html。定位孔风险案例中，把 X 偏移从 0.08 改为 0，最不利余量从 −0.04 变为 +0.04 mm。切换到「FB-01 四孔回读」可查看四个孔的结果。sample-fb01.js 是 fb01.json 的离线快照，不随工程更新。固定销心取自基准设计，销径和全部偏差为演示值。接口和上盖采用手工输入。点击导出保存输入、假设和结果。

采用固定基准下独立偏差同时取最不利值的算法。孔销径向损失等于两项直径偏差之和的一半加两项最大径向偏移。开窗仅考虑水平间隙，按宽度偏差之和的一半加水平位置误差计算损失。上盖间隙从内腔高度扣除支柱、板厚和元件高度，再扣除四项单侧偏差。零余量单独提示接触。结果不表示装配成功概率或完整三维可装卸性。

运行 `node test-tolerance.js` 检查极限、干涉、错误输入和四孔数据。
## 0.7 二维装配复核

打开 viewer.html 或执行 `node pack-view.js` 生成单文件离线版。切换 V1、V2、V3，选择孔位观察局部红色干涉区。默认 Ø3 mm 销下，V2 H3 余量 −0.30 mm，V3 H2 余量 −0.10 mm。预览按 V1 复检时保留销径，切换到基准图，不修改 CAD 或 PCB。可导入符合 0.5 约束的 DXF 并导出 JSON。执行 `node test-view.js 图纸目录` 核对三版原图。

内置数据为三份 AutoCAD 图纸的几何快照与 FB-01 回读差值。区分 CAD 减 EDA 的改版差异和 CAD 孔相对名义销的配合，后者固定以 V1 四孔设计中心为销心。仅做二维名义检查，不判断完整装卸可行性。极限偏差请另用 tolerance.html。
