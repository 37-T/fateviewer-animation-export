# 两次现场记录（回归基准）

## 第一阶段 · Pre-Solomon / FirstAscension

- 范围：可培养 collectionNo 1–150 的 normal/heroine（148名，Mash、Merlin在内）；主线 war100–107 的敌方模型 union 去重113。只第一灵基。
- 产物：2042 GIF / 150,783帧 / zip约2.97GB。
- 关键试错：旧材质查看器最初默认最高层，要导第一灵基必须手动启用level1；不同从者特效 size差异大，统一默认会裁切；因此发明 per-clip zoom和逐帧包围盒自动判裁切。Playwright canvas录制把结果先写.part检查GIF头再rename。部分角色有 `body_kourin` 等特殊层，不能简单全部开关全开。

## 第二阶段 · Through Kiara

- 需求先“哪些没导”，再“把这些全导；能切灵基的导第一和第三，旧角色补第三”。
- 第一次范围审计：新增可培养15（153–167）；非可培养角色4（其中一个无bundle）；怪物列了主线所罗门/新宿+活动专属+数据变体。
- 处理：95个新bundle成功下载（96 ids中1700100 404 →95）；最终expand tasks209：third_play114（旧102+新12）、first_play15、nonplay3、monster77。
- 结果：初始全量1612 clips/120,082定义帧，n14完整首录约20分钟；最终有效1606 clips/119,703帧（Helena Book的6 clips剔除；铃鹿第一灵基2个曾全空的clip在修好renderer后恢复有效）。旧2042+有效1606=3648 GIF，旧150,783+新119,703=270,486帧，与最终manifest一致。
- 最终交付 `FateViewer_Through_Kiara_IdleAttackHit.zip` 5,603,576,355 bytes；SHA256 e05b694cc9488d3f0b27ff4d1a7563ef5d63d56e3b3029a61f83d0e82486f491；3668entries CRC pass；GIF 5,596,708,480 bytes；3648gifs/270486frames。
- 按sheet：角色第一1582段/118744帧（163 names）；角色第三1031段/73930帧（114）；非可培养24段/1614帧（3）；怪物基础1011段/76198帧（189 names）。分类待机514段/79953帧，攻击2663段/182903帧，受击471段/7630帧。

## 第二轮踩过的具体问题与修复

| id/任务 | 现象 | 根因 | 修复 |
|---|---|---|---|
| 1000100 first Passionlip | 第9个renderer点不到；点偏点到下栏导致面板关闭 | 900px高只到i=7；i=8 y889落入底栏 | 滚轮在面板内下滚6格，偏移59px点i=8，再上滚18复位。验证截图 |
| 201200 third Euryale | 只看到小光环 | simulateDefault只选`body_kourin_level_3`，把`body_level_3`关了 | third改用maxTarget按前缀最大等级全开，同时显示身体+光环；重置zoom重录 |
| 602400 third Scathach | 可能缺A武器 | 默认按key只选B | maxTarget同时开`weapon3D_A/B_level_1_2_3` |
| 103000 first Suzuka | 只渲染剑碎片，wait全透明 | 新bundle body1/2默认enabled=false；baseTarget错误要求原始enabled才开 | target对带level部件不以原enabled为前置；勾选body1关body3；重新全录8clips，均有效且可见橙发JK第一灵基 |
| 9936970 Helena Book | 6/6 clips全帧透明 | 资产在查看器里无法渲染，所有zoom无救，且仅body1 enabled true | 删6个空GIF+目录，不把它计成功；README列不可渲染 |
| 1700100 GrandCaster Solomon | HEAD 404，无Servants动画 | 只有图鉴立绘条目 | 不导，报告为无bundle；导出其可渲染另形态/角色9935530等 |
| 大量怪物第三/第一早期泛化 | 换模型后旧zoom偏小/裁切/太小 | bounds依赖mesh | 新目标全部n14开始，报告自适应多轮 |
| 全空8初判“坏资产” | 103000的两个其实能修 | 把renderer bug当asset bug可能误判 | 修renderer后复查allBlank，只剩Helena；不要直接删未查明原因的空素材 |

## 质量记录

- 最终扩展范围逐帧报告有效1606：ideal1433、small117、large3、blankOnly53、clipped0、allBlank0、error0；有效blankFrames676为设计透明过渡帧，不是裁切。
- 全成品（旧2042+新1606）最终重新解码核验全部通过；无缺项无多余；每帧30ms、33.333fps、512×512、透明索引、非全空。旧第一灵基有单一静态Money bonus类道具GIF合理。
- 这些数字随范围变化；用脚本重算，不要写死进下一轮结果。
