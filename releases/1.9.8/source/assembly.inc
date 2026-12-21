<div id="dropShade" aria-hidden="true"><div><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 16v5h18v-5M12 3v13m-5-5 5 5 5-5"/></svg><b>松开，读取这份图纸</b><span>每次一份　·　嘉立创 / KiCad / DXF / ZIP</span></div></div>
<dialog id="assembly" aria-labelledby="assemblyTitle">
 <div class="stackHead"><div><strong id="assemblyTitle">装配剖面</strong><span id="stackFile"></span></div><button type="button" data-dismiss>关闭　×</button></div>
 <div class="stackSide" role="group" aria-label="安装面"><button id="faceTop" aria-pressed="true">顶面 · 上盖</button><button id="faceBottom" aria-pressed="false">底面 · 底壳</button><button id="faceRange" aria-pressed="false">反求支柱</button></div>
 <div id="singleStack">
 <div class="stackGrid">
  <div class="stackVis">
   <div class="stackResult" role="status"><span id="stackWho">元件与上盖</span><span class="stackVal"><small id="nomLabel" hidden>名义间隙</small><b id="stackGap">待补尺寸</b></span><span class="stackVal" id="limitLabel" hidden><small>最不利间隙</small><b id="limitGap"></b></span><span id="stackState"></span></div>
   <svg viewBox="0 0 620 345" id="stackSvg" role="img" aria-label="从底壳内表面垂直量到上盖内表面的局部剖面"></svg>
   <div id="stackMath"></div><div id="stackLocator" class="findParts"></div><div id="stackCompare"></div>
   <div id="packageResult" role="status"></div>
   <div id="postMap" hidden><svg id="postPlan" role="img" aria-label="支柱投影，按板图顶视坐标"></svg><div><b>支柱投影 · 顶视坐标</b><div id="mapText"></div><span>橙圈为支柱，红色为风险轮廓。</span></div></div>
   <details id="stackBatch" hidden><summary id="batchLabel"></summary><div id="batchList"></div></details>
  </div>
  <div class="stackEdit">
   <div class="stackPair"><b>装配尺寸　·　mm</b><button id="stackSample">填入示例外壳</button></div>
   <label class="stackPart"><span id="faceLabel">顶面元件</span><select id="stackPart" aria-label="选择顶面元件"></select></label>
   <div id="modelSource" hidden></div><label id="manualRow" hidden>位号<input id="stackId" maxlength="21" placeholder="如 C5" autocomplete="off"></label>
   <label><span><span id="heightLabel">元件高度</span><small id="partSource"></small></span><input id="stackBody" aria-label="元件高度" type="number" placeholder="待填写" min="0.001" step="0.001"></label>
   <label><span>PCB 板厚<small id="boardSource"></small></span><input id="stackBoard" aria-label="PCB 板厚" type="number" placeholder="待填写" min="0.001" step="0.001"></label>
   <label><span>支柱高度<small>底壳内表面到板底</small></span><input id="stackPost" aria-label="支柱高度" type="number" placeholder="待填写" min="0" step="0.001"></label>
   <label><span>内腔高度<small>底壳内表面到上盖内侧</small></span><input id="stackLid" aria-label="内腔高度" type="number" placeholder="待填写" min="0.001" step="0.001"></label>
   <div class="stackPair"><span id="caseSource"></span><button id="stackReset">重置尺寸</button></div>
   <details id="stackTol"><summary>计入尺寸公差</summary><div class="stackTols"><label>内腔 ± <input type="number" min="0" step="0.001" aria-label="内腔偏差"></label><label>支柱 ± <input type="number" min="0" step="0.001" aria-label="支柱偏差"></label><label>板厚 ± <input type="number" min="0" step="0.001" aria-label="板厚偏差"></label><label>元件 ± <input type="number" min="0" step="0.001" aria-label="元件偏差"></label></div></details>
   <details id="packageCheck">
 <summary id="packageTitle">元件专项检查</summary>
 <label>检查对象<select id="packageKind" aria-label="专项检查对象"><option value="">请选择</option><option value="cap">圆柱电容</option><option value="port">立式接口 · 垂直插拔</option></select></label>
 <div id="capFields" hidden>
  <p>核对圆心与最大外径。坐标按板图顶视，右为 +X，上为 +Y。高度填上方的装后实测值。</p>
  <div class="specFields" id="capDims"></div>
  <p id="capHint"></p>
 </div>
 <div id="portFields" hidden>
  <p>仅限沿板面法线插拔。请确认方向。按同一轴量开窗与穿窗部分最大外廓，中心偏差填最不利绝对值。</p>
  <div class="specFields" id="portDims"></div>
  <p>口面高度从 PCB 量至插口端面。可达深度指完全插合时，插头肩部允许口面内凹的最大距离。外部所需空间含插头、退拔行程和线缆弯曲余量。</p>
 </div>
 <div class="packageLibraryActions" id="packageLibraryActions" hidden><button id="packageLibraryOpen" type="button">查阅本机尺寸库</button><button id="packageLibrarySave" type="button">保存已核对尺寸</button></div>
