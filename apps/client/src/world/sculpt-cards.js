// The sculpt cards are art direction, keyed to the actual sheet and slot.
// Fields are head shape, clothing cut, hair/cloth/binding/iris pigments and optional parts.
// ! marks a palette creature, @ a projected effect or prop.
// The last two words for miniatures set four proportion controls and the detailing style.
// A third value selects the reference frame (row * 3 + pattern) on sparse sheets.
// Assign a different cut or attachment here without editing poses, skills or event data.
export const pigments = {
  k: '#1c1924',
  K: '#0c0b11',
  g: '#625e65',
  s: '#aba8a0',
  w: '#ddd5be',
  W: '#ede5db',
  b: '#4c3029',
  B: '#815038',
  o: '#b97635',
  G: '#c8a45a',
  y: '#e3c177',
  Y: '#f9e092',
  r: '#7f2128',
  R: '#bc3134',
  m: '#6a4246',
  p: '#bd7485',
  P: '#ddb6ba',
  v: '#532f59',
  V: '#835488',
  l: '#a590b1',
  n: '#243259',
  N: '#161d33',
  a: '#466399',
  A: '#7597cc',
  u: '#314854',
  t: '#287378',
  T: '#6abfc3',
  e: '#3e5631',
  E: '#78a045',
  j: '#94ae75',
  d: '#3d3a42',
  D: '#28252b',
  h: '#887365',
  H: '#ad8b74',
  x: '#d6a786',
  X: '#f0c7a2',
  z: '#93949c',
};

