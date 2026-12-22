---
name: fateviewer-animation-export
description: 从 FateViewer（Atlas Academy JP 静态 Bundle）批量提取角色/怪物的待机、攻击、受击透明 GIF；支持按上线时间筛选、第一/第三灵基、活动限定怪物、逐动作相机标定、清单、预览与校验。
whenToUse: 用户要在 FateViewer / Fate Animation Viewer 导出或补导角色、从者、非可培养 NPC、怪物、活动限定敌人的动画，或要求第一/第三灵基透明 GIF、检查已导出缺口时。
---

# FateViewer 动画批量导出

这是从 2026-12 的“所罗门之前第一灵基”与“截至杀生院祈荒 + 第三灵基 + 活动怪”两次实际导出中提炼的流程。**脚本只打包工具和元数据，绝不提交 Atlas/FateViewer 的 Bundle、GIF、图片或大体型导出物。**

资源根目录沿用现场 `D:\dsh\fate_export`（下称 `KIT`）。若换机器，用 `--kit` 或 `FATEVIEWER_KIT` 指向等价目录。技能目录下 `scripts/` 是工具，`references/` 是踩坑细节，`examples/presolomon_kiara/` 是已跑通的 209 个任务的真实 schema 样本。

## 先读这些约束

1. **不要靠 battleId 数值判断实装日期。** 早期活动的换色/变体常是较晚分配的 ID（如黑巨人 `9941230`）；后来角色也可能占看似较早号段。用 Atlas `basic_event_lang_en.json` 的起止时间、Mooncell 敌人一览的“首次出现”、或可核验的关卡数据。边界要写清是“到某角色首次可培养/活动结束”。
2. **角色第三灵基不是把第一灵基复制一份。** 看 Unity bundle 的 renderer。只有独立 `level_3`（或最高阶段部件）才导出；同一单模型没有视觉差异的不要伪造第三套。遇到 `<prefix>_level_1_2` 但无 3 的角色，其第三阶通常就是最高可用等级 2。
3. **新 Bundle 的 renderer `enabled` 可能默认是 false。** 第一灵基目标必须能主动启用默认关闭的 `body_level_1`。只看默认勾选会得到“只有武器、没有身体”（实案：铃鹿御前 103000）；只导出默认状态会只得到第三灵基（Mash 等）。
4. **默认最高层不总是正确组合。** 第三灵基按前缀取最大可用等级：同前缀有多个最大层时都要开（实案：尤瑞艾莉 201200 还要额外开 `body_level_3`，否则只剩光环；斯卡哈 602400 两个 `weapon3D_A/B_level_1_2_3` 都要开）。
5. **全透明不一定是缩放问题。** 对比至少两轮不同 zoom 的 report；若 blank 数不变且内容半径合理，多是有意透明过渡帧。所有帧都空先检查 renderer，再放大范围；某些 Bundle 在查看器根本画不出来（Helena Book 9936970），不要交付空 GIF，登记不可渲染。
6. **录制 UI 是坐标自动化，版本敏感。** 记录并验证 FateViewer 2.4.4 / 1400×900 / 100% 缩放 / Chrome headless。升级查看器后先按本文件末尾检查 P0、P1 位置并更新 `scripts/record.cjs`。不要并行运行两个 recorder 共用同一输出/state。

## 现有工作现场

- 查看器静态站：`KIT\site\index.html`（FateViewer 2.4.4）。
- Playwright-core：`KIT\browser\node_modules\playwright-core`，Chrome：`C:\Program Files\Google\Chrome\Application\chrome.exe`（可用 `--chrome` 改）。
- Python：`KIT\.venv\Scripts\python.exe`，含 UnityPy 1.10.18、Pillow 13.0.0；可 `pip install -r requirements.txt` 复建。
- Atlas 元数据缓存：`KIT\meta\basic_servant_lang_en.json`、`basic_svt_lang_en.json`；Node 脚本不要直连 Atlas export（体积大），recorder 会以本地文件拦截。
- 下载的 Unity Bundle：`KIT\work\bundles\{id}.bundle`。
- 当前任务/标定状态：`KIT\expansion\`（`tasks.json`、`zoom_expand.json`、`zoom_expand_state.json`、`extent_report_expand.json` 等）。这对应已完成的 3,648-GIF 合并成品 `KIT\output\FateViewer_Through_Kiara_IdleAttackHit`。
- 本技能 `examples/presolomon_kiara/tasks.json` 是那次 209 jobs / 1,612 拟录 clips 的只读样本，不含任何资产。

## 快速启动：复跑现有导出任务

在 DSH 中下一句直接说例如“用 fateviewer-animation-export 给所罗门之前补几个角色的动作”。加载本技能后，先确认 KIT 与任务状态仍存在，不重新下载已缓存的 Bundle。

```powershell
$skill = '<本 SKILL.md 所在目录>'   # 例如 C:\Users\pc\.dsh\skills\fateviewer-animation-export
$KIT   = 'D:\dsh\fate_export'
$STATE = "$KIT\expansion"
$OUT   = "$KIT\output\FateViewer_Through_Kiara_IdleAttackHit"