</details>
<details id="postCheck" hidden><summary>检查支柱位置</summary>
    <div id="postGuide"></div><div class="postFields">
     <label>X<input type="number" step="any" aria-label="支柱中心 X" id="postX" placeholder="X"></label>
     <label>Y<input type="number" step="any" aria-label="支柱中心 Y" id="postY" placeholder="Y"></label>
     <label>直径<input type="number" step="0.001" min="0.001" aria-label="支柱直径" id="postD" placeholder="Ø"></label>
    </div><div id="postResult" role="status"></div>
   </details>
   <details id="holeCheck" hidden><summary>检查固定孔附近器件</summary>
    <p>按当前安装面检查固定孔圆形包络与元件轮廓的二维净距。它用于发现螺丝柱或固定孔旁边的器件风险，不判断锁螺丝产生的实际弯曲应力。</p>
    <label><span>最小保留间距<small>固定孔边缘到器件轮廓，单位 mm</small></span><input id="holeReserve" type="number" min="0" step="0.001" value="1"></label>
    <div id="holeResult" role="status"></div>
   </details>
   <div class="stackPair stackActions"><button id="stackPin" disabled>记下当前方案</button><button id="stackSave" disabled>导出剖面报告</button></div>
  </div>
 </div>
 <div class="stackFoot" id="stackScope"></div>
 </div>
 <section id="rangePanel" hidden aria-label="反求支柱高度">
  <div class="stackGrid">
   <div id="rangeVisual" class="stackVis">
    <div id="rangeTitle" role="status"><span id="rangeLabel">可选支柱高度</span><strong id="rangeValue"></strong></div>
    <div id="rangeNotice"></div>
    <svg id="rangeFig" viewBox="0 0 600 275" role="img" aria-label="双面元件与外壳的垂直间隙示意"></svg>
    <div id="rangeGaps" hidden><div><small id="rangeTopCaption"></small><b id="rangeTopGap"></b></div><div><small id="rangeBottomCaption"></small><b id="rangeBottomGap"></b></div></div>
    <div id="rangeLimits"></div><div id="rangeLocator" class="findParts"></div>
    <details id="rangeMath"><summary>计算依据</summary><div id="rangeFormula"></div></details>
   </div>
   <div class="stackEdit" id="rangeEdit">
    <div class="stackPair"><b>双面装配　·　mm</b><button id="rangeReset">重置</button></div>
    <label><span>内腔高度<small id="rangeLidSrc">底壳内侧到上盖内侧</small></span><input id="rangeLid" type="number" min="0.001" step="0.001" placeholder="待填写"></label>
    <label><span>PCB 板厚<small id="rangeBoardSrc"></small></span><input id="rangeBoard" type="number" min="0.001" step="0.001" placeholder="待填写"></label>
    <label><span>每面最小间隙<small>填 0 也排除接触</small></span><input id="rangeMargin" type="number" min="0" step="0.001" value="0"></label>
    <details id="rangeTol"><summary>计入尺寸公差</summary><div class="stackTols">
     <label>内腔 ±<input type="number" min="0" step="0.001" aria-label="内腔公差" data-range-tol="lid"></label>
     <label>板厚 ±<input type="number" min="0" step="0.001" aria-label="板厚公差" data-range-tol="board"></label>
     <label>支柱 ±<input type="number" min="0" step="0.001" aria-label="支柱公差" data-range-tol="post"></label>
     <label>顶面 ±<input type="number" min="0" step="0.001" aria-label="顶面元件公差" data-range-tol="top"></label>
     <label>底面 ±<input type="number" min="0" step="0.001" aria-label="底面元件公差" data-range-tol="bottom"></label>
    </div></details>
    <details id="rangeParts"><summary id="rangePartTitle">元件高度</summary><div id="rangeRows"></div></details>
    <div id="rangeTrial" hidden>
     <label><span>试选支柱<small id="trialHint">留空使用区间中点</small></span><input id="rangePost" type="number" min="0" step="0.001" placeholder="自动"></label>
     <input id="rangeSlider" type="range" aria-label="在可选区间内调整支柱高度" step="0.001">
     <div class="stackPair" id="rangeEnds"><span id="rangeLo"></span><button id="rangeMiddle">使用中点</button><span id="rangeHi"></span></div>
    </div>
    <div class="stackPair stackActions"><span id="rangeMode"></span><button id="rangeSave">导出选型报告</button></div>
   </div>
  </div>
  <div class="stackFoot">仅按已读元件和补填尺寸计算。支柱从底壳内表面量到 PCB 下表面。示意图合并两面最高点，柱位、引脚、线束和装卸路径需另行核对。</div>
 </section>
</dialog>
