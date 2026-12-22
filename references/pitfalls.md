# 实案踩坑与操作细节

## 1. FateViewer 与 Bundle

- 查看器是 Unity WebGL / 2.4.4；运行页有 `chr` 根节点、`SimpleAnimation` MonoBehaviour、`m_States` 动画名数组、`SkinnedMeshRenderer` 等。
- Atlas **basic** API 的 `basic_svt_lang_en.json` 是站内敌人枚举依据（type=enemy 的条目需要经 costume 映射到 battleCharaId 去重）。`basic_servant_lang_en.json` 的 `enemyCollectionDetail` 是“非可培养角色”来源，但只有部分有 Servants bundle；`1700100`（Grand Caster 所罗门，图鉴83）404，不能导动画。
- 除角色外，Boss 的战斗形态可能使用另一个 id：例如 Goetia 角色条目 `9935500` 可渲染；所罗门角色条目 `9935530` 只有 treasureArms 攻击；另有 `9935510` Goetia、`9935520` King of Men Goetia 是怪物。别把“角色条目”和“怪物战斗形态”相互替代或重复计数。
- `UnityPy.load(bundle)` 能直接读 `AnimationClip.m_MuscleClip.m_StopTime` 和 renderer `m_Enabled`；不需要真的解出 FBX/网格。
- **渲染器名称**：常见 `body_level_1|2|3`、`weapon_level_1_2|2_3|1_2_3`、`weaponA_level_1_2_3`；还有非数字后缀 `body_kourin_level_3`（尤瑞艾莉 201200）、`weapon3D_A/B_level_1_2_3`（枪阶斯卡哈 602400）、无 level 的 `hand_L`、`aura_01`、`horse` 等。要按“下划线分隔的前缀”取组，不能只查字符串 `level_3`。
- 较晚 Bundle 的默认 enabled 可能是 `[body1=false,body2=false,body3=true,weapons=true]`（铃鹿 103000）。只从默认状态跳转，第一灵基永远缺身体。修复：target 要无视 level renderer 的初始 enabled，主动勾选正确层。提取 `renderers.json` 一定保留实际 enabled 布尔，不要强制全 true。
- 默认 Unity/查看器的最高层选择并不总和第三形态相同：201200 默认只选 kourin，加上 body3 才完整；602400 默认只选 B 武器，还要 A。通用 `maxTarget`：按前缀求所有 renderer 可用等级并集的最大值，等级包含该最大值的 renderer 全开（无 level 后缀的保持原 enabled）。
- 第三形态与第一形态相同者不要造重复：FateViewer 包内只有一套模型（如 `301300`、`502100`、`702000` 等共49名）。如果有 `body_level_1|body_level_2` 没有3，则2就是第三阶用的最高模型（如 First Hassan、Ryougi Shiki 等）。可培养总数=原148+新增15=163；有独立第三模型的114，其中旧148里102、新15里12。
- 多阶段模型不要照搬旧 zoom 或默认层级。修正 renderer 后重置该任务所有 zoom 到14，重新录测。

## 2. Headless 录制 UI

查看器是 canvas 内自绘 UI，不能靠 DOM selector；使用坐标。以下只对 1400×900 viewport + headless Chrome、Windows 125%?（Playwright deviceScaleFactor=1截图）2.4.4 实测。

- 打开 `http://127.0.0.1:<port>/index.html?id=<id>`，等 console 出现 `----now playing----`，再等 ~650ms。
- 点击 Properties `(70,880)` 展开左侧面板；初始 `Record Current Anim` 中心约 `(200,185)`。点不同动画后它会滚到选中行，所以 recorder 每次先点右上角 `>`/reset 到首个状态，再向下点 state 行。常见状态行从约 y=30 起每~19–20px。用 `logs` 中 `----now playing----` 后的下一行确认选中名字，不要盲录。
- renderer 复选框 x≈24，行中心 y≈429+57.5*i。旧任务全部 enabled true；新任务要按实际 enabled 模拟默认后点差异。
- **超过8行**：Passionlip `1000100` 有9个 renderer。第9行 i=8 在正常高900时 y≈889，会落到下栏；误点会点到 Properties 按钮把面板关了。做法：i<8正常点；i>=8前在 `(220,600)` 滚轮向下6次（每100），列表上移约59px；点 y≈429+57.5*i−59。点完必须在面板内滚轮向上18次复位，否则 Record current 按钮位置上移，点185会误触 Replace Texture。Beast III/R 12行、Black Giant 15行虽然多，但默认全开/目标相同无需点。通用检查：若任何 toggles i>=8，必须验证滚动，不要假设。
- 用 `--validate=1` 截图，在点击 renderer 后、录 GIF 前保存。实际验收过 `1000100_first.png`、`103000_first.png`、`201200_third.png` 等；遇到只有武器/只有光环先看看图。
- GPU：`chromium.launch({headless:true,args:['--ignore-gpu-blocklist','--enable-gpu','--use-angle=d3d11','--disable-gpu-sandbox']})`。全量10 workers 曾达到约 120k帧/20min 的吞吐，后段约70–110fps聚合；实际以你的GPU为准。多进程共用视图独立 context；每个task新 page。
- Chrome路径固定可用 `--chrome` 覆盖；playwright-core 在 `KIT\browser\node_modules`，打包脚本默认从此处 require；别假设全局 npm 安装。
- 本地服务：Node http 在 `127.0.0.1` 随机端口供 `$KIT\site`；Playwright context.route 拦截：
  - `api.atlasacademy.io/export/JP/basic_servant_lang_en.json` → 本地 `meta`；
  - 同 `basic_svt_lang_en.json` → 本地 `meta`；
  - `static.atlasacademy.io/JP/Servants/(\d+)/\d+` → 本地 `work\bundles\{id}.bundle`（即使 recorder 的 bundle 目录可配置）；
  - 其他外网 abort，避免等待/加载真实网络。
