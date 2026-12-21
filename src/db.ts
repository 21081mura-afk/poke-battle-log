import Dexie, { type EntityTable } from 'dexie';
import type { Match, OppInfo, Team } from './types';

// データは端末のブラウザ内（IndexedDB）に保存する。サーバーには送らない。
export const db = new Dexie('poke-battle-log') as Dexie & {
  teams: EntityTable<Team, 'id'>;
  matches: EntityTable<Match, 'id'>;
  opp: EntityTable<OppInfo, 'species'>;
};

db.version(1).stores({
  teams: '++id, groupId, createdAt',
  matches: '++id, date, teamId, groupId, status',
  opp: 'species',
});

export async function getOpp(species: string): Promise<OppInfo> {
  return (
    (await db.opp.get(species)) ?? {
      species,
      moves: [],
      item: '',
      ability: '',
      atkPreset: 'max',
      defPreset: 'none',
    }
  );
}

export async function saveOpp(info: OppInfo) {
  await db.opp.put(info);
}

export async function addOppMove(species: string, move: string) {
  const info = await getOpp(species);
  info.moves = [move, ...info.moves.filter((m) => m !== move)];
  await saveOpp(info);
}

// バックアップ（JSON書き出し・読み込み）
export async function exportAll() {
  return JSON.stringify({
    version: 1,
    exportedAt: new Date().toISOString(),
    teams: await db.teams.toArray(),
    matches: await db.matches.toArray(),
    opp: await db.opp.toArray(),
  });
}

export async function importAll(json: string) {
  const data = JSON.parse(json);
  await db.transaction('rw', db.teams, db.matches, db.opp, async () => {
    await db.teams.clear();
    await db.matches.clear();
    await db.opp.clear();
    await db.teams.bulkPut(data.teams ?? []);
    await db.matches.bulkPut(data.matches ?? []);
    await db.opp.bulkPut(data.opp ?? []);
  });
}

// 設定（端末ごと）
export const settings = {
  get calcEnabled() {
    return localStorage.getItem('calcEnabled') !== 'false';
  },
  set calcEnabled(v: boolean) {
    localStorage.setItem('calcEnabled', String(v));
  },
};
