# CLAUDE.md

ポケモンチャンピオンズ（シングル6→3）の対戦記録・振り返り用PWA。持ち主は日本語話者なので、説明やコメントは日本語で書く。

- スタック: Vite + React + TypeScript、保存は Dexie（IndexedDB、端末内のみ）、PWA は vite-plugin-pwa
- 確認: `npm run build`（型チェック込み）と `npm run lint`。画面や動作に関わる変更は、加えて `verify` スキルでアプリを開いて確かめる
- 配信: main への push で GitHub Actions が GitHub Pages にデプロイ（base は `/poke-battle-log/`）
- 種族・技・持ち物は英語名（Showdown表記）で保存し、表示時に `src/names.ts` で日本語にする
- ダメ計は `src/features/calc/` に閉じ込める。本体からは `src/features/types.ts` の `CalcFeature` 経由でしか使わない（いつでも削除できるようにするため）
- マスターデータ（種族値・覚える技）は持ち主が自分で整理する方針。勝手に同梱しない
- スマホで対戦中に片手で使う前提: 大きいボタン、確認ダイアログを増やさない、よく押すものは画面下側
