<div id="dropShade" aria-hidden="true"><div><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 16v5h18v-5M12 3v13m-5-5 5 5 5-5"/></svg><b>松开，读取这份图纸</b><span>每次一份　·　.epcb2 或 .dxf</span></div></div>
<dialog id="assembly" aria-labelledby="assemblyTitle">
 <div class="stackHead"><div><strong id="assemblyTitle">装配剖面</strong><span id="stackFile"></span></div><button type="button" data-dismiss>关闭　×</button></div>
 <div class="stackGrid">
  <div class="stackVis">
   <div class="stackResult" role="status"><span id="stackWho">元件与上盖</span><b id="stackGap">待补尺寸</b><span id="stackState"></span></div>
   <svg viewBox="0 0 620 345" id="stackSvg" role="img" aria-label="从底壳内表面垂直量到上盖内表面的局部剖面"></svg>
   <div id="stackMath"></div><div id="stackCompare"></div>
  </div>
  <div class="stackEdit">
   <div class="stackPair"><b>装配尺寸　·　mm</b><button id="stackSample">填入示例外壳</button></div>
   <label class="stackPart">顶面元件<select id="stackPart" aria-label="选择顶面元件"></select></label>
   <label id="manualRow" hidden>位号<input id="stackId" maxlength="20" placeholder="如 C5" autocomplete="off"></label>
   <label><span>元件高度<small id="partSource"></small></span><input id="stackBody" aria-label="元件高度" type="number" placeholder="待填写" min="0.001" step="0.01"></label>
   <label><span>PCB 板厚<small id="boardSource"></small></span><input id="stackBoard" aria-label="PCB 板厚" type="number" placeholder="待填写" min="0.001" step="0.01"></label>
   <label><span>支柱高度<small>底壳内表面到板底</small></span><input id="stackPost" aria-label="支柱高度" type="number" placeholder="待填写" min="0" step="0.05"></label>
   <label><span>内腔高度<small>底壳内表面到上盖内侧</small></span><input id="stackLid" aria-label="内腔高度" type="number" placeholder="待填写" min="0.001" step="0.05"></label>
   <div class="stackPair"><span id="caseSource"></span><button id="stackReset">重置尺寸</button></div>
   <details id="stackTol"><summary>计入尺寸公差</summary><div class="stackTols"><label>内腔 ± <input type="number" min="0" step="0.01" aria-label="内腔偏差"></label><label>支柱 ± <input type="number" min="0" step="0.01" aria-label="支柱偏差"></label><label>板厚 ± <input type="number" min="0" step="0.01" aria-label="板厚偏差"></label><label>元件 ± <input type="number" min="0" step="0.01" aria-label="元件偏差"></label></div></details>
   <div class="stackPair stackActions"><button id="stackPin" disabled>记下当前方案</button><button id="stackSave" disabled>导出剖面报告</button></div>
  </div>
 </div>
 <div class="stackFoot" id="stackScope"></div>
</dialog>
