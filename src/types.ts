// データの形。種族名・技名などは英語名（Showdown表記）で保存し、表示時に日本語へ変換する。

export type StatKey = 'hp' | 'atk' | 'def' | 'spa' | 'spd' | 'spe';
export type Stats = Record<StatKey, number>;

export interface Member {
  species: string;
  item: string;
  ability: string;
  nature: string;
  sp: Stats; // 能力ポイント（チャンピオンズのSP）
  moves: string[]; // 最大4つ
  memo: string;
}

export interface Team {
  id?: number;
  groupId: number; // 同じ構築のバージョンをまとめるID（最初の版のid）
  version: number;
  versionNote: string;
  name: string;
  teamCode: string;
  members: Member[];
  memo: string;
  createdAt: number;
}

export type Action =
  | { kind: 'move'; name: string }
  | { kind: 'switch'; name: string }
  | { kind: 'none' };

export type Hp = 'high' | 'mid' | 'low';

export interface Turn {
  n: number;
  myActive: string;
  oppActive: string;
  my: Action;
  opp: Action;
  order?: 'first' | 'second';
  faintMe: boolean;
  faintOpp: boolean;
  hpMe?: Hp;
  hpOpp?: Hp;
  luck: string[];
  // 振り返りで付ける「分岐ターン」
  branch?: { alt?: Action; note: string; myView?: string };
}

export interface WhatIf {
  picks: string[]; // 1体目が初手
  myEstimate: number; // 自分の勝率予想（%）
  reason: string;
  createdAt: number;
}

export interface Judge {
  predHit?: boolean; // 想定（相手の選出・初手予想）は当たったか
  pickGoodVsPred?: boolean; // 想定に対して自分の選出は良かったか
  bestPicks: string[]; // 正解だと思う選出（1体目が初手）
  pivot?: boolean; // 出し負けたとき引き先はいたか
}

export interface Match {
  id?: number;
  date: number;
  teamId: number;
  groupId: number;
  myRate?: number;
  oppRate?: number;
  opp6: string[];
  predLead?: string;
  predPicks: string[];
  myPicks: string[]; // 1体目が初手
  oppPicks: string[]; // 場に出た相手（1体目が初手）
  turns: Turn[];
  result?: 'win' | 'lose';
  tags: string[];
  judge: Judge;
  whatIfs: WhatIf[];
  memo: string;
  status: 'live' | 'done';
}

// 相手ポケモンごとに覚えておく情報（判明した技・ダメ計の想定）
export interface OppInfo {
  species: string;
  moves: string[];
  item: string;
  ability: string;
  atkPreset: SpPreset;
  defPreset: SpPreset;
}
export type SpPreset = 'none' | 'half' | 'max';

export const emptyStats = (): Stats => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
export const emptyMember = (): Member => ({
  species: '',
  item: '',
  ability: '',
  nature: '',
  sp: emptyStats(),
  moves: [],
  memo: '',
});
