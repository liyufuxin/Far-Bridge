<dialog id="mate" aria-labelledby="mtTitle"><div class="mcBody">
 <div class="mcHead"><div><span class="mcSign">FAR BRIDGE　 /　 装配复核</span><h2 id="mtTitle">把板图和外壳放在一起</h2></div><div class="mcBar"><button id="mtRead">更换外壳</button><button id="mtReport" class="mcPrimary">导出报告</button><button id="mtClose" aria-label="返回板图">返回板图　×</button></div></div>
 <input id="mtFile" hidden type="file" accept=".dxf"><input id="mtJSON" hidden type="file" accept=".json">
 <div id="mtSources"></div><div id="mtMsg" role="status" aria-live="polite"></div>
 <div id="mtEmpty"><h3>还缺一份外壳图。</h3><p>拖入带 FB 图层的毫米 DXF，读取内壁和装配基准。<br>有剖面线和公差要求时，才会计算相应的 Z 向间隙。</p><div class="mcBar"><button class="mcPrimary" id="mtImport">选择外壳 DXF</button><button id="mtDraft">按尺寸起草内腔</button></div></div>
 <form id="mtForm" hidden><h3>起草矩形内腔</h3><p>填写内腔净尺寸和圆角。将 PCB 外接框居中，保持方向不变。此草图仅用于平面检查。</p><div class="mcBar"><label>宽 <input type="number" step="any" min="0.001" required name="w"></label><label>高 <input type="number" step="any" min="0.001" required name="h"></label><label>内圆角 <input type="number" step="any" min="0" required name="r"></label><label>最小净距 <input type="number" step="any" min="0" required name="goal"></label><span>mm</span><button class="mcPrimary">生成草图并复核</button></div></form>
 <div id="mtMain" hidden>
  <div id="mtTabs"></div><div class="mcGrid"><div class="mcGraph"><div class="mcRow"><b id="mtFig"></b><span id="mtUnit">单位 mm</span></div><div id="mtPlot"></div><div id="mtLegend"></div></div>
  <div class="mcNumbers"><div class="mcRow"><b id="mtMetric"></b><span id="mtStatus"></span></div><output id="mtValue"></output><div id="mtData"></div><p id="mtTip"></p></div></div>
  <div class="mcBar mcActions"><div id="mtToggle"><button id="mtOld">原图</button><button id="mtNew">候选图</button></div><span id="mtInfo"></span><button id="mtAI">模型提案</button><button id="mtOut">导出候选 DXF</button></div>
  <section id="mtPanel" hidden><div class="mcRow"><b>模型提出修改尺寸，FB 在本机重算</b><button id="mtHide">收起</button></div><p>复制给已有的 AI 对话，或导入已有提案。任务含当前图纸尺寸和局部网络名。仅导出装配参考图层，原图保留。</p><div class="mcPair"><textarea readonly id="mtTask" aria-label="模型任务"></textarea><textarea id="mtReply" aria-label="候选尺寸" maxlength="16000" placeholder='粘贴 JSON，例如 {"radius":10}'></textarea></div><div class="mcBar"><button id="mtCopy">复制任务</button><span id="mtFeedback" role="status"></span><button id="mtLoad">导入提案 JSON</button><button id="mtVerify" class="mcPrimary">生成候选图并复核</button></div></section>
  <details id="mtAudit"><summary>查看尺寸来源、坐标和检查边界</summary><div id="mtAuditBody"></div></details>
 </div>
 <details id="mtHelp"><summary>自己的 AutoCAD 图怎么准备？</summary><p>保存为毫米单位的文本 DXF。在模型空间绘制，面向 PCB 顶面，X 向右、Y 向上。FB_CAVITY 放一圈闭合内壁，FB_DATUM 放一个 POINT，标出板框外接矩形左下角在图中的目标位置。直线、圆弧、圆和闭合轻量多段线均可构成内壁。此版不推断旋转和缩放。</p><p>定位柱用 FB_PIN 圆，支撑筋接触面用 FB_RIB 矩形多段线。剖面支撑线 FB_SEAT、限位线 FB_STOP、根部圆弧 FB_ROOT 采用相同的纵向基准，公差与要求请参照 Case-A.dxf 的 FB_RULE 单行文字。其他装饰层不参与检查。</p></details>
 </div></dialog>
