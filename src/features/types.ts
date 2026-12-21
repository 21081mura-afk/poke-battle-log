import type { ReactNode } from 'react';
import type { Match, Member, OppInfo } from '../types';

// 取り外し可能な機能（ダメ計とそれを使った敗因表示）のインターフェース。
// 本体はこの型だけを知っていて、中身（features/calc）を直接は参照しない。
export interface CalcFeature {
  // ターン入力画面：技を長押ししたときに出すダメ計パネル
  TurnCalcPanel: (props: {
    attackerSide: 'me' | 'opp';
    move: string;
    me: Member;
    opp: OppInfo;
    onOppChange: (o: OppInfo) => void;
    onClose: () => void;
  }) => ReactNode;
  // 振り返り：もしも検討での対面表（自分の選出 × 相手6体の確定数）
  MatchupTable: (props: { picks: Member[]; opps: OppInfo[] }) => ReactNode;
  // 振り返り：分岐ターンの別行動のダメ計
  BranchCalc: (props: { me: Member; opp: OppInfo; move: string }) => ReactNode;
  // 分析：敗因の参考表示（苦手な相手に対する自分の最大打点）
  WeakOppHints: (props: { team: Member[]; opps: OppInfo[]; matches: Match[] }) => ReactNode;
}
