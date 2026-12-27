# 第21回ブログ 画像仕様・生成プロンプト

- 表紙は16:9、配信幅1200px、幅320pxで確認。右に大きな主コピー「休業中の」「LINE受付」、左下に図、左上に仕事中の人物。写真に「※イメージ」。濃紺、生成り、黄色を使用。人物は実在の関係者の描写ではない。
- 直近3枚：第20回は上の見出し、左下にスマホと検証用の箱、右下に着席した女性。第19回は左に横向きの男性、右上に見出し、右下に引継ぎ票。第18回は左に見出しと確認図、右に資料を見る女性。太い短文、濃紺、図と写真の組合せを踏襲し、右側の縦方向に見出しをまとめ、写真と図を左に重ねる。
- 本文図解はスマホ表示幅288pxを下限に確認。順序を主役にし、「休業案内」「未対応に残す」「再開後に確認」を矢印でつなぐ。V11見本からやわらかい線、淡い黄土色、道具の輪郭を参照。図中に人物、ロゴ、実在する日付、成果数値を入れない。文字と矢印は後工程で編集可能な配置として重ねる。
- 読者：休業をまたいで受付する担当者。理解させること：案内の表示後も、業務側の未対応記録と営業再開後の確認が必要。

## 表紙生成プロンプト

Create a wide 16:9 Wa-Node Japanese editorial blog cover. Upper-left and middle-left candid realistic Japanese shop operations worker, woman about 50 short black hair in rust cardigan, seated sideways looking down toward a desk calendar, hands mostly behind a monitor, natural winter window light, ordinary small office. Low on the left overlapping the scene, simple large cream graphic of message bubble next to calendar with day square highlighted, graphic represents a reply schedule, no arrows. Right 57 percent a flat deep navy #101d3b panel reserved entirely clear for later typography. Natural texture; restrained cream #f8f4ed and yellow #f6d65f. No text, no letters, no dates, no logos, no pseudo UI, no artificial glow. We will add exact Japanese headline and image annotation later.

## 本文図解生成プロンプト

Wide 2:1 editorial infographic illustration only, NO text or labels. Wa-Node hand-drawn gentle charcoal lines, ivory near-white background, muted pale ochre and deep slate, generous gaps, three large evenly spaced objects at 17%, 50%, 83% center positions at mid-height: left an upright smartphone showing a simple single large message bubble; center a paper-tray holding a short stack of pending records with a small desk calendar behind it; right an open incoming-work checklist with two unfilled lines followed by one visible check mark and a pencil. Leave gaps for arrows to be added later and ample clear bottom for Japanese labels. No people, letters, numbers or logos, no cards around objects, no shadows except subtle paper shading, no gradients. Make the relation and distinct silhouettes readable on a smartphone.
