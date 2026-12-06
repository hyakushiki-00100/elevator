# itch.io の新しいプロジェクト:倉庫ゲーム(仮。ロボ+ドローン、2026-12-06)

Rule the Lift のエレベーターを無くして転用した試作(CLAUDE.md 5.10節)。素材は `out/itch-wh/`(表紙は開発サーバーの `warehouse.html?cover=itch|landscape`、`src/wh/cover.ts`)、ZIP は `out/release/warehouse-prototype.zip`(`npm run package`)。

## 入力欄ごとの中身

| 欄 | 入れるもの |
|---|---|
| Title | `Rule the Warehouse` |
| Project URL | `rule-the-warehouse`(自動で入る。好みで変更) |
| Short description or tagline | `Robots drive, drones fly. Stack rule cards to run the warehouse.` |
| Classification | Games |
| Kind of project | HTML |
| Release status | Prototype |
| Pricing | No payments(または $0 or donate) |
| Uploads | `warehouse-prototype.zip` を上げ、「This file will be played in the browser」にチェック |
| Embed options | Viewport dimensions 960 × 540 / 「Mobile friendly」にチェック(Orientation: Landscape)/「Fullscreen button」にチェック |
| Description | 下の英語の文(日本語の訳は確認用) |
| Genre | Strategy |
| Tags | `automation`, `management`, `robots`, `drones`, `puzzle`, `strategy`, `simulation`, `logistics`, `casual`, `no-text` |
| AI generation disclosure | Rule the Lift と同じく申告(Code・Graphics。効果音・BGM は Rule the Lift のものを使っているので Sounds も) |
| Community | Comments |
| Visibility & access | 最初は Draft。iPhone で確かめてから Public |
| Cover image | `cover-itch-630x500.png` |
| Screenshots | `screenshot-1-small-warehouse.png` 〜 `screenshot-6-result.png`(6枚) |
| (任意)バナー | `cover-landscape-1920x1080.png` |

## Description(英語)

**Rule the Warehouse** - a small browser game about running a warehouse with robots and drones.

Boxes pop up next to the shelves. Each one has a colored tape: carry it to the loading dock of the same color before it gives up and disappears.

**Two kinds of workers**
- **Robots** drive along the aisles. They carry up to 2 boxes, heavy ones included.
- **Drones** fly straight over the shelves - fast, but only one light box at a time, and they have to go back to the charger when the battery runs low.

**From tapping to automating**
- Day 1: tap a box and your robot goes to get it.
- After each day you get a new rule card: Nearest box, Same dock (batch boxes for one dock), Heavy first.
- Give each robot and drone its own row of cards. Cards are checked from left to right; the first one that fits picks the next box.
- An automated day is scored as the average of 20 simulated days, so a better rule set really scores better.

**Features**
- 4 warehouses: a small one, far-away docks, a drone squad with heavy boxes, and a big mixed floor.
- No text in the UI (numbers, colors and icons only), no account, free.
- Works on desktop and mobile (landscape).

This is an early prototype, made from the engine of my elevator game "Rule the Lift". Which rule set worked best for you? Please tell me in the comments!

## 日本語の訳(確認用。ページには英語だけ)

**Rule the Warehouse** — ロボとドローンで倉庫を回す、小さなブラウザゲーム。

棚の横に箱が現れます。箱には色のテープ。待ちきれずに消えてしまう前に、同じ色の出荷口へ運びましょう。

**2種類の運び手**
- **ロボ**は通路を走ります。箱を2個まで、重い箱も運べます。
- **ドローン**は棚の上をまっすぐ飛びます。速いけれど、軽い箱を1個ずつだけ。電池が減ると充電台へ戻ります。

**タップから自動化へ**
- 1日目:箱をタップすると、ロボが取りに行きます。
- 1日終えるごとに、新しいルールのカードが手に入ります:近い箱へ・同じ出荷口のものをまとめる・重い箱を優先。
- ロボとドローンに1行ずつカードを並べます。カードは左から順に確かめられ、最初に当てはまったカードが次の箱を決めます。
- 自動で動かした日は、20日分を計算した平均で点が決まります。良いルールは、運ではなく本当に高い点になります。

**特徴**
- 倉庫は4つ:小さな倉庫・出荷口が遠い倉庫・重い箱の多いドローン部隊・大きな倉庫。
- 画面に文字なし(数字・色・アイコンだけ)、登録不要、無料。
- PC とスマホ(横向き)で遊べます。

エレベーターのゲーム「Rule the Lift」の仕組みから作った、早い段階の試作です。どのルールが一番うまくいったか、コメントで教えてください!

## 注意
- 倉庫は4つ・カードは3枚だけの試作。1日目から2日目への流れ(カードを手に入れる → 編集画面)は Rule the Lift より簡単な作り(カードはタップで足す・外す)。
- 未確認:実機(スマホ)での遊びやすさ、面白さ。
