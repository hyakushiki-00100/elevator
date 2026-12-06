# itch.io の新しいプロジェクト:ルール対決版(案5の試作、2026-12-06)

今の Rule the Lift のページとは別に作り、試遊・反応を見るためのページ。素材は `out/itch-vs/`(`node` の撮影スクリプトで作成。表紙は `?cover=itch-vs` / `?cover=landscape-vs`)、ZIP は `out/release/rule-the-lift-vs.zip`。

## 入力欄ごとの中身

| 欄 | 入れるもの |
|---|---|
| Title | `Rule the Lift: Rival` |
| Project URL | `rule-the-lift-rival`(自動で入る。好みで変更) |
| Short description or tagline | `Beat the rival building next door - with rule cards, not code.` |
| Classification | Games |
| Kind of project | HTML |
| Release status | Prototype |
| Pricing | No payments(または $0 or donate) |
| Uploads | `rule-the-lift-vs.zip` を上げ、「This file will be played in the browser」にチェック |
| Embed options | Viewport dimensions 960 × 540 / 「Mobile friendly」にチェック(Orientation: Landscape)/「Fullscreen button」にチェック / 「Automatically start on page load」は外す(itch.io の既定のまま) |
| Frame options | 「Click to launch in fullscreen」は外す(スマホでは itch.io が自動で全画面にすることがある。確信度: 中) |
| Description | 下の英語の文(日本語の訳は確認用) |
| Genre | Strategy |
| Tags | `elevator`, `management`, `automation`, `puzzle`, `strategy`, `simulation`, `minimalist`, `casual`, `relaxing`, `no-text` |
| AI generation disclosure | 今までどおり申告(Code・Graphics・Sounds) |
| App store links / Custom noun | 空のまま |
| Community | Comments(試遊の感想をもらうため) |
| Visibility & access | 最初は Draft(または Restricted)。iPhone で確かめてから Public |
| Cover image | `cover-itch-vs-630x500.png` |
| Screenshots | `screenshot-1-office-rush.png` 〜 `screenshot-5-three-lifts.png`(5枚) |
| (任意)背景・バナー | `cover-landscape-vs-1920x1080.png`(Edit theme → Banner に使える) |

## Description(英語)

**Rule the Lift: Rival** - a small browser game about running elevators.

The building next door is run by a smug rival with fixed rules. Your building gets exactly the same passengers. Stack rule cards to automate your elevators and beat the rival's score.

**How it works**
- Day 1: tap floors to send your car. Keep people from giving up and taking the stairs.
- After each day you get a new rule card: Nearest call, Same direction first, Express to the lobby, Low/High zone, No bulky luggage.
- Cards are checked from left to right, and the first one that fits decides where the car goes next.
- During the day you see both buildings side by side, with a live race of the two scores.
- Win with a better rule set, not with luck: an automated day is scored as the average of 20 simulated days, for you and for the rival.

**Features**
- 12 buildings (offices, a department store, hotels) with up to 3 elevators and 10 floors.
- A crown on every building where you beat the rival.
- No text in the UI (numbers, colors and icons only), no account, free.
- Works on desktop and mobile (landscape).

This is a prototype of a "rival mode" for Rule the Lift. Did the duel make you want to try one more rule set? Please tell me in the comments!

## 日本語の訳(確認用。ページには英語だけ)

**Rule the Lift: Rival** — エレベーターを運行する小さなブラウザゲーム。

隣のビルは、決まったルールで動く、得意げなライバルが運行しています。あなたのビルには、まったく同じ乗客が来ます。ルールのカードを並べてエレベーターを自動化し、ライバルの点を上回りましょう。

**遊び方**
- 1日目:階をタップしてかごを送ります。待ちきれずに階段で帰る人が出ないように。
- 1日終えるごとに、新しいルールのカードが手に入ります:近い呼び出しへ・同じ方向を優先・空なら急行で1階へ・下層/上層担当・大荷物お断り。
- カードは左から順に確かめられ、最初に当てはまったカードが、かごの次の行き先を決めます。
- 1日の間、2つのビルが並んで動き、点数の競争がその場で見えます。
- 運ではなくルールの良さで勝つ:自動で動かした日は、自分もライバルも20日分を計算した平均で点が決まります。

**特徴**
- 建物は12(オフィス・デパート・ホテル)、エレベーターは最大3基、10階建てまで。
- ライバルに勝った建物には王冠。
- 画面に文字なし(数字・色・アイコンだけ)、登録不要、無料。
- PC とスマホ(横向き)で遊べます。

Rule the Lift の「ライバル対決」の試作版です。対決があると「もう1回ルールを変えて試したい」と思えたか、コメントで教えてください!

## 注意
- この ZIP は試作のビルド(`npm run build:vs`)。今の公開版(`rule-the-lift-itch.zip`)とは別物で、保存データは同じ端末・同じ itch.io のページの中でだけ残る(ページが違えば別の保存、と推測。確信度: 中)。
- itch.io の入力欄の名前は、2026-11-24 に Rule the Lift を登録したときの画面に合わせた(画面が変わっていれば読み替える)。