export const sheetDesigns = {
  'Evil#5': [190627549, 'mask robe bvGr horns ruby collar 5563 filigree'],
  'fc_priestA_mageA_toku#2': [2228749116, 'visor coat kugl band jewel scarf 7645 harness'],
  'Evil#7': [410262262, 'helm plate unsR horns ridge cape 6757 lion'],
  'fc_crusader#2': [3259233246, 'cross plate sgsK ridge redbelt 5755 order'],
  '狩人#0': [3647557430, 'fringe coat PgNb pauldrons scarf blind 8456 mantle'],
  'Evil#3': [1310439680, 'hollow robe mmGr pin mantle 6764 pilgrim'],
  '$ノーデ#0': [1383918944, 'long dress hwvr ears bow apron 6742 veil'],
  'ビル#0': [3083568659, 'bob dress egwk bonnet apron 7544 lace'],
  '$ドド#0': [3756441116, 'tails puff hgwk ribbons cuffs 5643 scallops'],
  'シーシャ#1': [3036637503, 'fringe robe jGyR sprout scales 7452 leaves'],
  '$公爵夫人#0': [2543803625, 'curls dress yjyA bonnet crown 8435 court'],
  '$ロリーナ#0': [2955786921, 'flare plate kDdr crown collar ruby 7577 thorns'],
  '$帽子屋#0': [1906254396, 'long coat nnlr top band 6564 tailor'],
  'ウミガメモドキ#0': [476019619, 'tails dress TGok pin ruffles 6753 leaves'],
  '$ハンプティ２#0': [681133051, 'bob puff ykwg bonnet mantle 5652 scallops'],
  '$紅#0': [3294994299, 'bob cape yrrK hood ears laces 6553 mantle'],
  '$メアリー#0': [1634859960, 'long tunic EErP ears bow wings 8444 leaves'],
  '$ビクトリア#0': [289115403, 'bob dress PnwB cap apron 5764 lace'],
  'バンダースナッチ#0': [210577708, 'tails tunic rPrm ribbon ears 7654 bow'],
  '$ジャバ#0': [2994841800, 'long mail zksT horns wings hetero 6446 thorns'],
  'セイウチ#0': [2410790994, 'sweep mail bweB kettle plume 7557 order'],
  '$クティ#0': [1183173245, 'tails dress ApPr bows ruffles band 7444 court'],
  'プリケット#0': [3190833800, 'long dress hrKr roses apron 6533 lace'],
  '$双子#0': [1568065800, 'twins tunic yggk fringe 5654 bow'],
  '$メリフィリア#0': [2152878064, 'long mail kdrr blind bow gauntlets 5776 night'],
  '$ハイン#0': [747008328, 'hollow cape nNNK horns 7863 pilgrim'],
  'People4#6': [2229787160, 'pointed plate sgNK cape 6747 order'],
  '$フローレンス#0': [2149365794, 'curls dress Bwnb ears lace 8534 veil'],
  '$ゲルダ#0': [2677637633, 'bob coat ywke bonnet collar 7465 tailor'],
  '!$シヨ#0': [770149184, 'long dress lgld bonnet ruffles ghost 5623 scallops'],
  'Damage2#3': [1189396986, 'wave coat BeGb scarf 7546 harness'],
  'Damage3#2': [2605168759, 'shade cloak KDKR redEyes 6434 night'],
  '!$家畜#0': [3076480987, 'beak cloak wkgG hood 4865 relic'],
  'Insane1#3': [3198292722, 'bob dress BrPp bonnet 6533 bow'],
  '患者#0': [107658999, 'hollow tunic xAnK 5744 pilgrim'],
  '$巨人#0': [707095783, 'helm heavy ggnR pauldrons mail 7448 lion'],
  'Monster1#0': [2777232861, 'shade cloak Kkgr redEyes 7743 night'],
  '紳士#4': [2113826839, 'shade coat DksK brim lapels 6654 tailor'],
  '$ブラックウェル#0': [2093905854, 'masked robe mrbG mantle hood 4564 filigree'],
  '$人攫い#0': [1586967373, 'shade robe dkgr lamp hood 5754 pilgrim'],
  '$ガンマン#0': [2240394196, 'grin robe mrbo witch scarf 7644 mantle'],
  'medama#6': [3377447415, 'hollow cape rtGo hood 7645 scallops'],
  'Damage3#1': [3808251817, 'fringe coat PgNb blind scarf 7455 harness'],
  '亡者#1': [1698765838, 'skull mail hgrr cranium ruby 6637 relic'],
  'Monster2#3': [4242379725, 'long dress vrGr horns blind 5764 thorns'],
  '$道化女#0': [147086885, 'fringe tunic AnGy bells 7645 bow'],
  'Damage2#4': [667978222, 'bald tunic Brgk wrap scarf 8365 harness'],
  '亡者#0': [3271635799, 'skull mail hbbb cranium 7546 relic'],
  'Damage1#5': [87048732, 'sweep tunic yyEG ears 6563 leaves'],
  '生首#0': [3910930449, 'long cape krkr high 5854 night'],
  'カルト2#3': [2069929516, 'hollow cape anVT jewel 7865 filigree'],
  '人形#6': [1981244530, 'long dress ywtG veil 5643 veil'],
  'Monster1_zorome#1': [1686536060, 'helm plate sgdR sword ridge 6558 order'],
  '亡者#2': [3726231342, 'wrap heavy zgdV band jewel 5638 relic'],
  '獣人_r#2': [1228758118, 'wolf coat gskK 7564 tuft'],
  '紳士#7': [2421380828, 'hollow robe dgws ridge 7544 pilgrim'],
  '青ひげ#0': [989619274, 'wave robe aAwK beard 7443 mantle'],
  '$ドロシー#0': [2472802783, 'bob dress mvmE witch 6634 tailor'],
  'トゥイードルディー#0': [1835704749, 'tails tunic yggb blind 5752 bow'],
  'トゥイードルダム#0': [2385183661, 'tails tunic yggr 5742 bow'],
  '$三月ウサギ#0': [1346697109, 'long tunic Rkdo ears 7654 harness'],
  '眠りネズミ#0': [2255433490, 'bob tunic bVeb ears scarf 7573 mantle'],
  'グリフィ#0': [86985439, 'bob dress BGGn bonnet ribbon 6535 court'],
  'Actor3#6': [2437621779, 'beard plate bgsb helm 6458 order'],
  'Actor5#5': [3288695425, 'bob dress mnGG veil 6644 veil'],
  'Actor2#1': [468494669, 'sweep coat Ersb pauldrons 7446 harness'],
  'p4_t_soldier#1': [1856719246, 'pointed plate uunK ridge 6767 night'],
  '素体２#0': [780525885, 'bald tunic xAxK 6765 tailor'],
  '素体#0': [478991354, 'bald tunic xnxK 6565 tailor'],
  '$巨人６#0': [2046186547, 'beard heavy BgbK horns pauldrons 6578 lion'],
  'Damage4#5': [3486668905, 'bob coat aaGK blind 7835 mantle'],
  '$にわとり#0': [1556437306, 'cross plate wrGo ridge 5856 filigree'],
  'fc_priestA_mageA_toku#7': [3418205571, 'hollow cloak zgdr ears jewel 6763 pilgrim'],
  '!$_サンタ#0': [3010176872, 'beard coat Wrwr santa 6655 tailor'],
  '$ゾンビ#0': [3959021924, 'shaved tunic hhhK scar 5546 harness'],
  'Evil#1': [3036695361, 'beard coat bwGb wrap 7674 court'],
  '蛇人#4': [3422904264, 'visor plate aAng fin 8556 order'],
  'Damage3#0': [3143026868, 'flare mail tkrb pauldrons 6467 night'],
  '!$かぼちゃオー#0': [1926877660, 'pumpkin coat okeb 7563 leaves'],
  '亡者#3': [2990308946, 'skull plate WgkK ribs 7566 relic'],
  '!$_衛兵人形#0': [3189811843, 'shade coat krGb top band 6754 tailor'],
  'Damage1#3': [3631766933, 'fringe cape AgGB blind 8643 mantle'],
  'Damage3#5': [2167522458, 'tails dress ywGy bonnet lace 6643 lace'],
  '$エイリアン#0': [2600807882, 'skull tunic gggK 8744 relic'],
  '$巨人２#0': [1562154812, 'headless heavy ghgK 5449 harness'],
  '従者#2': [240555378, 'hollow robe kkwK wings 7564 pilgrim'],
  '首無し#0': [3340822992, 'helm heavy kkrK sword cape 4549 night'],
  '!$巨大騎士#0': [2446827790, 'headless plate dgrG mantle jewel 6558 lion'],
  '$首無し２#0': [2630647353, 'headless heavy kdgK 7358 harness'],
  '$首無し３#0': [1782447465, 'headless plate kdgK 7747 order'],
  '$うさぎ騎士#0': [4281734726, 'mask plate wnsR ears cross 6777 filigree'],
  '$バニー#0': [1294283306, 'tails tunic ykrV ears bow 7555 bow'],
  '$骸骨擬態#0': [1922005774, 'skull tunic lwEk cap 7637 harness'],
  '$骸骨#0': [4177769226, 'skull plate wgeK pauldrons 6757 relic'],
  '蛇神#1': [57330237, 'bob dress yawA ribbon 7633 lace'],
  '!$_鼻歌女#0': [2245160362, 'shade robe WWWW brim 4743 pilgrim'],
  '$精神外科医#0': [1108150064, 'skull heavy ssgK crown 6749 order'],
  'シーシャ2#1': [585321826, 'fringe robe jGyb scales sprout 7774 leaves'],
  '従者#0': [3781086868, 'hollow cloak NnNK 6775 night'],
  '$餓鬼#0': [731731858, 'skull mail hbgb ribs 6547 relic'],
  'DS_chara17#2': [2319709460, 'bob tunic bEwK chef 8445 tailor'],
  'Damage2#5': [2821618821, 'tails tunic teGb horns 7655 harness'],
  '$ベルマン#0': [4180490502, 'skull plate zgug ridge 5446 relic'],
  '!$_衛兵人形２#0': [3117739273, 'shade coat rrGb cap 4653 tailor'],
  'Damage3#6': [2955592446, 'flare coat zNRb scarf 7557 mantle'],
  '$アリス2#0': [3764704634, 'shade dress ynwK bow apron 6763 lace'],
  '学徒#0': [3042736669, 'bob dress ygrr band 5755 court'],
  'ランジェリーナ#0': [4278756126, 'long tunic aAwN wings 6755 leaves'],
  '$ユニス#0': [345881472, 'bob tunic wgwG ears pin 6643 filigree'],
  '$ライデン#0': [2469578434, 'bob tunic suwk ears scarf 7544 mantle'],
  '$メイベル#0': [3269089191, 'long dress nrrR roses 6554 bow'],
  '人形#0': [2489156777, 'long dress ygwT veil 5743 veil'],
  '$巨人２ (2)#0': [64883050, 'headless heavy zzzK 8558 harness'],
  '$ブッチャー#0': [1637066851, 'shade mail rkkr hood sword 5657 night'],
  '冬魔導士#5': [1608350223, 'bob dress ATwA wings 6643 scallops'],
  'XPRTPtoVX7#0': [1081278345, 'helm plate sdrk cape 5756 order'],
  '$ピノッキオ#0': [300350866, 'escort robe ygGr 6755 pilgrim'],
  'Damage3#7': [214148771, 'flare coat oane blind scarf 8576 mantle'],
  '$巨人２ (3)#0': [1676868890, 'headless heavy WWWK 8458 harness'],
  'Damage4#2': [2294272088, 'sweep coat uank 7545 tailor'],
  '$三騎士#0': [1426859483, 'cross plate gngE ridge 6667 order'],
  '$巨人２ (4)#0': [3737140979, 'headless heavy wWwK 8448 harness'],
  '!$深海騎士#0': [2672989967, 'headless heavy bbGK collar 7567 lion'],
  '$ガーゴ#0': [675280587, 'headless plate nngK wings 6436 order'],
  '$刑史#0': [2673468629, 'skull coat gkdK wrap 4864 night'],
  'ナース#0': [1487265277, 'wave dress bPPb cap apron 6463 lace'],
  'Damage4#3': [1523373466, 'beard tunic wrrK santa 8545 tailor'],
  'Damage2#1': [3802598197, 'bald coat xybb beard 8566 harness'],
  '$ホームズ (2)#0': [2871736222, 'pointed heavy sgdk horns gauntlets 7568 order'],
  '$ねずみ魔法使い#0': [2490997528, 'mouse coat BBGr 8666 court'],
  '$バッタ#0': [2948349129, 'helm heavy eGoK ridge 7478 filigree'],
  'カルト#3': [2476501353, 'hollow cape rRGr 7765 filigree'],
  'プリケット2#0': [231062717, 'shade robe KKKK 6654 night'],
  'ぴえろ#1': [631231081, 'clown tunic VrGn cap 7756 bow'],
  'ぴえろ#0': [2071593239, 'clown tunic VrGn sword 7747 bow'],
  'ホテル#1': [3598530363, 'bob dress yvrr bonnet 7663 scallops'],
  'ホテル２#0': [1040181192, 'shade robe zzzs 5663 veil'],
  '鐘女#0': [4042867505, 'skull cloak kNGB hood 7565 relic'],
  '妖精小#5': [1898885647, 'mouse tunic Bnww 5645 tailor'],
  '妖精小#4': [579949962, 'mouse tunic gWPk 5743 bow'],
  'People2#3': [1081936843, 'beard coat bGyK cap 8446 harness'],
  'ぴえろ#7': [375240689, 'clown tunic ErkG cap bells 7746 court'],
  'ファラ#3': [379381132, 'long dress lAan horns blind 5753 thorns'],
  'Monster2_zorome#0': [1632586593, 'fringe tunic AwwR blind gauntlets 7656 night'],
  'mq0_chara2#0': [2410431549, 'beard robe bnGr crown 7568 court'],
  'グール２#3': [263626727, 'cyclops tunic mvrw wings 6736 thorns'],
  'カルト2#0': [1303803243, 'flare coat rEna 6556 harness'],
  'グール#7': [709013198, 'long mail Pdgk 7554 thorns'],
  '人間爆弾#0': [4281049933, 'wrap mail hgbk 5656 relic'],
  'グール２#5': [940606726, 'cyclops tunic eevP wings 7756 thorns'],
  'グール２#4': [1885661000, 'cyclops tunic ztTk wings 7745 thorns'],
  'グール#5': [3890851493, 'long mail ldgk 7654 thorns'],
  'グール２#7': [940606726, 'cyclops tunic gvuy wings 7755 thorns'],
  'グール２#6': [3324116350, 'cyclops tunic Bvmw wings 7765 thorns'],
  'グール２#1': [2739128385, 'cyclops tunic wrkb wings 7746 thorns'],
  'ジキル#0': [1210867535, 'skull coat hbgu horns 4857 relic'],
  'グール#0': [283125659, 'wave dress BrwA 7653 bow'],
  'グール#3': [801384974, 'long mail jdgK 7754 thorns'],
  'グール２#0': [3324116350, 'cyclops tunic tGyw wings 7766 thorns'],
  '亡者#7': [3159295310, 'skull plate wdgK collar 6646 relic'],
  'Monster1#2': [2939599311, 'bald heavy hBbR beard 8468 lion'],
  '$ユニス2#0': [676825417, 'bob dress kkkr ears band 7835 night'],
  '$グリズリー#0': [2324687052, 'wrap heavy ggdk 7767 harness'],
  'ロルド#0': [3184072190, 'shade robe gwwW hood 6743 scallops'],
  '$ロルド#0': [2306598611, 'beak cloak wzzK hood 5675 relic'],
  '$リンダメア#0': [961286514, 'pointed heavy gdsk crown sword 5768 order'],
  'カイ#0': [2474418960, 'sweep tunic obwb cap 8554 tailor'],
  'くるまいす#4': [1206900971, 'wolf mail guwb horns 5756 fangs'],
  '$ハインリヒ#0': [2633761738, 'frog plate egsG 8566 order'],
  '人形#3': [305920633, 'long dress yATG veil 5644 veil'],
  'もこ#0': [964172524, 'puff round HGhk horns 8454 tuft'],
  '$ホームズ#0': [3831143723, 'fringe cape zNGr ears blind pin 6566 mantle'],
  'o0732037611771025330#0': [4110358068, 'wolf heavy rrbG mane 8377 fangs'],
  'J_Animal#3': [1986838478, 'dog round Hhbr floppy 5685 tuft'],
  '$ちわわ#0': [2242479516, 'dog coat wEbr ears crown 8454 court'],
  'o0732037611771025330#1': [3283542567, 'wolf heavy gDdt mane 7668 fangs'],
  'Monster3#5': [3257038695, 'frog plate AtEr horns fin 8467 lion'],
  'Animal#6': [3489366931, 'wolf round sggR 4774 fangs'],
  'もこ#1': [1256409989, 'puff round PPmk horns 8544 tuft'],
  'o0732037611771025330#4': [2425663177, 'wolf heavy ngvG mane 8567 fangs'],
  '$首無し亡者#0': [1927663485, 'dog round hBbk floppy 5654 tuft'],
  '熊#5': [3288271433, 'bear round hbrr scar 7453 tuft'],
  'extra pigs#2': [3785117325, 'pig round Ppmk 6774 tuft'],
  'extra pigs#0': [2459373588, 'pig round xhbk spots 6544 tuft'],
  'extra pigs#5': [975347910, 'pig round xgdk patches 6554 tuft'],
  'extra pigs#3': [45006161, 'pig round Hbhb marks 6644 tuft'],
  'extra pigs#7': [3355848550, 'pig round xHmk 6754 tuft'],
  '$雪だる#0': [2582888266, 'snow round WWok 7633 bow'],
  'sittingowls#2': [478833467, 'owl round swyk 4753 tuft'],
  '$duck#0': [1012405441, 'goose round wwoK 4855 tuft'],
  'J_Animal#5': [1699973782, 'cat round oGbk stripes 5534 tuft'],
  'キノコ (1)#4': [88589833, 'mushroom round vvlw 8534 leaves'],
  'キノコ (1)#0': [88589833, 'mushroom round ojeG 8444 leaves'],
  '$アリス#0': [914788605, 'skull coat gdKR horns 5687 thorns'],
  '!$子鹿#0': [2832547902, 'deer round bbbg antlers 4775 tuft'],
  'トーヴ#0': [1258855128, 'dog round Bbmk floppy 4865 tuft'],
  '$うさぎ#0': [275135072, 'rabbit round wwsR 6444 tuft'],
  'vorpal-bunny#0': [1621217275, 'rabbit round PPmk horns 6634 tuft'],
  'ファラ#6': [629144027, 'mushroom round mmmP 9543 leaves'],
  '獣人_r#6': [1715175548, 'bear round Bwhk 6753 tuft'],
  'animals2#6': [186141925, 'frog round Ejeg 8374 tuft'],
  '!$_まねきねこ#0': [3340433181, 'cat round wrGr bell 8843 court'],
  '$ピエロ#0': [2509372938, 'pig coat PPGm bonnet 6454 lace'],
  '$赤ん坊#0': [3931829889, 'bald robe xwwk wrap 7623 veil'],
  'XPRTPtoVX7#2': [3986371823, 'goose round AAwN wings 6454 tuft'],
  '$もこ#0': [2594937965, 'puff round Hbbk horns 7544 tuft'],
  'vx_chara07_a#3': [831734900, 'goose round wwwk 6843 tuft'],
  'Animal#3': [1109666885, 'sheep round sgdk 7774 tuft'],
  '熊2#6': [1812224942, 'bear coat BooK cap 6644 tailor'],
  '!$かぼちゃおばけ#0': [2695155544, 'snow round lwoV pumpkin 8753 bow'],
  '$かちかち山#0': [3378069128, 'dog round oBnb floppy 7556 tuft'],
  '兎#3': [378749530, 'deer round Hhbr 6744 tuft'],
  '兎#2': [1658325634, 'deer round wgsr 6634 tuft'],
  '兎#7': [791901724, 'deer round hbeK bell 6554 tuft'],
  '兎#5': [2092283266, 'deer round Pppr 6644 tuft'],
  '兎#4': [3712504796, 'deer round Awnn 6753 tuft'],
  '$巨人 (2)#0': [1807816632, 'bald heavy rdbR horns pauldrons 8379 lion'],
  '$ハンプティ#0': [2555048835, 'skull round wszk grin 8644 relic'],
  '$カエル巨大#0': [3825390452, 'puff round bghg 7454 tuft'],
  'big_dragon_set#5': [513340160, 'frog heavy ughR wings 6748 lion'],
  '熊#0': [4065440731, 'bear round Hybo scar 6744 tuft'],
  '熊#2': [1405840683, 'bear round prmr scar 6754 tuft'],
  '熊#3': [2088317232, 'bear round AgNR scar 6764 tuft'],
  '熊2#0': [2710920083, 'bear round yyGB 7634 tuft'],
  '$ポロ#0': [2083868254, 'wolf round dkdG 4865 fangs'],
  '!$ヤギ#0': [9164058, 'goat round wghK horns 6554 tuft'],
  '熊3#5': [211415885, 'bear coat BrGK cap drum 6555 tailor'],
  '熊3#6': [1290782035, 'bear coat BorK cap bell 6544 tailor'],
  '熊3#1': [1746764720, 'bear coat Bbor cap sword 6556 order'],
  '熊3#3': [2249817699, 'bear coat BrkK cap gift 6564 bow'],
  '熊3#2': [2753951055, 'bear coat BhwK cap drum 6554 harness'],
  '熊3#4': [24665944, 'bear dress BWbK cap apron 6543 lace'],
  '熊3#0': [2459692613, 'bear coat Borb cap sword 6645 lion'],
  'ぴえろ#4': [2191787457, 'clown tunic erGr 7855 bow'],
  'sittingowls#0': [3218940218, 'owl round bhgK 5743 tuft'],
  '馬#3': [1447521054, 'sheep round sswk 5744 tuft'],
  'ペンギン#6': [4147744539, 'goose round wwwd 7744 tuft'],
  '!$猿#0': [1016084475, 'frog heavy Bebg mane 6787 fangs'],
  '$risu#0': [903311579, 'mouse round Bbmo 5635 tuft'],
  'animals2#4': [3844557326, 'goose round yGyK 7544 tuft'],
  '$アライグマ#0': [2845461542, 'wolf round dghk 5775 fangs'],
  '$骨犬#0': [3570281161, 'dog round gkdR spikes 4875 fangs'],
  'モンスター4#5': [3335834839, 'frog plate yovw horns fin 8476 lion'],
  'モンスター7#5': [1961499980, 'frog plate RrvT horns fin 8577 lion'],
  '!$かぼちゃこうもり#0': [3782762420, 'pumpkin round oebG wings 8343 leaves'],
  '$学長#0': [4203998448, 'skull heavy Kdwb wings 5748 relic'],
  'vx_chara07_a#0': [1181379235, 'goose round wswb 6444 tuft'],
  '$7797207#0': [1691150918, 'wolf heavy zgAk wings horns 5677 thorns'],
  '$ラスカル#0': [1463769913, 'wolf round rbmk 5664 fangs'],
  'サヨナキドリ#0': [2537292461, 'goose round rnbk 5433 tuft'],
  '$メイベル2#0': [4165859495, 'long dress nrrR roses 6554 bow'],
  '!Flame#5': [2819812095, '@o46 t464130 v464123'],
  '$ジャブジャブ#0': [1551683538, '!harpy wxDb'],
  '灯#5': [746069741, '@t417114 o56 k43'],
  '$me1kk2#0': [3616030604, '!eyeball wDrk'],
  'カラス#0': [1144765067, '!raven Dgsk'],
  'カラス#1': [825777939, '!raven zgwk'],
  '$090-Monster07-1#0': [3821395449, '!naga zxek'],
  '$ビースト#0': [1936597076, '!lurker NkDr'],
  '$ムカデ#0': [2291444246, '!grub gGoD'],
  '$090-Monster202#0': [781332016, '!squid uAaT'],
  '!$船乗り#0': [930906637, '!ghost WWws'],
  'グリフォン#0': [1022907256, '!falcon obww'],
  '$彼女#0': [189428122, '!shroud wGbR'],
  '手_女#3': [2034696927, '@h42 b4359'],
  '蟲#2': [3989699788, '!bat vrGy'],
  '$090-Monster11#0': [1883987420, '!fiend uggo'],
  '$090-Monster07#0': [2032802778, '!naga Xxmo'],
  '!$蛇霊#0': [2757290715, '!gorgon eutR'],
  '$090-Monster04#0': [3615074970, '!fungus lvrt'],
  '$からあげ#0': [1538678120, '!dumpling BbhG'],
  '虫 (2)#0': [1824614610, '!beetle bDkk'],
  '!$憂さ晴らし#0': [1166168503, '!reaper gswk'],
  'ヒドラ#0': [1297755176, '!hydra aTGy'],
  '$ミミック#0': [4015737023, '!mimic rbRG'],
  '!$三角木馬#0': [947626547, '@p2464 *b341819'],
  '$eriza#0': [3340024584, '!coffin Gbrb'],
  '蟲#4': [3336265270, '!bat vDGy'],
  '$イーディス_着陸#0': [2672406212, '!raptor zwDk'],
  '$魚４#0': [1335341317, '!eel auNT'],
  '$090-Monster20#0': [3383032525, '!squid hsgG'],
  '!蟹#4': [1830815623, '!spider DkgG'],
  'Animal#7': [1888531328, '!moth AwnT'],
  'vx_chara07_a#7': [2792787906, '!moth yGoW'],
  'ボロゴーヴ#5': [1881140596, '!fly anAR'],
  'バンスナ犠牲者#0': [1894847424, '!ghost WwWw'],
  '手_女#0': [1302381103, '@h42 b4359'],
  '$ブループ#0': [2056184519, '!whale Dksr'],
  '虫２#3': [1018320352, '!moth BebG'],
  '虫２#7': [4278560352, '!moth vkDv'],
  '虫４#4': [220113280, '!spider bDkk'],
  '$090-Monster02#0': [1181050327, '!tree eBhj'],
  '$090-Monster03#0': [2315745654, '!idol eEjg'],
  '虫 (2)#1': [1780773456, '!beetle kDgg'],
  'ゴースト#6': [1916919588, '!ghost VrvT'],
  '黄布#2': [3056072242, '!jelly YEjy'],
  '星蟲#5': [1510329085, '!bat lVuw'],
  'J_monster#0': [2511830433, '!reaper Wwsw'],
  '雪獣#5': [3386488538, '!idol zslw'],
  '$呪木#0': [341272724, '!tree lshw'],
  'monster#3': [836785637, '!squid hbgk'],
  'くるまいす#0': [3777865199, '@p2363 *b231419 *o27'],
  '$チェシャ#0': [2319648706, 'long cape Vvrn ears 7564 mantle'],
  '$ぞんび娼婦#0': [2547343602, 'long dress gvlV 6653 lace'],
  '$ビースト骨#0': [2287855023, 'skull mail wsgK ribs 4756 relic'],
  'セイウチ#1': [2243478037, 'wave robe mbor kettle 7644 mantle', 0],
  '$EXpipo-charachip020#0': [87598476, 'flare robe waAr wings 6544 thorns'],
  '甲冑#1': [1279740836, 'pointed plate gukT ridge 4657 order'],
  '$リンダメア (2)#0': [832509716, 'pointed heavy dggk horns sword 6878 lion'],
  '$ゲルダ2#0': [3477526400, 'bob dress ywsT bonnet crown 7643 court'],
  '妖精小#3': [1785642168, 'tails tunic EewG ears wings 7334 leaves'],
  '目02#6': [4074501920, '!eye kDrR'],
  '目02#4': [4008600025, '!eye kDoG'],
  '目02#7': [533973011, '!eye kDrR'],
  '目02#1': [716929398, '!eye kDAa'],
  '目03#4': [3857184830, '!eye kDoG'],
  '目03#7': [3419590830, '!eye kDrR'],
  '目02#5': [1877606517, '!eye kDoG'],
  '目02#2': [2540736762, '!eye kDEj'],
  '目02#0': [3997725829, '!eye kDaA'],
  '目02#3': [2101762998, '!eye kDEj'],
  '目03#2': [1558348599, '!eye kDEj'],
  '目03#0': [2498071393, '!eye kDaA'],
  '目03#1': [4010414866, '!eye kDrR'],
  '虫３#1': [2298404310, '!beetle Dkgg'],
  '$暗黒物質#0': [2217866100, '!jelly Kkbh'],
  '!$目玉_1#0': [602019807, '!iris wGkG'],
  '!$largeshark#0': [3484639742, '!shark wszk'],
  '!$greatwhiteshark#0': [3484639742, '!shark wszk'],
  '!$ダゴン#0': [4269986644, '!shark DkkK'],
  '$カニ#0': [1741077232, '!spider sgkR'],
  'きのこ#4': [1534024489, '!cap VlWw'],
  '!$_蛇#0': [4277226333, '!snake eEyk'],
  '目03#6': [2837369369, '!eye kDrR'],
  'small_snakeslizards#4': [1923156864, '!grub egdk'],
  '!$_トランプ兵3#0': [3897596713, '!card wkgK'],
  '!$_トランプ兵#0': [1922103356, '!card wkgK spear'],
  '!$_トランプ兵2#0': [2242947035, '!card wrgr spear'],
  '$かに#0': [3751534763, '!spider rRor', 4],
  'animals2#5': [3195031260, '!beetle orbG'],
  'マーライオン#3': [114632452, '!bat gzkR'],
  'モンスター7#3': [2980370865, '!float PlvE'],
  '!smallbirds#1': [2115555238, '!raven NukA'],
  '!$きのこ (3)#0': [3056541885, '!cap rBwW'],
  '!$きのこ (4)#0': [1712336009, '!cap rwGW'],
  '!$きのこ (5)#0': [1386390199, '!cap obGW'],
  '!$きのこ (1)#0': [2017406192, '!cap rwGW'],
  '!$きのこ (2)#0': [3301744116, '!cap VlWw'],
  '!$きのこ (6)#0': [1480107432, '!cap jwEW'],
  'きのこ#2': [3114298462, '!cap rGyw'],
  'きのこ２#6': [4058779136, '!cap ogww'],
  '虫#0': [854501230, '!spider kDbg'],
  '$こうもり大群#0': [223644428, '!flock vgnR'],
  'マーライオン#7': [114632452, '!bat gzkR'],
  'きのこ#0': [2187503969, '!cap aGwW'],
  'きのこ#3': [1417533468, '!cap EGwW'],
  '蜘蛛#3': [1621601221, '!spider DkrG'],
  '$もこ1#0': [1866180112, '!mound hbGB'],
  '!$_ぶた#0': [2715601488, '!tether xXbk', 0],
  '!$_ぶた3#0': [1937810819, '!tether xXbk', 0],
  '!$_ぶた2#0': [2663748059, '!tether xXbk', 0],
  '猫ねこんだ#4': [3721255095, '!rat wzgR'],
  '!魚#5': [734439024, '!shark Eebk'],
  '!魚３#4': [870674393, '!shark WsgR'],
  '!魚３#3': [4168232280, '!shark TuaG'],
  '触手#0': [1618559932, '!eel rbDr'],
  '触手#7': [432483799, '!eel vDgV'],
  '!$フラミンゴ#0': [1705823689, '!flamingo PrwK'],
  '$くらげ#0': [1158646504, '!float TAnw'],
  '$クジラ#0': [1862096687, '!fiend Goyb'],
  '$largeocto_tenticles#0': [4090722357, '!eel augA'],
  '!$_トランプ兵4#0': [113219134, '!card wrgr'],
  '虫３#0': [2725205362, '!beetle bDgg'],
  '虫４#5': [2984040225, '!spider bDkg'],
  '!歯刃#5': [3826692527, '!tree rrbK'],
  '$BigMonster2#0': [2803595533, '!fiend uaVR'],
  '!$haehae1#0': [4243618416, '!flock bkgG'],
  '$largeocto_head#0': [2350896385, '!jelly Augw'],
  'じんめん木#0': [3331433535, '!stump bGov'],
  '!$ランプ#0': [3004612630, '!keeper gkNA'],
  '$BossMonster_KH05_01#0': [505917774, '!fiend rDgG'],
  '!$夜回り#0': [1725001766, '!wraith Dkgr'],
  'カイ#1': [4183325563, '!tree Bbrr'],
  '!魚#1': [246418974, '!minnow sgNk'],
  '!魚#2': [2887714539, '!minnow WgNk'],
  '!魚#0': [799153242, '!minnow AgNk'],
  '!魚#6': [4187310791, '!minnow ngNk'],
  '!魚#7': [177372685, '!minnow TgNk'],
  '!魚２#0': [2263851706, '!puffer AgNk'],
  '!魚２#5': [3508412820, '!puffer VgNk'],
  '!魚２#1': [2042897298, '!puffer jgNk'],
  '!魚３#2': [813523378, '!shark GgNk'],
  '!魚３#1': [1795141503, '!shark agNk'],
  '!魚３#6': [48358519, '!shark ugNk'],
  '!魚４#0': [2753544247, '!darter ogNk'],
  '!魚４#7': [3274570335, '!darter agNk'],
  '!魚４#2': [343952739, '!darter agNk'],
  '!魚４#3': [1207918128, '!darter ngNk'],
  '!魚４#5': [1693918720, '!darter egNk'],
  '!魚４#6': [210634749, '!darter rgNk'],
  '!魚４#4': [3762720788, '!darter sgNk'],
  '!魚５#0': [1922993158, '!darter WgNk'],
  '!魚５#4': [2573332485, '!darter BgNk'],
  '!魚５#6': [4134898433, '!darter BgNk'],
  '!魚５#7': [3598256966, '!darter ngNk'],
  '!魚５#2': [1922993158, '!darter GgNk'],
  '!魚５#5': [1600929314, '!darter GgNk'],
  '!魚５#1': [1276120265, '!darter rgNk'],
  '!魚６#4': [1741881511, '!darter YgNk'],
  '!魚６#1': [1104778923, '!darter AgNk'],
  '!魚６#0': [886719707, '!darter EgNk'],
  '!魚６#7': [2908555438, '!darter agNk'],
  '!魚６#2': [2001475688, '!darter TgNk'],
  '!魚６#3': [3171716237, '!darter WgNk'],
  '!魚２#7': [242338394, '!puffer jgNk'],
  '!魚#4': [2713148672, '!minnow GgNk'],
  '!魚３#0': [678651069, '!shark hgNk'],
  '!魚３#7': [1296480745, '!shark ygNk'],
  '!魚３#5': [498419531, '!shark wgNk'],
};

