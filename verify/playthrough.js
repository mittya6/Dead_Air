/* デッドエア 最小版の動作確認
   使い方: NODE_PATH=~/workspace/.setouchi-verify/node_modules node verify/playthrough.js
   タイトル→空白演出→記録3件→照合（誤答→正答）→終了画面まで自動で進め、
   スクリーンショットを verify/ に保存する。 */
"use strict";
const { chromium } = require("playwright-core");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const URL = "file://" + path.join(ROOT, "index.html");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function advance(page, times) {
  for (let i = 0; i < times; i++) {
    await page.click("#text-window");
    await sleep(120);
    await page.click("#text-window");
    await sleep(220);
  }
}
async function waitChoices(page) {
  await page.waitForSelector("#choices .choice-btn", { timeout: 15000 });
}
async function clickChoice(page, text) {
  await page.click(`#choices .choice-btn:has-text("${text}")`);
  await sleep(300);
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });

  await page.goto(URL);
  await sleep(900);
  /* タイトル画面をクリックするとBGMが鳴り始める（自動再生制限対策） */
  await page.click(".title-lead");
  await sleep(1600);
  const bgmTitle = await page.evaluate(() => window.__deadAirBgm());
  console.log("bgm title:", JSON.stringify(bgmTitle));
  await page.screenshot({ path: path.join(__dirname, "01-title.png") });
  console.log("title ok:", await page.textContent(".title-main"));

  await page.click("#start-button");
  await sleep(600);
  const bgmInv = await page.evaluate(() => window.__deadAirBgm());
  console.log("bgm investigation:", JSON.stringify(bgmInv));
  await advance(page, 3); /* 冒頭3ステップ → 空白演出の直前 */
  /* 4ステップ目「2時47分…」を送ると空白演出に入る */
  await page.click("#text-window"); await sleep(150);
  await page.click("#text-window");
  await page.waitForSelector("#silence-overlay:not([hidden])", { timeout: 8000 });
  await sleep(700);
  await page.screenshot({ path: path.join(__dirname, "02-silence.png") });
  const frozen = await page.evaluate(() => document.body.classList.contains("frozen"));
  console.log("silence frozen:", frozen);
  await sleep(600);
  const bgmSilence = await page.evaluate(() => window.__deadAirBgm());
  console.log("bgm silence:", JSON.stringify(bgmSilence));
  await page.waitForFunction(() => document.querySelector("#silence-overlay").hidden, null, { timeout: 12000 });
  await sleep(500);
  const tc = await page.textContent("#timecode");
  console.log("timecode after silence:", tc);
  await sleep(1200);
  const bgmResume = await page.evaluate(() => window.__deadAirBgm());
  console.log("bgm resume:", JSON.stringify(bgmResume));
  /* SOUNDボタンでオフ→オン */
  await page.click("#sound-toggle");
  await sleep(600);
  const bgmOff = await page.evaluate(() => window.__deadAirBgm());
  console.log("bgm off:", JSON.stringify(bgmOff));
  await page.click("#sound-toggle");
  await sleep(1000);
  const bgmOnAgain = await page.evaluate(() => window.__deadAirBgm());
  console.log("bgm on again:", JSON.stringify(bgmOnAgain));

  for (let i = 0; i < 12 && (await page.locator("#choices .choice-btn").count()) === 0; i++) {
    await advance(page, 1);
  }
  await waitChoices(page);
  await page.screenshot({ path: path.join(__dirname, "03-desk.png") });
  console.log("windows open:", await page.locator(".win").count());

  /* 記録を3件開く（順番は自由） */
  for (const label of ["ボイスレコーダー", "防犯カメラ網のログ", "警備会社の通話記録"]) {
    await clickChoice(page, label);
    await advance(page, 2);
    await waitChoices(page).catch(() => {});
  }
  await page.screenshot({ path: path.join(__dirname, "04-records.png") });
  console.log("windows after records:", await page.locator(".win").count());

  /* 照合ゲート：まず誤答（カメラ×ボイス） */
  for (let i = 0; i < 8 && (await page.locator("#choices .choice-btn").count()) === 0; i++) {
    await advance(page, 1);
  }
  await waitChoices(page);
  await clickChoice(page, "カメラ網ログ");
  await clickChoice(page, "ボイスレコーダー");
  await clickChoice(page, "照合する");
  await sleep(400);
  console.log("wrong compare text:", (await page.textContent("#text-body")).slice(0, 40));
  await advance(page, 1);
  /* 正答（カメラ×通話記録） */
  await waitChoices(page);
  await clickChoice(page, "カメラ網ログ");
  await clickChoice(page, "通話記録");
  await clickChoice(page, "照合する");
  await sleep(600);
  await page.screenshot({ path: path.join(__dirname, "05-compare.png") });
  const resultOpen = await page.locator('.win[data-win-id="result"]').count();
  console.log("result window:", resultOpen);

  for (let i = 0; i < 12; i++) {
    if (await page.evaluate(() => !document.querySelector("#end-screen").hidden)) break;
    await advance(page, 1);
  }
  await page.waitForFunction(() => !document.querySelector("#end-screen").hidden, null, { timeout: 10000 });
  await sleep(500);
  await page.screenshot({ path: path.join(__dirname, "06-end.png") });
  console.log("end screen ok");
  await sleep(1200);
  const bgmEnd = await page.evaluate(() => window.__deadAirBgm());
  console.log("bgm ending:", JSON.stringify(bgmEnd));

  /* スマホ幅でも崩れないか */
  const mobile = await browser.newPage({ viewport: { width: 390, height: 780 } });
  await mobile.goto(URL);
  await sleep(600);
  await mobile.click("#start-button");
  await sleep(800);
  await mobile.screenshot({ path: path.join(__dirname, "07-mobile.png") });
  console.log("mobile ok");

  console.log("errors:", errors.length ? errors : "none");
  await browser.close();
  const bgmOk =
    bgmTitle.track === "title" && !bgmTitle.paused && bgmTitle.volume > 0.3 &&
    bgmInv.track === "investigation" && !bgmInv.paused && bgmInv.volume > 0.1 &&
    bgmSilence.paused &&
    !bgmResume.paused && bgmResume.volume > 0.25 &&
    bgmOff.paused && !bgmOff.on &&
    !bgmOnAgain.paused && bgmOnAgain.on &&
    bgmEnd.track === "ending" && !bgmEnd.paused;
  console.log("bgm ok:", bgmOk);
  if (errors.length || !frozen || resultOpen !== 1 || !bgmOk) process.exit(1);
  console.log("PASS");
})().catch((e) => { console.error("FAIL", e); process.exit(1); });
