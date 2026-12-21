<div id="fbTools"><input id="fbFolder" hidden type="file" webkitdirectory multiple><button id="fbDirBtn">打开工程文件夹</button><span>·</span><button id="fbHelpBtn">如何导入？</button></div>
<dialog class="fbModal" id="fbHelp"><div class="row"><strong>导入你的设计</strong><button data-dismiss>关闭 ×</button></div><p>板图在本机读取。导入后，在板图上方输入要检查的内容。</p><dl>
<dt>在嘉立创专业版里怎么保存？</dt><dd>打开 PCB，点「文件 → 另存为 → 工程另存为(本地)」，选 <b>epro2（V3 格式）</b>，不设密码。把保存的 .epro2 直接拖到这里。遇到多块板，按标题选一块。</dd>
<dt>已有工程文件</dt><dd>可选 .epcb2、.epru 或含 pcb 子目录的工程文件夹。.eprj3 是索引。支持零原点、单个闭合 POLY 外框和可读的直线走线。封装焊盘优先使用含封装库的 .epro2。</dd>
<dt>工程压缩包</dt><dd>也支持含可读板图的 ZIP 和 ZIP 型 .epro。数据库、旧版 .epcb、加密内容和专有彩色丝印暂不解析。</dd>
<dt>KiCad · .kicad_pcb</dt><dd>单个 Edge.Cuts 外框，可用直线、三点弧、矩形、圆或多边形。读取直线走线、贯通过孔、常见贴片焊盘、圆形非金属化孔和已声明的板厚。</dd>
<dt>嘉立创标准版 · .json</dt><dd>选择 PCB 源码 JSON。支持直线闭合或圆形板框、直线走线、过孔、常见贴片焊盘和圆形安装孔。</dd>
<dt>装配剖面</dt><dd>按位号自动选面。选择「反求支柱」或问「内腔 8 mm，支柱选多高，每面预留 0.2 mm」，补齐高度后可试选规格。试问「检查全部底面元件，支柱 3 mm」。展开已读元件清单可逐个补高度，底面还可输入支柱坐标和直径检查投影重叠。</dd>
<dt>元件尺寸与定位</dt><dd>问「哪些元件缺高度」或「查看 U1 尺寸」。型号标称值须按手册或实物核对。问「哪个元件导致外壳装不上？内腔 36 mm，支柱 3 mm」可定位风险元件。红色填充表示名义干涉。请换成实际尺寸。</dd>
<dt>大电容与立式接口</dt><dd>打开「装配剖面」选位号，展开专项检查。圆柱电容需核对圆心、最大外径、顶部预留和背面引脚。立式接口需确认垂直板面插拔，核对开窗、插头外廓、可达深度及线缆净空。侧插、斜插和完整三维碰撞需另查。可保存经人工核对的本机元件尺寸记录，要求制造商、型号和来源齐全，按完整模型标题匹配并逐条确认。应用后仍需复核，记录不会修改 PCB，可导出备份。</dd>
<dt>AutoCAD · .dxf</dt><dd>毫米制文本，轮廓放在 Outline 图层，孔用 H1、H2 等独立圆图层。自动修孔仅适用于 FB-01 标准模板。</dd></dl>
<p>单板上限 16 MB，工程内 .epru 上限 64 MB，DXF 10 MB，压缩包 96 MB。按已读图元统计，不含整板连通性、铺铜、弧形走线或制造规则检查。元件高度未知时请按实物或手册补充。</p></dialog>
<dialog class="fbModal" id="fbChoose"><form method="dialog"><strong>选择本次要检查的板图</strong><p>只分析所选板图及其关联封装。切换板图请重新打开工程。</p><select id="fbPickBoard" aria-label="工程内图纸"></select><div class="fbEnd"><button type="submit" value="cancel">取消</button><button type="submit" value="ok" class="primary">打开板图</button></div></form></dialog>
<dialog class="fbModal" id="fbRelay"><div class="row"><strong>交给模型理解要求</strong><button data-dismiss>关闭 ×</button></div>
<p>1　确认下方内容可以分享，再复制到 WorkBuddy、千问等对话。只包含问题、网络名、位号、安装面和随机编号。此页不会自动上传文件。</p><textarea rows="6" aria-label="模型任务" id="fbPrompt" readonly></textarea><div class="fbEnd"><button id="fbCopy">复制任务</button></div>
<p>2　将回复粘贴到下方。模型只能选择本板对象，尺寸取自原问题和板图，计算在本机完成。</p><textarea rows="3" id="fbPaste" maxlength="4096" placeholder="粘贴模型返回的 JSON 对象" aria-label="模型回传"></textarea><div id="fbRelayError" role="alert"></div><div class="fbEnd"><button id="fbAccept" class="primary">核对并检查</button></div></dialog>
