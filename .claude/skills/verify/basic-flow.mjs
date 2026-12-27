// 基本の流れ: 構築を登録 → 試合を記録 → 履歴 → 分析。再読み込みで記録が消えないことも見る。
import { withApp } from './open-app.mjs';

await withApp(async (page, { shot }) => {
  const button = (name) => page.getByRole('button', { name, exact: true });
  const tab = (name) => page.locator('.tabbar').getByRole('button', { name, exact: true }).tap();
  // 検索画面で名前を入れて選ぶ
  const pick = async (name) => {
    await page.locator('.modal input').fill(name);
    await page.locator('.modal-item').filter({ hasText: name }).first().tap();
    await page.locator('.modal').waitFor({ state: 'detached' });
  };
  const section = (title) => page.locator('.section').filter({ has: page.getByRole('heading', { name: title }) });

  // 構築を登録
  await tab('構築');
  await button('＋ 構築を登録').tap();
  await page.getByLabel('構築名').fill('確認用の構築');
  const mine = [
    ['ガブリアス', 'じしん'],
    ['リザードン', 'かえんほうしゃ'],
    ['カビゴン', 'のしかかり'],
  ];
  for (const [i, [species, move]] of mine.entries()) {
    const head = page.locator('.member-head').nth(i);
    await head.tap();
    await page.locator('.member-body .species-btn').tap();
    await pick(species);
    await button('技1').tap();
    await pick(move);
    await head.tap();
  }
  await shot('1-構築');
  await button('完了').tap();
  await page.locator('.card').filter({ hasText: '確認用の構築' }).waitFor();

  // 試合前の入力
  await tab('記録');
  for (const [i, species] of ['ギャラドス', 'ゲンガー', 'ルカリオ'].entries()) {
    await page.locator('.opp6 .species-btn').nth(i).tap();
    await pick(species);
  }
  await section('想定：相手の初手').getByRole('button', { name: 'ギャラドス' }).tap();
  for (const [species] of mine) await section('自分の選出').getByRole('button', { name: species }).tap();
  await shot('2-試合前');
  await button('試合開始').tap();

  // 1ターン記録
  await page.locator('.side.opp').getByRole('button', { name: 'ギャラドス' }).tap();
  await button('じしん').tap();
  await button('＋ 技').tap();
  await pick('たきのぼり');
  await button('自分が先').tap();
  await shot('3-試合中');
  await button('次のターン →').tap();
  await page.getByText('ターン 2', { exact: true }).waitFor();

  // 試合の途中で開き直しても続きから始まる
  await page.reload();
  await page.getByText('ターン 2', { exact: true }).waitFor();

  // 試合終了
  await button('試合終了').tap();
  await button('勝ち').tap();
  await shot('4-試合終了');
  await button('保存して終了').tap();
  await button('試合開始').waitFor();

  // 履歴と分析に反映される
  await tab('履歴');
  await page.locator('.card.match.win').tap();
  await page.locator('.turn').filter({ hasText: 'じしん' }).filter({ hasText: 'たきのぼり' }).waitFor();
  await shot('5-履歴');
  await tab('分析');
  await page.getByText('100%').first().waitFor();
  await shot('6-分析');
});
