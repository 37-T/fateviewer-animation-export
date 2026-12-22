# 工作流检查表

## A. 用户只问“缺什么”

1. 找清当前导出清单（manifest/roster）和时间边界。
2. 列三类：可培养角色；basic_servant非可培养条目；怪物（主线、活动限定、数据变体）。
3. 先给确定清单及ID/数量，再列口径不明项；说明“已有第一灵基不代表第三已导”“同模型不同职阶不是重复”。
4. 用户确认“全都导”之后才启动下载/录制。

## B. 准备新任务

```powershell
$skill='<skill dir>'; $KIT='D:\dsh\fate_export'; $STATE="$KIT\expansion"
node "$skill\scripts\fetch_bundles.mjs" --kit="$KIT" --ids-file="$STATE\ids.txt" --concurrency=6 --report="$STATE\bundle_probe.json"
& "$KIT\.venv\Scripts\python.exe" "$skill\scripts\inspect_bundles.py" --bundles "$KIT\work\bundles" --ids-file "$STATE\ids.txt" --out "$STATE\inspected.json"
```

- `bundle_probe.json` 的 false 是实际不可下载；明确记录，不进入tasks。
- inspect每个成功id：若有`states`为空或`renderers`为空，先排查。任务states应包含 Bundle 的全部可播状态（去重排序数组即可；recorder 会排序后映射查看器行号）。要生成奖励/物品等非动画对象时不要选进角色。
- 对每个目标生成 tasks。可参考 `examples/presolomon_kiara/tasks.json`；也可以写临时脚本由 `inspected.json` 派生。规则见 SKILL.md 第3步。
- 新角色名做ASCII slug（去变音符、非字母数字→下划线），目录带collectionNo或battleId防重名。角色任务 `kind=character`；非可培养方向依旧角色；怪物任务 `kind=monster`。
- 只对用户要求的新范围录新任务可放独立 `state/new/tasks.json` 与独立OUT，最后合并manifest；或按旧命名接入现有OUT/清单。不要再次全录已经正确的文件。

## C. 首次录制

```powershell
node "$skill\scripts\record.cjs" --kit="$KIT" --state="$STATE\new" --tasks="$STATE\new\tasks.json" --out="$OUT" --workers=10 --initzoom=14 --stage=main
```

- 先 `--dryrun=1`看toggles；和 `inspected.json`里的enabled对照。大于7索引的 toggle先做验证截图。
- 可加 `--validate=1`先录1个first/third/monster sample，人工看 `$STATE\new\validation\<key>.png`。
- 检查日志：`TASK_ERROR`就是失败；按失败key重试。
- 录完跑analyze，之后调整循环。

## D. Zoom fit循环

```powershell
$py="$KIT\.venv\Scripts\python.exe"
& $py "$skill\scripts\analyze_extents.py" --tasks "$STATE\new\tasks.json" --out "$OUT" --report "$STATE\new\extent_report.json"
Copy-Item "$STATE\new\zoom.json" "$STATE\new\zoom.prev.json"   # 保存旧目标供下一轮先验
& $py "$skill\scripts\plan_zoom.py" --report "$STATE\new\extent_report.json" --zoom "$STATE\new\zoom.json" --out "$STATE\new\zoom.next.json"
Move-Item "$STATE\new\zoom.next.json" "$STATE\new\zoom.json"
node "$skill\scripts\record.cjs" --kit="$KIT" --state="$STATE\new" --tasks="$STATE\new\tasks.json" --out="$OUT" --workers=8 --perclip=1 --skipunchanged=1 --overwrite=1 --stage=fit2
```

下一轮保存report副本为report.prev；plan用 `--prior-report`/`--prior-zoom`。工具只给建议，要读输出：恢复framing的条目也会被列为changed。最终接受标准：

- `clipped=0`；没有 `error`。
- `allBlank=[]`：全空clip删掉、登记不可渲染；若是renderer/zoom可修则修，不计成功。
- `blankOnly`逐个看是否只是透明过渡，最终报告列清 `blankFrames`。有无blank不是唯一标准。
- static GIF为0或仅合理静态道具。
- 各任务目录和manifest一致，空目录清理。

## E. 合并清单与交付

- 如果增量任务，重新遍历最终OUT实际文件合并旧manifest；把 `灵基` 写清：第一灵基/第三灵基/非可培养/基础形态。
- `类型=角色` 才可带图鉴编号；怪物编号空，ID用battleCharaId。名称保留站内英文名，同名银/金变体以ID/预览识别。
- 帧率33.333、时长帧数×0.03。zoom档位取target实际值。manifest.json可含 `scope`,`format`,`stats`,`unrenderable`,`animations`。
- 预览：每个实体/形态一组，取第一张非空帧缩略拼图；有CJK字体的机器可中文，否则标签用ASCII避免□。确认预览可见主体与灵基对应。
- 校验：运行 `validate_gifs.py --root "$OUT"`；生成 `SHA256SUMS.txt` 排除自身；再zip并逐entry CRC；最后才取zipSHA报告。
- 最终汇总用表格：实体数/段数/帧数，按角色第一/第三/非可/怪物；独立说明例外。给用户新包绝对路径、大小、SHA256。
