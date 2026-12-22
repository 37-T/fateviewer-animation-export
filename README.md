# FateViewer Animation Export Skill

把 FateViewer（[Katboi01/FateViewer](https://github.com/katboi01/FateViewer)）里的角色与怪物动画，批量录成 **512×512、透明背景、每帧 30 ms 的 GIF**。项目不止是一个录制按钮：它把两次真实大规模导出（148 名角色第一灵基；截至杀生院的 3,648 个 GIF / 270,486 帧合并包）用过的选取口径、Unity Bundle 解剖、灵基切换、相机标定、质检与交付经验整理成了可被 agent 直接加载的 skills + 可复跑脚本。

> **仓库只含代码、文档和少量任务元数据；不包含游戏模型、贴图、GIF、Bundle 或大体积导出物。** FateViewer/Atlas 与游戏素材权利归原作者/权利方。请仅用于个人学习、研究与你合法持有的素材，遵守来源站点条款，不要重新分发游戏资产。本项目与 Type-Moon、FGO、Atlas Academy、FateViewer 作者无隶属关系。

## 能做什么

- 从 Atlas JP 静态站探测并下载 Servant Bundle，UnityPy 读取动画 clips、可播放 states、renderer levels。
- Playwright 控制本地 FateViewer 2.4.4 headless，Chrome WebGL 录制待机、攻击、受击（含攻击变体）为透明 GIF。
- 对可培养角色区分第一/第三灵基；新模型正确启用默认关闭的部件（避免只录到武器或光环）。
- 自动逐帧测量裁切、透明过渡帧和缩放偏差，按 clip 自适应相机档位；不把裁切或全透明素材交付成功。
- 按上线时间/图鉴边界选取角色、所罗门/新宿/活动限定怪物，生成清单、预览、SHA-256 和 ZIP。

## 本机直接启用（DSH）

仓库已安装到 DSH 用户技能根 `%USERPROFILE%\.dsh\skills\fateviewer-animation-export`。在开启内置 `@deepseek-ai/dsh-skill-filesystem` provider 的 profile 里，下一轮对 agent 说：

> 用 fateviewer-animation-export，帮我把 FateViewer 中某角色/怪物的待机、攻击、受击导出为透明 GIF。

即可加载 [SKILL.md](SKILL.md)。个人目录没有 provider 时可在 `cordis.patch.yml` 启用 `@deepseek-ai/dsh-skill-filesystem`（重启/热载后生效）；其它支持 Agent Skills 的客户端/Claude 系工具可把本目录复制到该工具的 skills 目录。

自己同步：

```powershell
git clone https://github.com/37-T/fateviewer-animation-export.git "$env:USERPROFILE\.dsh\skills\fateviewer-animation-export"
```

本次交付机器沿用工作根 `D:\dsh\fate_export`（可用 `--kit` / `FATEVIEWER_KIT` 替换）：

```text
$KIT/
├─ site/index.html                 # FateViewer 2.4.4 静态站
├─ browser/node_modules/playwright-core  # 或全局安装，--playwright 指定
├─ meta/basic_{servant,svt}_lang_en.json # Atlas 本地缓存
├─ work/bundles/{id}.bundle        # fetch_bundles.mjs 下载
├─ expansion/                      # 本次任务/zoom/measure状态
└─ output/FateViewer_Through_Kiara_IdleAttackHit/
```

### 最快验证现有任务

```powershell
node D:\dsh\fateviewer-animation-export\scripts\record.cjs --dryrun=1 --state=D:/dsh/fate_export/expansion --zoom=zoom_expand.json --zoomstate=zoom_expand_state.json --out=D:/dsh/fate_export/output/FateViewer_Through_Kiara_IdleAttackHit
```

会打印 209 个已完成任务及切换的 renderer行。真正的按需录制/新增 ID 的完整命令、任务 schema 和验收闸门在 **[SKILL.md](SKILL.md)** 与 **[references/workflow.md](references/workflow.md)**。

## 工具一览

| 文件 | 作用 |
|---|---|
| [`scripts/fetch_bundles.mjs`](scripts/fetch_bundles.mjs) | Node18+，HEAD探活、并发下载、大小校验、缓存续跑、probe报告 |
| [`scripts/inspect_bundles.py`](scripts/inspect_bundles.py) | UnityPy 1.10.18，clips/states/renderers（含原始 enabled） |
| [`scripts/record.cjs`](scripts/record.cjs) | Playwright headless 录制核心；可配置路径、keys/variants/perclip/overwrite/validate/dryrun；成功后原子更新 zoom_state |
| [`scripts/analyze_extents.py`](scripts/analyze_extents.py) | Pillow 解码每个 GIF、逐帧透明包围盒、maxr/touch/blank/unique/header |
| [`scripts/plan_zoom.py`](scripts/plan_zoom.py) | 从测量报告建议下一轮 per-clip zoom；支持前后 pass 比较透明帧 |
| [`scripts/validate_gifs.py`](scripts/validate_gifs.py) | 成品GIF GIF89a/尺寸/帧数/透明/空帧/时序/manifest对账 |

Python依赖：`pip install -r requirements.txt`。Node依赖：`npm install playwright-core`，并安装 Chrome/Chromium。也可直接设置 `--playwright`、`--chrome`、`--python`（脚本用运行它的 Python）。

## 示例与经验库

- [`examples/presolomon_kiara/tasks.json`](examples/presolomon_kiara/tasks.json)：真实209个任务（旧角色第三114、新角色第一15、非可培养3、怪物77）的 schema，无二进制。`zoom.final.json`、`extent_report.final.json` 是同轮标定/测量的最终快照，供对比算法。
- [`references/pitfalls.md`](references/pitfalls.md)：renderer默认关闭、尤瑞艾莉光环、斯卡哈双武器、铃鹿只出剑、Passionlip需滚动面板、透明帧与全空源、GIF30ms、Pillow透明索引等实案。
- [`references/asset-selection.md`](references/asset-selection.md)：以杀生院为界的日期、Mooncell子页和首次出现表、Atlas API、非可培养/活动怪的边界和不可靠数值号段陷阱。
- [`references/workflow.md`](references/workflow.md)：从需求到交付的检查表与命令模板。
- [`references/campaign-log.md`](references/campaign-log.md)：两次导出的真实统计和错误修复记录（回归基准）。

## 已验证环境与局限

- Windows + PowerShell；Node v24.22.0、playwright-core ^1.66.1、Chrome headless + ANGLE D3D11；Python 3.12.16、UnityPy 1.10.18、Pillow 13.0.0。Linux/macOS 理论上可通过显式路径使用 Playwright/UnityPy，但 UI 坐标未在这些平台实测。
- 录制依赖 FateViewer **2.4.4** 的 canvas 布局坐标；查看器升级后先做 `SKILL.md` 末尾的 P0 截图核对再录。
- 不是所有 basic_servant 条目都有动画：`1700100` Grand Caster 所罗门在静态站 404；`9936970` Helena Book Bundle存在但查看器渲染全透明，属于源/查看器限制，工具会检测并应剔除，不伪造成功。
- 资产会更新/增减，首次出现日期与站点名可能变化；脚本记录快照而不是永远断言当前。

## License

本仓库原创代码与文档采用 [MIT License](LICENSE)。FateViewer 源码及其素材、Atlas API数据、FGO/Type-Moon内容不在授权范围内，也不在本仓库内。
