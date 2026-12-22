# 范围、首次上线时间与敌人枚举

这部分是两次导出中“选哪些资产”的经验，和录制器同样重要。API 可能更新；先验证响应结构与日期。

## Atlas Academy

公开接口：`https://api.atlasacademy.io`；元数据静态：`https://api.atlasacademy.io/export/JP/basic_*_lang_en.json`；静态资产：`https://static.atlasacademy.io/JP/Servants/{id}/{id}`。

本地 `KIT\meta` 已缓存：

- `basic_servant_lang_en.json`：角色/NPC 条目。`type` 见 `normal`（可培养）、`heroine`、`enemyCollectionDetail`（有独立立绘的敌方/特殊角色）。字段 `id,name,originalName,collectionNo,className,rarity,type`。
- `basic_svt_lang_en.json`：全部实体，包括 type=enemy/敌人collection/敌人collectionDetail/normal/heroine。EN 的 `name` 是站内内部名；同一种怪可能多个 id/costume 映射到同一 battleCharaId。保留 `costume.*.battleCharaId` 关系去重。
- `nice_war_lang_en.json`：主线/活动 war 及 spots/quests/phases；用于主线敌人集合。`basic_event_lang_en.json` 是事件起止时间的依据。
- `openapi.json` 在根 meta。可用 `basic/JP/quest/phase/search?enemySvtId=...&lang=en` 反查敌人出现在哪些阶段，但老活动的索引/敌人生成多不完整，不能据此断言“首次出现”；很多老活动 `nice/JP/quest/{q}/{phase}` 的 `stages[].enemies=[]`。`raw` mstStage 只有 npcDeckIds，没有 deck→svt 映射时不要深挖绕过权限限制。
- 角色 first asc 可从 `basic_servant` 的 cards/渲染资源探索；实际 battle 模型以本地 bundle 的 renderer 为准。

## 历史截止点的确定

示例需求“到杀生院为止”：

- 杀生院祈荒〔Alter Ego〕首次可培养：`collectionNo=167`, `id=1000300`, 名称 `Sessyoin Kiara`。
- 序号168紧跟的是非可培养 `Beast III/R` `9939130`（enemyCollectionDetail，class beastIIIR），也属于截至边界。
- 她绑定 SE.RA.PH / CCC 联动：`basic_event.id=80054`, `startedAt=1493632800`（2017-05-01）, `endedAt=1495612799`（2017-05-24）, `warId=9010`。
- **不是 2018**，也不是“所有 Lostbelt”。所罗门 `war108` 2016-12-22；新宿 `war201` 2017-02；CCC 2017-05 是边界；雅戈泰 `war202` 2017-06 之后排除。活动同理（鬼岛/夏日2016/万圣2016/情人节2017等包含；万圣2017“姬路城大决战”之后不包含）。
- 若用户说“某角色实装之前”，以首次可培养 collectionNo/活动首开为界，不要悄悄换成另一日期。不确定先说明口径。

## Mooncell 敌人一览（中文名 + 首次出现）

`https://fgo.wiki/w/敌人一览` 的表格很有用，但主表只通用敌人，专属变体在子页：

- `敌人一览/迷你信`：GUDAGUDA 信系；
- `敌人一览/魔神柱`：Solomon 各柱、巴力等；
- `敌人一览/深海电脑乐土_SE.RA.PH`（URL编码）；顶部还有 `敌人一览/俄里翁` 等恶搞替换名子页；
- 主表列头通常14列：头像、名称、职阶、力、特性、行动数、充能、被即死率、宝具、技能、普通hit、暴击hit、宝具hit、**首次出现（最后一列）**。职阶是图片，文本可能空；中文名可和 `jp_mstSvt.json` 日文名/游戏知识对照。
- bs4解析表格行并存 `{table,row,name,first,cells}`；不要用终端GBK显示，设置Python UTF-8。中文译名不总是与 basic_svt英文名一一对应，有些只是站内显示别名/同一模型多职阶。报告用中文名时注明“按首次出现表、以名称/模型族归并”；精确到 id 必须经 bundle/roster 映射核对。
- Mooncell 比 FateViewer basic_svt覆盖的名字多（例如门、纯特效、部分活动召唤物、已移除的占位），不能把 Mooncell 每一行都硬塞进 FateViewer 导出表。反过来，basic_svt 的部分内部名是开发名（Silver Mini Nobu/Golden Big Nobu 等还是同name字段），要用id区分。

## 两次界面的结果（用于回归，不是每次重做）

第一版：FateViewer 战前所罗门：

- 可培养 collectionNo 1–150里的 normal/heroine，含 Mash、Merlin，共148；每人只第一灵基。
- 怪物是主线 war100–107 敌人 union 去重，113种，包括Tiamat两个 battleId `9935400/9935410`；不含活动限定。
- 2042 GIF、150,783帧：角色待机176/攻击1110/受击149；怪物待机114/攻击380/受击113。该 zip 后来被合并包更新，旧包保留。

第二版：截至杀生院：

- 可培养新增15：153宫本武藏101700、154 First Hassan602500、155 MHXA702400、156 Moriarty202300、157 EmiyaAlter201600、158 HessianLobo1100500、159 YanQing602600、160 Arthur102900、161 Hijikata702500、162 Chacha702600、163 Meltryllis1000200、164 Passionlip1000100、165 SuzukaGozen103000、166 BB2300100、167 Kiara1000300。
- 非可培养角色此前列表4个：1700100 GrandCaster Solomon（无bundle）、9935500 Goetia、9935530 Solomon、9939130 BeastIII/R。Tiamat已作为怪物导出，不重复。
- 怪物新增76成功（候选77中HelenaBook全空剔除）。组：所罗门八柱+Goetia两形态；新宿Ruffian2/Hornet2/Coloratura/SuperChimera/KingLear/Juliet/Bael/Enigma；GUDAGUDA Honnoji迷你信/巨大信各3；圣诞Alter驯鹿人12/手1/雪人2；空境僵尸3+雾绘+巨大黑首领幽灵；罗生门左右腕；鬼岛要石；夏日2016骑阶魔猪；Prisma饼干魔偶/彩虹飞龙/魔法杖/迷你库/海伦娜书（最后无效）；万圣2016肃正骑士3；情人节2017黑巨人；明治维新信选组/迷你信战车/信UFO/4机械信/金色魔太阁；CCC eater/shapeshifter/berserker魔神柱/魔性菩萨/樱蠕虫/樱机/樱手；早期 SkeletonKingSaber/SuperiorGolem/SuperiorWyvern/ThousandDragon。完整ID看tasks样本和README。
- 原148中有独立第三模型102，无独立第三46；新15中有独立第三12。清理空目录后角色目录166=可培养163+非可培养3，怪物目录189；最终3648 GIF / 270486帧，详见合并包 manifest。

## 从已有清单找缺口的方法

1. `roster.json` 是实际上次导出名单不是全量理论名单；和 `basic_svt` enemy costumemap union 对比，得到缺ID。
2. **不要只按 ID 数值切日期**（例如9941230黑巨人属早期情人节2017而比众多后续ID大）。用首次出现标签+事件日期映射。
3. 优先列确定项：新增可培养、不可培养角色条目、主线后续、明确事件表。对“数据内上位变体/不确定是否上线”单独列并说明无法确认；用户要求全导时也导出并标明边界（本次Superior*、ThousandDragon等就是此类）。
4. 首次发现会随活动复刻/meta改动；每次写脚本保留源metadata快照与解析，不把旧结论当绝对权威。