// Stroke paths on each drawing. See profiles in sculpt-volumes.js.
// Each pair is X/Y in tenths, from the upper left. Recolours share the shape.
// The silhouette signature ignores hue. Original battlers 51 and 52 have dedicated meshes.
export const battleDesigns = {
  '77x180:1374922117': 'h31 r314445 l354769 l555928 a526777 d637789', // 1
  '162x190:546966561': 'k51 p524456 p3272 a336381 s8100 l464839 l667868 d326588 b425517', // 3
  '175x252:2246715311': 'k41 r4355 a332314 a536575 l455838 l656769 s6516 v333160', // 4
  '361x230:3003278794': 'c624536 l363839 l466758 t362105 h92 a628392 a516180', // 5
  '128x121:1933264074': 'f3155 h74 v737050 a476879 l656799 t3303', // 6
  '361x230:3541000938': 'c634536 l363839 l466758 t362105 a628394 a516180', // 7
  '144x190:652673813': 'h41 p3255 p2352 a626443 s4402 l451537 l556879 p566777', // 8
  '180x227:132779277': 'k51 c5345 *d444769 a646687 s4517 v5130', // 9
  '191x220:635761114': 'h52 r5347 *p520322 *n320426 n946678 l4759', // 10
  '168x190:292809389': 'h51 r4355 a420323 a637694 *l556848', // 11
  '192x256:3516473777': 'j3100 t133341 p4355 n433504 n536784 *l564869', // 12
  '125x200:2610065345': 'k41 d425679 a321546 a637776 l455839 s1629', // 13
  '125x200:250840918': 'o51 d435769 a634245 a456463 s6116 t312162', // 14
  '206x241:2599041775': 'h25 f3545 *w451000 t465768 n4644', // 15
  '192x142:2845233021': 'g2547 c435265 a434419 a131525 l636687 l648696', // 16
  '187x195:220747894': 'h41 *v4101 c4355 a311516 a637686 s3417 *l463739', // 17
  '239x226:2627634062': 'h54 *w542211 *t550709 h31 h74 v5448', // 18
  '193x200:1012636329': 'j3204 c325365 a635635 s356609 l556879 t54412173', // 19
  '108x250:2249617433': 'h41 r4355 a332445 a546444 *b554839', // 21
  '168x220:1450596562': 'h51 p5355 a431333 a638586 s3201 *l565839', // 22
  '232x158:133780833': 'j132203 q234081753648257532 q5321162796', // 23
  '169x300:2742040637': 'k51 d435679 a321100 a638486 s8189 v3141', // 24
  '331x300:1969430616': 'h43 c4456 t430110 t43618195 a436584 *l663778 t579878', // 25
  '203x250:3700458617': 'h41 g4457 c5355 *t44250519 *t45170356', // 26
  '382x280:1444443149': 'p445576 j423223 t216005764925 n825378', // 27
  '157x191:1643312532': 'h41 r4355 a423414 a626575 b453529 b556779 s7582', // 28
  '117x204:281365622': 'k31 r3345 a231506 b1521 a536575 b454738 b657889', // 29
  '141x190:1595389609': 'h61 r5346 a421303 s2200 a637464 o74 *b564839', // 30
  '173x189:604265583': 'k51 p4355 d345988 a432415 s3178 o73 l456669', // 31
  '167x230:1093404346': 'k41 p4356 d434889 s2401 o74 a432416 *l453838', // 32
  '167x189:4279443547': 'k61 p4356 d334989 s2301 o64 a432334 *l453838', // 33
  '383x212:440668875': 'h51 c4456 a436556 t4533041858856256', // 34
  '257x200:3598635328': 'o41 r4356 a320408 a638653 *b563758 d436789', // 35
  '186x250:806370387': 'h51 d435779 *a422426', // 36
  '186x250:1488847517': 'k51 d335589 *d331518', // 37
  '155x278:3412769334': 's2188 t688990 d7879', // 38
  '241x247:3408519037': 'q647091 c4455 w4423 a443435 t6500', // 39
  '137x210:767221338': 'o44 *t442014 *t453969 t5314', // 40
  '225x271:591181163': 'j413314 p4356 *a421718 *t463929', // 42
  '182x222:2090128386': 'h51 c4256 *p433412 *l562729 s2300 o73', // 43
  '172x210:962553173': 'o44 r4255 t443718 n532085 s1109', // 44
  '148x200:1988282581': 'o45 p241641 c4357 j553668 t246234 n563786 v6737', // 45
  '148x200:2250885690': 'o45 p241641 c4357 j553668 t246234 n563786 t426414', // 46
  '200x310:2732805949': 'k51 c425466 p332316 o22 o44 o54 o35 o36 a231507 n637785 l363829 l656879', // 48
  '169x267:1923649322': 'h52 q5231106252 r4356 p432313 a423514 a636372 l566778 l453749 n221413', // 49
  '203x210:3764872111': 'j422325 n345917 g526789 a338411 g434758', // 50
  '304x305:1175690111': 'o36 q254273683445 n614386 t320344 t547261', // 53
  '75x316:2324121816': 'b5109 v541022 n532478', // 54
  '320x248:3060142281': 'j41 *b410207 *n410050 *t441819', // 55
  '284x269:1272329228': 'h51 c4356 o35 o65 a422315 s1300 a627472 *l563838', // 56
  '210x200:49725249': 'k31 d435548 a521726 a436436 s4590', // 57
  '153x140:3432356550': 'j31 f4356 p6576 b452809 b667898 *t331210', // 58
  '270x220:258415873': 'j425464 p502324 n511548 *n563919 o74 p261416', // 59
  '113x155:1373876053': 'o51 c4355 *t441729 *t463949 *t451409', // 60
  '172x213:4022284595': 'h42 p4455 *w442100 t556939 *b4627', // 61
  '146x128:269503853': 'p054172 r163569 *n263608', // 62
  '159x246:783188018': 'h41 v5150 d435669 *a422416 *l563849', // 63
  '302x272:1870448858': 'h24 j0325 *p243120 *w341062 a344718 t44827894', // 64
  '181x105:3739324391': 'j826582 c246544 t3205 l244609 l425748 l636859 a737576', // 65
  '128x180:1018507836': 'h41 c4356 *a422629 *l563849', // 66
  '240x220:3656166355': 'h51 r4355 *p423322 *a421404 *l564829', // 67
  '168x210:2526104275': 'k51 p4355 d325688 a431436 s2209 a637577 *l563839', // 68
  '269x250:3920506417': 'p523456 *v321200 *n331419 *p461704 *l553809', // 69
  '320x160:3731798221': 'h94 p0411657894 *n452607 t1203', // 71
  '168x231:1977872901': 'h31 c4365 a648557 a331404 l453427 l667888', // 72
  '96x160:1847861159': 'h51 c4356 d466679 *a435344', // 73
  '198x288:2744142923': 'k41 p4356 *a322427 *l563939 *v4201 p3542', // 74
  '198x288:1056186389': 'k41 p4356 *a322427 *l563939 *v4201 q214253', // 75
  '331x291:2073386149': 'o75 j631306 p532021 v6203', // 76
  '220x288:2919074419': 'k41 p4456 d436689 a320424 s2117', // 77
  '116x227:1862770893': 'h43 *v433120 c4656 a443445 s7190 *l473839', // 78
  '111x191:1600692835': 'h43 *v433120 c4556 a443535 s3601 *l473829', // 79
  '110x182:853087109': 'h43 *v433120 c4556 a443535 s3600 *l473839', // 80
  '159x144:2677933614': 'h43 *v432100 c4557 *l573819', // 81
  '100x138:961111271': 'h43 *v431100 d445669 a423507 s2509 *l573839', // 82
  '150x188:127299357': 'p45 *n451604', // 83
  '200x250:159477115': 'k41 g4348 c4255 d446789 a432426 s1703 *l564839', // 84
  '248x139:3372876227': 'h32 c4456 j334354 a230619 a634839 l678698', // 85
  '144x240:75902623': 'p2467 *w432000 *b352418 n637586', // 86
  '91x160:2813167343': 'h51 c4356 *a421402 *l563949', // 87
  '184x250:1875970758': 'h41 d435689 *v421100 *a422536 *o37', // 88
  '144x210:1616372358': 'h31 g3446 *w341130 d345679', // 89
  '245x222:317650877': 'k52 p4366 j2404 *w541121 s4301 *l553829', // 90
  '80x205:2760212859': 'k41 c4356 a432344 d445469 *l564839', // 91
  '107x210:4266924866': 'k41 p4356 a423426 a626676 *l564839', // 92
  '124x210:1479645033': 'k41 c4356 a422506 s1769 a637786 *l564839', // 93
  '106x180:632754320': 'k41 c4356 a421334 a638414 *l563829', // 94
  '311x280:3902870358': 'j3203 v311000 p4357 a422427 l557849 t5869859352', // 95
  '124x190:144792064': 'k44 p4657 *s440110 *n463908', // 96
  '264x250:3347311276': 'h41 g324748 c4455 d344689 *t342718', // 97
  '126x216:3634689200': 'h41 r4356 a422526 a627577 *b563829', // 98
  '126x220:100121497': 'k41 r4356 a422526 a627577 *b563829', // 99
  '234x260:1863502145': 'h41 p4356 *v420200 *a421508 *l563919', // 100
  '146x270:2075670758': 'h20 t213145 c4656 *b451829 v2010', // 102
  '309x235:3207757456': 'o45 p245576 t624180 *n451817', // 103
  '222x266:711026669': 'h44 f4457 *w431100 *b451819', // 104
  '175x215:1775684417': 'h41 r4356 *w441500 *n342208', // 106
  '365x315:39539530': 'k51 p4355 *p422311 *n451309 *l563819', // 107
  '303x258:362744910': 'k61 d244669 v611210 t638291', // 108
  '234x280:1500701949': 'k51 p4355 d445769 a322504 a637384 s8089', // 109
  '208x270:2059920052': 'h41 v412100 d435578 a423414 s1419 l445869', // 111
  '228x330:3606900409': 'h41 d425669 a422413 s1318 a638485', // 112
  '257x315:497476633': 'h51 g4355 d445689', // 113
  '330x310:837939499': 'h42 r4455 *a421316 *w431200 b657686 l662948', // 114
  '190x200:1844236081': 'h41 r4355 *b431608 b553628 b456778', // 115
  '124x278:758915507': 'h41 g5468 c5356 s2409 a633516 *l563849', // 116
  '200x210:1120302006': 'k41 p4356 w447284 t485928 n457847', // 117
  '534x288:4283846037': 'o34 t430113184702 q558199586239 n421000', // 119
  '359x209:4293560726': 'q193053657680 t142418474258 q455861874294', // 120
  '260x255:3695579049': 'c425466 a420423 a638401 t769056 v636086', // 121
  '207x240:966575205': 'k41 g3358 c5356 d536879 s2307 a647457', // 122
  '179x195:1649778331': 'h41 d344618 c5356 a624455 l568839 l566948', // 124
  '107x240:108347878': 'h31 g3145 c4355 a423317 s6150 *l564829', // 125
  '136x210:1789683143': 'k41 p4355 d345679 *a432537 *l563829', // 126
  '269x220:645247651': 'h41 c4356 *w431102 *l565719 s7494', // 127
  '130x252:2726043030': 'k51 d445676 *a422100 *l564939', // 128
  '270x300:3290184219': 'h41 b4256 s2209 a422446 *l563819', // 129
  '253x250:1308418266': 'h51 r4355 *w431216 *n460817', // 130
  '167x119:1670679616': 'h41 g4256 *t451318 *t453729 *t465879', // 132
  '245x204:2197883194': 'k51 c4356 d244582 s0104 a636484 *l563829', // 133
  '395x285:118458049': 'h43 f4156 *a421619 *n261839 o56', // 134
  '208x190:3600673126': 'h51 v411013 c4355 *t553928 t568999 n452816', // 135
  '159x200:1916305401': 'k41 p4356 s2036 a422316 a638384 *l564839', // 137
  '159x200:1286833438': 'k41 p4356 s2036 a422516 a638484 s7178 *l564839', // 138
  '159x200:2555847576': 'k41 p4356 s2036 a422516 a638484 s7891 *l564839', // 139
  '159x200:224426456': 'k41 p4356 s2036 o74 a422516 *l564839', // 140
  '159x200:1824261271': 'k41 p4356 s2036 a422516 a638484 s7177 *l564839', // 141
  '160x200:80929948': 'k41 p4356 s2036 d345679 a638384 s7379 *l564839', // 142
  '302x300:3354077246': 'k41 p4356 *w431100 *v330020 *n452609', // 143
  '255x330:3948524062': 'k41 c4356 d455778 s2774 *l563819', // 144
  '335x300:1677305399': 'j4305 p4264 a432216 a737666 l546779 t729452', // 145
  '191x260:1600728272': 'k41 p4356 *v430020 *s3208 *l563819', // 146
  '228x280:1049938667': 'k41 v411010 p4356 *a422515 *l563819', // 147
  '200x205:1875813947': 'h43 *v433100 c5475 t541709 l668879', // 148
  '219x280:1265118187': 'h42 p4357 q214879183459 t441580 s2202', // 149
  '197x250:3571684207': 'k43 p3554 *b440609 *n332508 t526729', // 150
  '79x150:4265909106': 'p224766 t677190 *n361609', // 151
  '300x300:247162468': 'o43 f233568 *v420310 *t341908', // 153
  '205x264:937827438': 'h41 c4356 a422406 a637578 *l563829', // 154
  '350x330:3133709264': 'h31 c4356 a432525 a637786 l453627 l657879', // 155
  '300x300:3847035770': 'h41 f4356 *a431414 *t130639 *l563839', // 156
  '512x310:2433722501': 'j1302 t235583 d245689', // 157
  '225x330:2934212049': 'j3202 r4356 w531187 a431628 *l563829', // 158
  '275x175:2641489272': 'p345774 o55 *n460427', // 159
  '340x285:3128983029': 'o41 c4356 *b431208 *b441028 *b450619', // 160
  '196x280:1212519313': 'h43 p4456 *w441000 *t451619', // 162
  '350x270:34322962': 'j442201 r3556 t454519493099', // 163
  '258x280:2506519502': 'h55 j5678 t25043413 n452829 w637395', // 164
  '227x280:1158933861': 'k51 p526576 t352203 d445789', // 165
  '266x280:322780848': 'h40 r4356 q353729858684 t552718 v331100', // 166
  '267x280:2596599804': 'k41 r4356 q338559174465 *v421100', // 167
  '270x220:1056211742': 'j425464 p502324 n511548 *n563919 o74 v3012', // 168
  '174x220:637435590': 'o45 p425668 p6354 *b563839', // 169
  '174x220:2391559556': 'o45 p425668 p3354 *b563839', // 170
  '187x260:2566345265': 'o43 p425569 *n342516 v5689', // 171
  '409x300:3416707580': 'o56 t350424906994 t314378 q74629789', // 172
  '270x220:866072875': 'j425464 p502324 n511548 *n563919 o74 o41', // 173
  '199x260:2376476429': 'k41 r4356 *a423505 d435867 l465859', // 174
  '193x230:1430667523': 'h41 v411100 v512070 c4356 *a421406 s3509 *l563839', // 175
  '163x180:2804658165': 'p4157 o55 t4435273009 n566375', // 176
  '313x270:2089429624': 'k51 p5356 t4315296768 w4496 l456779', // 177
  '186x240:3948438431': 'j4103 p3355 t5487641940 n643677', // 178
  '157x170:2771553677': 'h31 g4255 c4456 *t440729 *l553839 o43', // 179
  '157x170:978228911': 'h31 g4255 c4456 *t440729 *l553839 t131516', // 180
  '179x260:1248762508': 'j3413 p4356 d456689 s2519 w4280', // 182
  '450x300:2486062798': 'j3310 f4456 s2397 *l462708', // 183
  '450x353:635140255': 'j43 p4455 *b430308 *n451819', // 184
  '420x300:179587888': 'j1527 f425496 *v452100 l778889', // 186
  '227x280:2702640846': 'o45 n246477 v4240 *o24', // 188
  '245x200:2799136814': 'j425464 p502324 n511548 *n563919 o74 v421112', // 189
  '192x225:3578593395': 'h41 g4256 *d441208 t455928', // 191
  '300x310:3777590697': 'j3425 f4264 a443616 t64783917', // 194
  '530x330:3624484456': 'j43 f4356 *w430324 *b553928', // 195
  '530x227:4125037413': 'j2305 p244674 n241809 n646928 t649224', // 197
  '490x300:3646206380': 'k41 p4355 d435779 *a423417 *l564839 p3425', // 198
  '490x300:854364902': 'k41 p4355 d435779 *a423417 *l564839 *n4203', // 199
  '292x243:848681086': 'h41 g4356 *w431100 *t450918 *n452719', // 200
  '565x332:1005861234': 'k41 r4355 *w431004 *l563829', // 201
  '197x240:3739499813': 'k41 p4356 a421306 s2201 o64 *l563829', // 202
  '170x280:4183792150': 'k41 p4356 d445688 a422416 a638380 *l563829', // 203
  '365x280:2510247014': 'j2504 v231200 c3455 p4366 *l562819 t644292', // 204
  '570x330:1563316826': 'k42 c4455 *w431100 *t450918 *n553829', // 205
  '344x254:1690484843': 'k42 p4355 s0201 a421214 *l563839', // 206
  '500x320:128130821': 'h43 f4356 *a421719 *l563829', // 207
  '211x230:2683976030': 'k41 p4356 d434789 s2210 a422414 *l563829', // 209
  '211x230:3611078885': 'k51 p4356 d534779 s7280 a627585 *l564829', // 210
  '296x288:1396792710': 'k42 j3316 c4456 w437284 *l552809', // 211
  '331x271:3280447739': 'h43 d445678 s180271 v122075 *n442807', // 212
  '600x400:2408610666': 'h44 *w440108 *w440027', // 213
  '420x322:940960336': 'h41 g4356 *w431109 d445669 *a433647', // 214
  '534x330:756405866': 'h32 g4365 w3395 a431607 l456779', // 215
  '534x329:3121455347': 'h41 g4356 *w430109 *l564839', // 216
  '162x220:2751406488': 'k51 v410010 p4355 d435789 s0414 *l563839', // 217
  '300x300:2187970076': 'j3304 f4356 v436190 n353819 t678889', // 218
  '160x210:27384719': 'k41 p4356 *v421000 *d432578 *a421515', // 219
  '272x250:2435488117': 'h41 f4356 a420518 a627394 l453629 l656779', // 220
  '480x350:2144864574': 'j54 p235575 *n440209 *n450828 *v341100', // 221
  '163x180:559037842': 'j3103 f4164 c4354 l453728 l758789 w6180', // 223
  '180x260:1260044640': 'k41 v410100 c4356 d445679 a422212 s6478', // 224
  '247x260:3209778576': 'k41 p4356 *w430300 d445679 *l564839', // 225
  '152x240:2797748428': 'o21 o41 o53 o37 o67 o76 o14', // 227
  '331x271:814294614': 'h44 d445678 o43 s02025183 *n430609', // 228
  '141x265:1438817586': 'h42 g4456 c4356 p432738 a637282 l565859', // 229
  '147x212:483386597': 'h42 g4456 c4356 p432738 a637577 l565839', // 230
  '300x350:226054179': 'h42 c4356 *o20 a421506 a627384 *l552829 s8089', // 231
  '180x300:1230158864': 'h62 j5204 c5456 a531425 *l563839', // 232
  '105x190:3022330336': 'h41 g4356 d445679 *a423416 s3416', // 233
  '242x240:2951922403': 'j3203 v421170 c4456 s0621 *l562819 t458869', // 234
  '137x220:3712858886': 'o42 v411020 p4255 d445669', // 235
  '390x300:249972250': 'j0315 t1358858231 o82 v4140', // 236
  '144x200:3108600657': 'h41 r4356 *v422110 *a422618 *n261739', // 237
  '349x288:2083183224': 'h43 g4355 d345679 s240131 t5385', // 240
  '349x288:3001524602': 'h43 g4355 d345679 s240131 o72 o14', // 241
  '399x288:3226247301': 'h41 c4355 *a432404 d345699 *o36', // 242
  '399x288:721538120': 'h41 c4355 *w430112 d345699 *o36', // 243
  '400x250:1954767451': 'j3304 f4364 n341709 n446779 t6494866769', // 245
  '616x420:1607302163': 'j44 *v441100 p4457 *t440218 *n352819', // 246
  '400x320:4029755664': 'h41 g4457 *w430009 *l564839', // 247
  '635x330:166985180': 'j3315 c4455 w430216 w547394 n433709', // 248
  '415x275:1360638997': 'h42 r4356 *w430100 s194041 t567999 *l563829', // 249
  '582x360:1330478713': 'k42 p3355 *n441518 *t430100 t526899', // 250
  '400x300:492517505': 'h41 p4356 *d430309 *p382810', // 252
  '771x407:509773392': 'h44 d445678 *w440104 *t524118', // 254
  '209x193:105491798': 'j43 p4356 g234879 t3430196740 n444708', // 256
  '199x260:3975346796': 'k41 p4356 d445689 *a422416 *v430201', // 261
  '173x270:1918583204': 'j4202 t4267663839 *w450829', // 262
  '270x260:3887204437': 'j3204 f4356 q433969862534 n442709', // 263
  '233x232:396218579': 'o44 p4356 *n430109 *a422012 s4099', // 264
  '169x233:596344484': 'j6274 *v621019 f535637 w432719', // 265
  '192x181:3400827409': 'h41 o45 c4356 a430617 a637281 s2482 *l563839', // 266
  '393x330:2118528938': 'h41 *h23 *h02 p4467 a422648 b452939', // 267
  '480x300:3144612099': 'j2417 p2463 l649759 t32519378 n451919 t258686', // 268
  '480x300:856255656': 'j2417 p2463 l649759 t32519378 n451919 *v242807', // 269
  '165x260:3181672789': 'k42 *w431000 b4357 *a431618 t556869', // 270
  '243x270:3913485357': 'o41 p4356 o55 o58 *w431209 *n420809', // 271
  '80x200:3574483670': 'g3156 t466536 t542829 v433180', // 272
  '289x240:1687995134': 'h41 p4356 *w430409 *n441819 *t453809', // 273
  '450x353:383113892': 'j7144 v632040 c6367 l670549 l778469', // 274
  '206x240:1559638907': 'k41 v421090 p4356 *a423414 *l563829 t420839', // 275
  '250x240:1655743107': 'k41 v421090 p4356 *a423414 *l563829 t420839 s2116', // 276
  '323x288:1917882847': 'j2457 p3355 v323000 v538092 a536879', // 277
  '81x160:3153587932': 'p245771 *v543412', // 278
  '344x197:3450318671': 'h43 f4457 *w431302 *t441529 t655979', // 279
  '471x288:2686654628': 'j1303 t1432638709 v678770 t238827', // 280
  '85x214:944937449': 'h41 g4365 c4355 d345679 a332516', // 281
  '88x180:1762019356': 'h41 c4456 d445668 *l563839', // 282
  '800x310:2043851806': 'p0325547494 *o33 *g141726 o75', // 283
  '800x310:1578157632': 'p0325547494 *o33 *g141726 h52', // 284
  '114x190:750717468': 'h41 d435679 a422313 a637685 *l563839', // 286
  '280x350:1476107808': 'k41 p4355 *o23 *a422428 *n361619', // 287
  '212x240:2739922762': 'o41 r4356 *a422415 *l563829 s2109', // 288
  '351x360:1820677754': 'o61 t44627739 t453418 t56676859', // 289
  '544x288:3242598947': 'k43 *w430104 *v431301 d445678', // 292
  '350x300:2184232914': 'j1325 t31456298 *n332407 v2100', // 293
  '350x300:3948723111': 'j7364 t71543208 *n634597 v8100', // 294
  '350x200:2234714545': 'j8566 t84354209 v6806', // 295
  '350x200:1392187': 'j2406 t24534199 v3503', // 296
  '480x290:1706577098': 'k44 p234675 t430318 *n430719 *o34', // 298
  '480x290:768478600': 'k44 p234675 t430318 *n430719 *v441102', // 299
  '344x305:2915505786': 'j3102 f2466 q2359738191 l557879', // 301
  '209x201:4161273463': 'h51 d435688 s5304 a638281 *l563829', // 303
  '412x285:2680432617': 'j4356 f4234 *w430006 *n441809 o57', // 305
  '167x220:580276460': 'k41 p4355 d435679 s2107 o64 p2546', // 306
  '167x220:1234737863': 'k41 p4355 d435679 s2107 o64 v4150', // 307
  '277x288:3080471503': 'p356678 d718267 b016699', // 308
  '457x285:1300329889': 'j4414 p4356 *n430300 *t450829 *t536918', // 310
  '360x355:3922887487': 'c425466 a420423 a638401 t769056 n112022', // 311
  '39x85:3586490468': 'o43 w441101 t455769', // 312
  '200x201:127151352': 'j4567 o57 t55110103 p435776 n456728', // 313
  '160x100:3094557576': 'j4245 c345776 *t350306 *n551909', // 314
  '161x217:3684108196': 'j6336 o54 p153466 v321001', // 315
  '227x300:4122631588': 'j2432 t32286786 w415064 n697689', // 316
  '110x130:45977125': 'j4403 t44463216 w336590 n667568', // 317
  '326x280:2671912100': 'k41 p4356 *v430200 *p331629 *l563829', // 319
  '383x280:105995496': 'k41 p4356 *w431000 *p331629 *l563829', // 320
  '327x260:2134764049': 'j4206 p4255 *v421100 *t453919 t558992', // 322
  '181x164:3715463841': 'k41 g4357 d435689 s0381 a437533', // 325
  '450x353:4136404977': 'j6311 f254675 t35201301 *l451819 n687497 *t462406', // 326
  '450x353:3268656588': 'j6311 f254675 t35201301 *l451819 n687497 s3912', // 328
  '234x220:327676447': 'k42 c4356 o55 a421303 s3201 a638485 *l563829', // 330
  '540x339:2392939275': 't511003 t543290 t541294 t52493898 j4337', // 334
  '39x500:3455101004': 's5049', // 335
  '300x285:2502022906': 'j41 r4356 t543648899842 *n431200 *a422406', // 336
  '195x280:1937786518': 'h41 p4356 *w431102 *a422407 t54685876 v5234', // 337
  '195x280:1821456068': 'h41 p4356 *w431102 *a422407 t54685876 t5968', // 338
  '220x228:1301102081': 'h41 d435789 s1782 p273749 *l562809', // 340
  '386x320:1564009977': 'j3302 p4355 w440508 t538839 w628297', // 344
  '230x203:2357388270': 'k41 p4456 d346589 s2001 o64 *l563829', // 406
  '148x147:3549183772': 'h44 j4657 o45 p143587', // 407
  '417x288:433833273': 'j7227 q715605289937 g644959', // 408
  '150x150:1057435741': 'j4334 o52 n432617 a628485 l463437 l655879', // 409
  '275x270:3761091199': 'j2504 p245482 v645020 n457589 v5373', // 411
  '275x270:3035293231': 'j2504 p245482 v645020 n457589 w437024', // 412
  '275x270:3180360578': 'j2504 p245482 v645020 n457589 n5358', // 413
  '275x270:3723533556': 'j2504 p245482 v645020 n457589 t557963', // 414
  '279x270:1616593647': 'j2504 p245482 v645020 n457589 n421503', // 416
  '275x270:3420952571': 'j2504 p245482 v645020 n457589 q11737519', // 417
  '250x250:2448238329': 'o32 o54 j6382 n639396 *l564839', // 418
  '268x205:1603538336': 'j7392 p245574 t352100 *n452718', // 419
  '162x210:3268978292': 'j3412 c4355 b421627 l553629 l657989', // 420
  '150x300:2872815571': 'h31 *v421100 d334679 s7598', // 421
  '80x107:2308448390': 'h43 o31 o61 c4456 s2600 a637586 *l563829', // 422
  '192x256:827906152': 'h41 c4356 a321414 a627280 s3361 *l563839', // 423
  '310x300:1122877985': 'h43 *v421100 *t441708 *t453939', // 424
  '128x198:57670439': 'h41 g4256 d445689 *a421517', // 425
  '225x250:913890918': 'k41 p4355 *v431101 *a431406 s0584 *l563829', // 426
  '400x300:3425532242': 'o32 f244676 *n330719 *n352939 *v341100', // 427
  '400x275:1298308833': 'h31 p344677 *b430108 *n341618', // 428
  '314x300:3698712361': 'o61 p715244 *b451309 v4401', // 442
  '258x280:4264900140': 'j6213 p634827 n660718 w643629', // 444
  '236x300:2229832299': 'j4162 t426376 l554729 l668889 v415100', // 445
  '234x240:3578216176': 'o34 f4357 *v431200 *a421509 *o45', // 446
  '550x300:304178951': 'h65 j5647 g320709 q76919208', // 447
  '362x290:2370366672': 'k42 o35 *w430000 *n451928', // 448
  '250x422:790404209': 'k43 c4456 s2490 *l553829', // 449
  '270x246:2105532103': 'k41 p4356 s1306 s1583 a421635 *l552829', // 450
  '250x244:3775601392': 'k41 p4356 *w431202 *l563829', // 451
  '370x319:2079265842': 'k42 p4356 d237688 s2482 a627383 *l562829', // 452
  '175x200:631624886': 'k41 p4356 v421161 *l552819', // 453
  '183x180:3071945807': 'j4212 p4356 n341719 a637587 *l563829', // 454
  '185x240:3870306986': 'o41 c4356 d435679 *a423415 *l563839', // 455
  '142x240:3667928097': 'k41 p4356 d435768 s2466 l465859', // 456
  '348x360:3260083523': 'o43 j5457 q4461382788 n443718', // 457
  '164x125:4153458742': 'h41 g526486 q751328899408', // 458
  '300x300:1762558473': 'j4304 f4356 n411304 *l552829', // 459
  '300x300:2946025873': 'k31 v332210 k62 v643090 p346577 *l461829', // 460
  '232x220:2371613425': 'j6234 a413214 a434587 p4357 *l553829', // 465
  '242x250:1376552971': 'k41 r4356 *a421505 s2566 *l553819', // 466
  '131x160:3370992774': 'k43 p4356 v4280 *n431608', // 467
  '640x347:1549522843': 'j3618 f235384 v633111 n352519', // 468
  '417x288:429346427': 'j6407 p4455 *w431008 l465829 t64818754 t620415', // 469
  '417x288:3239856245': 'j6407 p4455 *w431008 l465829 t64818754 s3600', // 470
  '417x288:4108502325': 'j4103 r4356 *w430006 *b551829 t647898', // 471
  '446x300:1353137433': 'o45 *w431000 *t441819', // 472
  '306x295:4142325915': 'h43 p4356 s1590 w648395 *l564829', // 473
  '207x220:3222303993': 'k43 o32 v4162 a422615 a627483 t656798 *l563839', // 477
  '308x330:3795867193': 'h43 o55 *o22 *p332518 *n552819', // 478
  '197x240:1346784454': 'k41 p4356 d345679 s0583 *l562839', // 479
  '259x280:3430525955': 'j4193 f4356 t4236291378 *l563839 *w421100', // 482
  '139x140:3319301697': 'o45 q411509859141 *s4505 *s4511', // 483
  '260x280:2265927188': 'j4193 f4356 t4236291378 *l563839 j4292', // 484
  '196x210:2063024570': 'h41 g4254 a431405 a637384 d446689 o57', // 485
  '699x366:2144291958': 'j4457 p245674 *v431000 *v441403', // 486
  '391x366:959211147': 'o56 o35 t311000 t345012 t245396', // 487
  '354x315:673683115': 'j4718 p145573 t35878041 n450629 v6391', // 489
  '354x342:2491750215': 'j4718 p145573 t35878041 n450629 n346200', // 490
  '338x300:4061273955': 'h41 g4356 w431101 d435679 s1597', // 492
  '338x300:2768799625': 'h41 g4356 d445679 *l564839', // 493
  '500x300:3564090559': 'j6527 f4356 *t441119 *n333728', // 494
  '545x300:389706619': 'h44 *w430004 *b451819 *n543799', // 495
  '85x130:3096384643': 'j4253 j5668 p4155 v4110', // 497
  '360x532:2491175178': 'h41 g4256 c4356 *a422615 *l563829', // 499
  '160x288:2610322623': 'h51 d5368 a422617 w4404 l465839', // 502
  '170x288:2412111461': 'h51 f4365 a422617 l453729 l656879', // 503
  '210x288:3258360434': 'k41 p4356 o36 d446788 s2691 a635679', // 506
  '240x288:2426536244': 'h41 g4356 w4204 d445679 s5692', // 507
  '175x240:3190856931': 'h53 p4355 t43120390 *b451819 v6319', // 509
  '175x240:876010768': 'h53 p4355 t43120390 *b451819 n345788', // 510
  '265x340:2132120955': 'j4407 o62 l536879 n341727 t653719', // 511
  '185x250:2930758587': 'h31 p4356 d435689 a627495 s4509', // 513
  '185x250:3768603824': 'h31 r4356 *n421609 t536779 l456969', // 514
  '200x300:3157786200': 'o58 d4157 *v440100', // 515
  '216x199:3042238047': 'q378460156819 t559796', // 517
  '347x270:2912699029': 'h43 g4356 d445689 *n331629', // 518
  '458x338:3146479641': 'o31 c4356 d147598 o57 n331607', // 519
  '128x233:3069847697': 'k43 v4550 d435689 *l563839 s4050', // 521
  '240x190:1193312565': 'j4404 f4356 a420413 a637391 *l552819', // 523
  '271x256:3491909453': 'j4404 f4356 a420617 *l562829', // 524
  '280x260:1242589655': 'j5112 f4365 n231628 *l553829 t431719', // 525
  '273x268:792166961': 'j5263 t532657 *n531536 *l463829 t3418', // 526
  '344x260:3496618171': 't493741 *t440122 *t449425 *n471929', // 527
  '190x213:703170930': 'j4192 f4356 q213975829216', // 528
  '158x212:3297171805': 'j4250 c4356 w432729 l565779', // 530
  '270x142:3856267828': 'h41 g4356 *w440109 *l563829', // 535
  '384x288:3875973698': 'j4414 *w431009 *t451629', // 536
  '159x195:1447999008': 'h41 g4355 d345679 s0417 *l563839', // 541
  '650x350:3439427126': 'j2513 c2455 h72 d527699 w735191', // 543
  '500x350:3547410652': 'h34 g4456 *t430100 *t451909 s4399', // 545
  '500x280:2822523033': 'h34 g4456 d247689 s4389', // 547
  '201x238:1954328344': 'o45 q411609859141', // 549
  '300x250:1054637853': 'h73 f6334 w451409 w440000', // 553
  '200x300:2704425777': 'h42 p4457 *t451809 *v421100', // 554
  '175x332:1845172320': 'h51 g4356 d445689 *l564839', // 556
  '598x332:454036904': 'h41 f4356 *w430209 *b462839', // 558
  '123x227:2852057051': 'h41 *v420100 d445668 *l573839 o45', // 560
  '123x210:1080233500': 'h41 *v420100 d445668 *l573839 v4162', // 561
  '123x210:1428290672': 'h41 *v420100 d445668 *l573839 t313658', // 562
  '108x180:2002496926': 'h41 g4356 d445668 *l573839', // 563
  '221x260:546867055': 'j3313 t3142827849 n432317', // 564
  '226x320:2391375492': 'j4351 p4456 n341919 b456789', // 565
  '571x360:3348590281': 'p145584 s1077 s0672', // 566
  '344x311:4012238389': 'h61 t6116288864 n627889', // 567
  '404x320:3470076833': 'k61 j6446 s7216 t641829', // 568
  '700x300:36419331': 'p145584 *w431003 *h35 h22 h53 h72 h87', // 570
  '700x300:2984889995': 'p145584 *w431003 *h35 h22 h51 h72 h85', // 571
  '700x300:2083297579': 'p145584 *w431003 *h35 h23 h54 h72 h87', // 572
  '700x300:542038455': 'p145584 *w431003 *h35 h32 h53 h72 h86', // 573
  '700x300:3517972071': 'p145584 *w431003 *h35 h33 h51 h74 h87', // 574
  '700x300:162364226': 'p145584 *w431003 *h35 h34 h56 h62', // 575
  '700x300:3811580477': 'p145584 *w431003 *h35 h42 h72', // 576
  '700x300:4054044395': 'p145584 *w431003 *h35 h42 h67', // 577
  '700x320:1780781659': 'p145584 *w431003 *h35', // 579
  '159x230:1538659323': 'h51 g4356 p3555 *n461829', // 591
  '316x245:176678186': 'j4416 f437587 v432100 b556979', // 594
};