# 1) 永远先干跑：检查任务数、每个 clip 和要点的 renderer 行
node "$skill\scripts\record.cjs" --dryrun=1 --kit="$KIT" --state="$STATE" --tasks="$STATE\tasks.json" --zoom=zoom_expand.json --zoomstate=zoom_expand_state.json --out="$OUT"
```

新任务第一次录制（`$STATE\zoom.json` 不存在时会按 `--initzoom=14` 自动建立保守的远机位）：

```powershell
node "$skill\scripts\record.cjs" --kit="$KIT" --state="$STATE" --tasks="$STATE\tasks.json" --out="$OUT" --workers=10 --initzoom=14 --stage=main
```

按 clip 标定重录（只录目标 zoom 与已成功 state 不同的 clip）：

```powershell
node "$skill\scripts\record.cjs" --kit="$KIT" --state="$STATE" --tasks="$STATE\tasks.json" --zoom="$STATE\zoom.json" --zoomstate="$STATE\zoom_state.json" --out="$OUT" --workers=8 --perclip=1 --skipunchanged=1 --overwrite=1 --stage=fit2
```

只重跑失败任务（PowerShell 的 `|` 要留在引号内）：`--keys="201200|third,602400|third"`；只按类别：`--variants=third_play`。录制会写 `$STATE\record_<stage>.log`。成功后 recorder 立即把该 clip 的 target 写入 `zoom_state.json`；`TASK_ERROR` 的任务不会写成功 clip。失败通常只是 `waitUntil timeout`，降低 workers 或只重跑失败 key 即可。

## 新范围/新增 ID 的完整流程

### 1. 选题、划界与去重

- 可培养角色清单：`basic_servant_lang_en.json`（type `normal`/`heroine`，按 collectionNo）。FateViewer 页面用 `index.html?id=<servantId>`；角色 Bundle URL `https://static.atlasacademy.io/JP/Servants/{id}/{id}`。
- 非可培养角色条目是 `basic_servant` 中 `enemyCollectionDetail` 等带有独立立绘的条目；不是所有都在静态站有可下载动画。记录 404/无 Bundle，不要伪造。
- 怪物枚举：`basic_svt_lang_en.json` 里 type=enemy 的全部条目，按其 costume/battleCharaId 映射去重；实际导出的 roster 与 Atlas basic 两项取并集时要说明口径。`basic_servant.enemyCollectionDetail` 的 Tiamat 等也可能同时属于怪物。
- 时间/首次出现研究端点与 Mooncell 表的解析心得见 `references/asset-selection.md`。默认不要把“全站缺失的 500+ 后年限定敌人”都算进历史边界。
- 先与已有 `meta\roster.json` / 输出目录比较，输出“名下缺哪些”清单，经用户确认或明确范围后再导。

### 2. 下载并解剖 Bundle

```powershell
node "$skill\scripts\fetch_bundles.mjs" --kit="$KIT" --ids=101700,9938100 --concurrency=6
& "$KIT\.venv\Scripts\python.exe" "$skill\scripts\inspect_bundles.py" --bundles "$KIT\work\bundles" --ids=101700,9938100 --out "$STATE\inspected.json"
```

`inspect_bundles.py` 输出每个 id 的 `clips`（动画长度）、`states`（SimpleAnimation 的可播动画名）、`renderers`（名称、类型、原始 enabled、active）。它不依赖查看器，是选动作、判断灵基、排查全空的前提。大任务可 `--ids-file` + `--merge` 续跑。下载器 HEAD 探活、断点校验大小、已有同大小缓存跳过；404 的 id 写入 `work\bundle_probe.json`。

### 3. 建立任务 `tasks.json`