- 下载动画：点 Record Current Anim，Playwright `page.waitForEvent('download')`，`download.saveAs(dest+'.part')`；验证 size>500 且头 `GIF89a` 后 rename。等待 console `Gif saved!`；如果录到一半 task 超时就重跑该 task/key。
- Recorder 每次成功之后更新 `zoom_state.json` target；中途失败不标记。`--perclip=1` 比较 zoom target vs state，只重录不同者；`--skipunchanged=1` 防止已成功但 target 未变时重覆盖。`--overwrite=1` 可以强制重录已存在。默认不加会跳过已有文件。
- `--keys` 中使用 `|`，PowerShell 参数整体要引号：`--keys="1000100|first,602400|third"`。并发高偶发 `waitUntil timeout` 不等于素材坏，降低workers重试该key。

## 3. Zoom 与透明帧

- 摄像机高度（对画面主体大小）实测 `z=1.5+0.1875*n` 对 n≥0；n是鼠标滚轮向下（缩小主体）的档位。正向滚轮 +100 使画面更小/相机更高；负向更大。
- 新任务初始统一 n=14（z4.125）比默认 n0(z1.5)远很多，降低 first-pass clipped 风险；不是最终品质。之后 `z_new=z*maxr/225` 并转notch；最大半径是指不透明像素bbox边到中心255.5的距离，非bbox宽/2。目标225留~30px边距。
- 判断裁切要 `touch` 或 `maxr>=255.5`（实际报告值可能出现255.5舍入）。接触边缘不一定只差1px：旧第一轮部分攻击/巨型怪需连续 ×2：n14→36→80→168等。最终必须 clipped0。
- 每轮报告先看 classes / 按variant汇总；blankOnly不等于坏，很多动作有透明前摇/后摇或全透明过渡。优化时只看非透明帧的maxr。若增加远度后 blank 减少可继续；若 blank 不变甚至变多，且上一轮未裁切且可见主体更大，恢复上一轮。新脚本 `plan_zoom.py` 已按此给建议，仍建议看差异。
- 实案：初轮1612拟录clips(n14): ideal269, small1004, large31, clipped254, blankOnly54, allBlank9? 全空8个是坏源；自适应后最终有效1606 clips0 clipped、0 allBlank。铃鹿第一修renderer后8个clips全部可见（wait之前全透明其实是body1没开，不是素材坏）。Helena Book修不了：6个clips全空，全删。
- 静态 GIF（unique rgba≤1）只有完全恒定的道具/待机合理；本轮有效素材没有静态。若出现静态先确认不是只画了一帧的录失败。
- 输出512×512 RGBA透明、Netscape loop0、每帧delay30ms。编码有重复帧优化；不要用帧数乘时长推断unique帧数。

## 4. 内容口径与伦理/版权

- 这些是 FateViewer/Atlas 游戏资产录制物，原权利归 Type-Moon/FGO 等；GitHub 仓库只放提取工具、文档、任务元数据，不放 Bundle/GIF/贴图。README 声明非官方、仅个人研究/存档、遵守来源条款；不要宣称拥有素材。
- 导出前确认用户想要的范围（历史截至、是否包含敌方变体/灵衣/所有升阶、是否仅主线、是否去重名）。发现新的缺口先报告数量和类别，必要时问清。
- 存在“相同展示名不同battleId”“名称本地化不一致”：清单用ID为主键，并保留站内英文名；银/金迷你信 `9940030/31/32` basic_svt 可能同为 Mini Nobu，预览可以靠颜色区分，README说明。
- 不要把未实装/无模型条目硬导；`1700100`无法产出动画、`9936970`全透明已列为限制。透明 GIF 空帧不算交付成功。

## 5. 大包质检与交付

- 输出路径若改名，先前脚本里硬编码旧 OUT 会找不到，manifest生成/验证前统一路径。用 manifest.json 而非猜目录计数。
- 最终典型数字：163名可培养第一+114第三=277角色形态，3非可培养，189怪物，共469条目；3648GIF/270486帧，GIF约5.596GB；zip stored约5.604GB（Zip64）。这些是历史成品数据，不必在实际下一轮照抄。
- 校验器曾误报：Pillow每个frame seek后 `im.info` 可能不含 `transparency`，应在首帧打开时检查一次；GIF帧delay读到30(ms)而不是33；manifest帧率不能写30fps而实际delay30ms(33.333fps)。修正后全部3648通过，无extras/missing。
- Python multiprocessing在Windows spawn：入口必须有 `if __name__=='__main__': main()`；否则子进程重执行模块导致 BrokenProcessPool。Pillow逐帧解码大GIF约3–5分钟/6workers可接受。
- 清理空目录要自底向上，有时删完内容后中间根目录仍在（Helena Book案例）；最终按manifest与实际文件对账，统计 `charDirs`/`monsterDirs` 前先清空目录。
- SHA256SUMS 用相对路径UTF-8 forward slashes，每行两空格；生成时排除自身。zip应允许 Unicode filename flag，逐entry `z.open().read()` 计算CRC；zip内根目录名与README一致，源目录也改成最终名以免混淆。
