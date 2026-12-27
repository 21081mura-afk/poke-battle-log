// アプリを起動して、スマホサイズのブラウザで開く共通部品。
// 毎回まっさらなブラウザを使うので、普段使っているブラウザの記録には触れない。
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium, devices } from 'playwright-core';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const shotsDir = fileURLToPath(new URL('../../../.verify/', import.meta.url));
// ドット絵は外部サイトから読む。つながらない環境では画像が欠けるが、アプリの不具合ではない
const SPRITE_HOST = 'play.pokemonshowdown.com';

async function launchBrowser() {
  const cloud = '/opt/pw-browsers/chromium'; // Claude Code のクラウド環境に入っているもの
  if (existsSync(cloud)) return chromium.launch({ executablePath: cloud });
  const errors = [];
  for (const channel of ['chrome', 'msedge']) {
    try {
      return await chromium.launch({ channel });
    } catch (e) {
      errors.push(`${channel}: ${e.message.split('\n')[0]}`);
    }
  }
  throw new Error(`Chrome か Edge が必要です。\n${errors.join('\n')}`);
}

/**
 * アプリを開いて run(page, tools) を実行する。
 * 操作の失敗・画面のエラー・想定外のダイアログがあれば、終了コード 1 で終わる。
 */
export async function withApp(run) {
  rmSync(shotsDir, { recursive: true, force: true });
  mkdirSync(shotsDir, { recursive: true });
  const problems = [];
  let server, browser, page;
  try {
    server = await createServer({ root, logLevel: 'error', server: { port: 5199 } });
    await server.listen();
    browser = await launchBrowser();
    const context = await browser.newContext({ ...devices['iPhone 13'], locale: 'ja-JP' });
    page = await context.newPage();
    page.setDefaultTimeout(10_000);
    page.on('pageerror', (e) => problems.push(`画面のエラー: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error' && !m.location().url.includes(SPRITE_HOST)) problems.push(`コンソールのエラー: ${m.text()}`);
    });
    // 確認ダイアログを出す操作を試すときは、直前に tools.acceptNextDialog() を呼ぶ
    let accept = null;
    page.on('dialog', async (d) => {
      if (accept) {
        const { text } = accept;
        accept = null;
        await d.accept(text);
      } else {
        problems.push(`想定外のダイアログ: ${d.message()}`);
        await d.dismiss();
      }
    });
    await page.goto(server.resolvedUrls.local[0]);
    await run(page, {
      shot: async (name) => {
        await page.screenshot({ path: `${shotsDir}${name}.png` });
        console.log(`撮影: .verify/${name}.png`);
      },
      acceptNextDialog: (text) => {
        accept = { text };
      },
    });
  } catch (e) {
    problems.push(`操作の失敗: ${e.message}`);
    await page?.screenshot({ path: `${shotsDir}failed.png` }).catch(() => {});
  } finally {
    await browser?.close();
    await server?.close();
  }
  if (problems.length) {
    console.error(`\nNG\n${problems.join('\n')}`);
    process.exitCode = 1;
  } else console.log('\nOK: 操作は最後まで通り、エラーは出ていません');
}
