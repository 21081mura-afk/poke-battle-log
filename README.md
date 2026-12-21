# 対戦ログ（ポケモンチャンピオンズ 対戦記録・振り返りアプリ）

シングル（6→3）の対戦をスマホでターンごとに記録し、選出・初手・立ち回り・読みを振り返るためのWebアプリです。
記録はスマホのブラウザ内（IndexedDB）にだけ保存され、サーバーには送られません。

要件定義: https://claude.ai/artifact/AP1TAJgSAHWAb6YpfAZn2U

## できること

| タブ | 内容 |
| --- | --- |
| 記録 | 試合前に相手6体・想定（初手と選出）・自分の選出を入力 → ターンごとに双方の行動をタップで記録 → 勝敗・敗因タグ・自己判定 |
| 履歴 | 試合一覧と絞り込み。試合を開くとターンの流れ、分岐ターンの印と別案、もしも検討（別の選出と自分の勝率予想） |
| 分析 | 勝率とレート推移、負けの4分類（想定×選出）、想定の的中率、苦手な相手、勝てている選出、敗因タグ。構築ごと・バージョンごとに切替 |
| 構築 | 6体の育成（持ち物・特性・性格・能力ポイント・技）、チームコード（タップでコピー）、バージョン管理、バックアップ |

ダメ計は試合中に技ボタンを**長押し**すると出ます。

## パソコンでの開発手順（GitHub ＋ VS Code）

必要なもの: Git、Node.js 22 以上、VS Code（Claude Code 拡張）

### 0. Node.js を入れる（最初の1回だけ）

`npm` が「認識されません」と出るときは Node.js が入っていません。

1. https://nodejs.org/ja から **LTS** 版をダウンロードしてインストール（Windows は .msi、設定はすべて既定のままでOK）
2. **VS Code とターミナルをいったん全部閉じて開き直す**（開き直さないと npm が見つからないままです）
3. `node -v` と `npm -v` でバージョンが表示されれば完了

Windows の PowerShell で `npm` 実行時に「スクリプトの実行が無効」と出たら、`npm.cmd install` のように `npm.cmd` を使うか、
`Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` を一度実行します。

### 1〜4. フォルダ作成から起動まで

```bash
# 1. 作業用フォルダを作って移動（場所は好みで）
mkdir -p ~/dev            # Windows(PowerShell) は: mkdir $HOME\dev
cd ~/dev                  # Windows(PowerShell) は: cd $HOME\dev

# 2. GitHub からコードを取ってくる（poke-battle-log フォルダができる）
git clone https://github.com/21081mura-afk/poke-battle-log.git
cd poke-battle-log

# 3. VS Code で開く
code .

# 4. VS Code のターミナルで
npm install
npm run dev     # http://localhost:5173/poke-battle-log/ で確認
```

`code` が使えないときは、VS Code のコマンドパレット（Mac: ⌘⇧P / Win: Ctrl+Shift+P）で「Shell Command: Install 'code' command in PATH」を実行するか、VS Code の「フォルダーを開く」で poke-battle-log を開きます。

- スマホから同じWi-Fiで確認したいとき: `npm run dev -- --host` で表示される `Network:` のURLを開く
- 変更したら `git add` → `git commit` → `git push`。main に push すると GitHub Actions が自動でビルドし、GitHub Pages に公開されます
- 公開URL: https://21081mura-afk.github.io/poke-battle-log/
- スマホでは Safari で公開URLを開き、共有 → 「ホーム画面に追加」でアプリのように使えます

### GitHub Pages を有効にする（最初の1回だけ）

リポジトリの Settings → Pages → Build and deployment の Source を **GitHub Actions** にする。
（非公開リポジトリで Pages を使うには GitHub Pro 以上が必要です。無料プランならリポジトリを Public にします。記録データはリポジトリに入らないので、公開されるのはコードだけです）

## フォルダ構成

```
src/
  App.tsx              下のタブ切替
  types.ts             データの形（構築・試合・ターン）
  db.ts                端末内保存（Dexie / IndexedDB）とバックアップ
  logic.ts             集計（勝率、想定×選出の4分類 など）
  names.ts             日本語名 ↔ 英語名 の対応と検索
  data/names.json      名前の対応表（scripts/build-names.mjs で生成）
  ui.tsx               共通部品（ドット絵、検索、アイコン選択 など）
  screens/             各タブの画面
  features/
    index.ts           取り外し可能な機能の登録場所
    types.ts           取り外し可能な機能のインターフェース
    calc/              ダメ計とそれを使った敗因表示（ここだけ消せば外せる）
scripts/build-names.mjs  名前の対応表を作り直すスクリプト
```

## ダメ計を外すには

- 一時的に隠す: アプリの「構築」タブ下の設定でオフ
- 完全に削除する:
  1. `src/features/index.ts` の import 行を消し、`calcFeature` を `null` にする
  2. `src/features/calc/` フォルダを削除
  3. `npm uninstall @smogon/calc`

本体は `src/features/types.ts` のインターフェースしか参照していないので、他のファイルを直す必要はありません。

## データについて

- アプリが持っているのは**名前の対応表だけ**です（ポケモン・技・持ち物・特性・性格の日本語名と英語名）。種族値や覚える技などのマスターデータは持っていません
- 相手の技は、一度入力すると相手ポケモンごとに保存され、次から候補に並びます
- ドット絵は表示するときに Pokémon Showdown から読み込みます（リポジトリには入れていません）。個人で見る範囲での利用にとどめてください
- 名前の対応表を作り直す: `node scripts/build-names.mjs`

## 使っているもの（ライセンス）

| 名前 | 用途 | ライセンス |
| --- | --- | --- |
| [@smogon/calc](https://github.com/smogon/damage-calc) | ダメ計（チャンピオンズの計算式） | MIT |
| [PokeAPI](https://github.com/PokeAPI/pokeapi) | 日本語名 | BSD-3-Clause |
| [React](https://react.dev/) / [Vite](https://vite.dev/) | 画面・ビルド | MIT |
| [Dexie](https://dexie.org/) | 端末内保存 | Apache-2.0 |
| [vite-plugin-pwa](https://github.com/vite-pwa/vite-plugin-pwa) | ホーム画面追加・オフライン | MIT |
| [Pokémon Showdown](https://play.pokemonshowdown.com/sprites/) のドット絵 | 画像表示 | 利用条件なし（権利は株式会社ポケモン等）。個人利用のみ |

ポケモンの名前・画像の権利は Nintendo / Creatures Inc. / GAME FREAK inc. / 株式会社ポケモンに帰属します。
