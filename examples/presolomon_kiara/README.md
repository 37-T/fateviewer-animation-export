# 示例：截至杀生院祈荒的完整任务快照

这里是从真实一轮导出保存的只读参考元数据，**不含任何模型、贴图或 GIF**：

- `tasks.json`：209 个任务的最终 schema（`key,id,kind,variant,name,className,collectionNo,dir,states,clips,renderers`）。其中 `third_play=114`、`first_play=15`、`nonplay=3`、`monster=77`。包含6个后来因全透明剔除的 Helena Book clips 和2个后来通过修正 renderer 恢复的 Suzuka first clips，适合用于测试工具对全空/裁切的判断。
- `zoom.final.json`：最终每个 clip 的相机档位 target。因模型修改/后续手调，这是交付时配置而非从头到尾单一 pass；新任务不要机械复用第三灵基的旧档位。
- `extent_report.final.json`：对最终1606个有效 GIF 逐帧解码的测量（6个未交付的 Helena clip 不在报告中）。`clipped=0`, `allBlank=0`, `blankOnly=53`（透明过渡帧）。

## 复跑

已有工作根 `D:\dsh\fate_export` 时，本快照在 `scripts/record.cjs --dryrun=1` 下应打印 **209 tasks / 1,612 clips / 120,082 定义帧**。注意 `tasks.json` 是录制定义（包含之后剔除的坏 clip）；实际交付的 GIF 是1606段新素材+旧2042段，共3648段、270486帧。实际剩余可录测试可只选 `--keys="103000|first,201200|third"`，这两个任务的17个clips最终全部有效。

任务文件只用于学习 schema 与回归。页面升级后坐标/模型可能变化，需重新验证。