可运行样本：`examples/presolomon_kiara/tasks.json`。每个任务的必要字段：

```json
{
  "key": "103000|first", "id": "103000", "kind": "character", "variant": "first_play",
  "name": "Suzuka Gozen", "className": "saber", "collectionNo": 165,
  "dir": "角色/165_Suzuka_Gozen_103000",
  "states": ["attack_a", "wait", "..."],
  "renderers": [{"name":"body_level_1","enabled":false}, {"name":"body_level_3","enabled":true}],
  "clips": {
    "idle":[{"name":"wait","frames":154,"length":4.35}],
    "attack":[{"name":"attack_a","frames":52,"length":1.52}],
    "hit":[{"name":"damage_01","frames":15,"length":0.44}]
  }
}
```

- `states` 用于查看器左侧索引；查看器按名称排序，recorder 也会先 `[...new Set(states)].sort()` 再映射行号。任务里直接存去重排序后的 states 即可（真实样本就是排序数组），不要保留未去重/重复顺序导致索引偏差。`states` 应包含全部状态（包括不录的），这样行号才与 UI 一致。
- `clips` 只放想录的状态。三类目录只支持 `idle→待机`、`attack→攻击`、`hit→受击`。
- 可培养角色：待机取 `wait*`；攻击取 `attack_*`；受击取 `damage_*`；排除 `step_*`、`eye_*`、`spell*`、`treasureArms*`、`death_*`。
- 非可培养 Boss / 怪物：除上述外把 `spell*`、`treasurearms*` 归入攻击（例如 Solomon `9935530` 只有 treasureArms 可作攻击；Goetia `9935500` 两种都有）。
- 灵基后缀：只取无 `_level_*` 后缀的通用 clip，加上所请求的阶段含在该后缀里（如 `_level_1_2` 含 1、`_level_3` 或 `_level_2_3` 含 3）。`third_play` 用含 3；若角色最高仅 level2 则用 2。变体切换后其专有 clip `attack_gen_level_3` 不要错归第一套。
- 普通角色目录根部是第一灵基，第三灵基放 `<角色目录>\第三灵基\`；非可培养放 `角色/{collectionNo}_{slug}_{id}`；怪物放 `怪物/{battleId}_{slug(name)}_{slug(class)}` 且取基础最低层。
- `kind=character` 的 `variant` 取 `first_play`/`third_play`/`nonplay`；怪物 `variant=monster`。recorder 按 variant 决定 renderer 目标。

**四种 renderer 目标（已在代码实现，修改前请读）**

- `first_play`/`monster`：`baseTarget`。按部件名前缀分组，解析所有 `_level_1_2_3`，取该前缀最小可用等级，启用等级集合含最小级的 renderer；无等级后缀的保留原始 enabled。
- `third_play`：`maxTarget`。按前缀取最大可用等级，启用含该最大级的 renderer（可多开同前缀的最大层）。
- `nonplay`：保留 Unity 默认 enabled（Beast III/R 等带多个 aura/hand 部件不随意关）。
- 比较的是 `simulateDefault(renderers)`（按 Unity 原行为模拟）与 target 的差异，只点不同的行。

### 4. 录制与自适应相机

第一次一律用远机位 `n=14`（`z=1.5+0.1875n=4.125`），防大模型/特效被裁。之后按 report 自动调：一个 512px 画布中心 `(255.5,255.5)`，目标 animate 帧最大不透明包围盒半径约 **225px**。实测相机高度对滚轮档位近似线性，别照搬旧第一灵基的 per-clip 档位到新灵基；第三灵基/新模型要重新测。

```powershell
# 全量解码计算 extents（逐帧 RGBA bbox；同时统计透明帧、静态 GIF、文件大小）
& "$KIT\.venv\Scripts\python.exe" "$skill\scripts\analyze_extents.py" --tasks "$STATE\tasks.json" --out "$OUT" --report "$STATE\extent_report.json"
# 根据这次 report 生成下一版 zoom（首次）
& "$KIT\.venv\Scripts\python.exe" "$skill\scripts\plan_zoom.py" --report "$STATE\extent_report.json" --zoom "$STATE\zoom.json" --out "$STATE\zoom.next.json"
# 确认后替换 zoom.json，再 record --perclip=1 --skipunchanged=1 --overwrite=1
```

后续 pass 比较 blank 是否随 zoom 变化：先把本轮 zoom 复制成 `zoom.prev.json`、report 保留为 `report.prev.json`，再运行
`plan_zoom.py --report new --prior-report old --zoom zoom.json --prior-zoom zoom.prev.json --out zoom.next.json`。
- `touch` 非空或 `maxr>=255.5`：当前仍裁切，增大 zoom 一倍（notch 约到 36、80、168…直到 complete）；不要交裁切图。
- `maxr<225` 且无裁切：拉近到目标，报告值乘 `z*R/225` 换 notch。
- `blank>0` 但不裁切：先看较远/较近后 blank 是否减少；只对收敛有效的调整保留。blank 数不变可能是动作本身部分帧透明（例如攻击前摇），不可为消 blank 无限拉远。若把可见帧缩太小，恢复此前较大的 framing。
- 某动作 100% 空白且多个 zoom 都不变：检查是否全透明输出；别把它当成功素材。连续两轮无 clipped 后可以接受只在意图上透明的过渡帧，但 **allBlank 为0**。
- 更改了 renderer 组合的个别任务（如尤瑞艾莉/斯卡哈/铃鹿），旧报告作废：只把这些 key 的 zoom 重置 14，重录、重测、再拟合；不要把全局 report 的旧 R 套过来。
- recorder 支持 `--keys=... --overwrite=1` 强制只录某任务，无 `--perclip` 时不受 state 过滤。

### 5. 验证、剔除不可渲染、出清单与交付

1. `analyze_extents.py` 最终应 `clipped=0, error=0, allBlank=[]`；`small` 只是远景偏小，不是错误，但可用 planner 拉近改善。透明帧数可用 pass 间比较解释。
2. 将全空 allBlank 的 clip 从输出删除（连同空目录），把 id/名称/帧数/原因写进 `不可渲染` 清单；不能把全空 GIF 算成功。已证实 `9936970 Helena Book`（6 clips）在查看器 2.4.4 全空；这不是缩放能修的。
3. 预览抽检：至少看第一/第三对照、新模型、怪物。特别注意只有武器的异常、默认 kourin 只剩光环、双持武器缺一把。发现 visual anomaly 回到 renderer target，不要先调 zoom。
4. `manifest.csv` 字段：类型、图鉴编号、ID、名称、职阶、分类、灵基、动画名、帧数、帧率、时长秒、镜头距离档位、文件。实测录出的 GIF 帧 delay 是 **30 ms → 33.333 fps**，不是30fps；清单和 README 要一致（时长=帧数×0.03）。
5. 全量复验可用 `scripts/validate_gifs.py --root "$OUT" --write "$STATE\final_validation.json"`（核对 GIF89a、512×512、透明索引、每帧解码、至少一帧不透明、n_frames、帧时延、无多余/丢失）。大型归档写入 `SHA256SUMS.txt` 时不要自包含；zip 用 Zip64，建议 stored/低压缩，因为 GIF 已压过；创建后逐 entry 读 CRC。记录 ZIP 的 SHA-256 与字节数。
6. 成品应是**完整合并包**，不是只含增量；旧包可留作历史。最终回答明确：数量、第一/第三、非可培养、活动怪、不可渲染例外、包 SHA-256。

## 参考索引

- `references/pitfalls.md`：UI 坐标、滚动、Playwright、GIF 与质检陷阱的逐条实案。
- `references/asset-selection.md`：Atlas/Mooncell 划界、活动表、敌人表坑点。
- `references/workflow.md`：从用户一句话到交付的决策树与任务 schema/命令模板。
- `references/campaign-log.md`：两次真实导出的数字、失败与修复记录（用于回归）。
- `scripts/`：`fetch_bundles.mjs`、`inspect_bundles.py`、`record.cjs`、`analyze_extents.py`、`plan_zoom.py`、`validate_gifs.py`。

## 查看器升级后的 P0 检查（2.4.4 基准）

在1400×900 headless、打开一个已知角色后看截图/验证文件：左侧 `Properties` 底部按钮中心约 `(70,880)`；`Record Current Anim` 按钮取决于 Properties 是否已滚动，正常约 `(200,185)`；renderer 行中心 `y≈429+57.5*i`（i从0），勾选框x≈24；向下滚6格后列表整体约上移59px；canvas 上鼠标滚轮每±100约改变一档 zoom，x≈850、y≈450；播放/状态列表行在左侧窄列。`record.cjs --validate=1` 会在点 renderer 后保存 `$STATE\validation\<key>.png` 供你亲自看图。
