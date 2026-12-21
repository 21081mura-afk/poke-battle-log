import type { CalcFeature } from './types';
import { calc } from './calc';

// ─────────────────────────────────────────────
// ダメ計（とそれを使った敗因表示）を完全に削除する手順
//   1. 下の import 行を消し、calcFeature を null にする
//   2. src/features/calc フォルダを削除する
//   3. package.json から @smogon/calc を消す（npm uninstall @smogon/calc）
// 一時的に隠すだけなら、アプリの「構築」タブ下の設定でオフにできる。
// ─────────────────────────────────────────────
export const calcFeature: CalcFeature | null = calc;
