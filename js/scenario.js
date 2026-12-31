/* デッドエア 第1章「デッドエア」冒頭（最小版）
   窓の定義とシナリオステップ。画像は assets/img/ に置いて
   photo-slot の img に差し替える想定（今はプレースホルダ表示）。 */
"use strict";

/* ---------- 窓の定義 ---------- */
const WINDOWS = {
  radio: {
    title: "防災無線 受信ログ — KŌNAN CITY",
    pos: { left: "4%", top: "5%" },
    body: `
      <canvas class="wave-canvas" data-mode="radio" width="560" height="96"></canvas>
      <table>
        <tr><th>02:30:00</th><td>定時試験放送（音声あり）</td></tr>
        <tr><th>02:46:52</th><td>搬送波 検出</td></tr>
        <tr class="blank-row"><th>02:47:00</th><td>無音 — 音声信号なし</td></tr>
        <tr><th>02:47:47</th><td>搬送波 終了</td></tr>
      </table>
      <p class="dim mono">carrier: present / audio: none / duration: 47.0s</p>`
  },
  incident: {
    title: "事案概要 — 埋立地 転落死",
    pos: { left: "56%", top: "4%" },
    body: `
      <table>
        <tr><th>発生</th><td>本日 02:47 前後（推定）</td></tr>
        <tr><th>場所</th><td>港南市 埋立地 再開発ビル建設現場 北側足場</td></tr>
        <tr><th>死者</th><td>真壁 孝（54）警備員</td></tr>
        <tr><th>状況</th><td>巡回中、足場から転落。事故として処理中</td></tr>
        <tr><th>備考</th><td>携帯ボイスレコーダーに直前の音声が残存</td></tr>
      </table>`
  },
  photo: {
    title: "人物照会 — 真壁 孝（54）",
    pos: { left: "62%", top: "34%" },
    body: `
      <div class="photo-slot" data-image-slot="makabe-takashi">
        <img src="assets/img/makabe-takashi.png" alt="真壁 孝の証明写真">
      </div>
      <table>
        <tr><th>職業</th><td>警備員（元・港湾労働者）</td></tr>
        <tr><th>家族</th><td>娘 真壁 葵（24）</td></tr>
        <tr><th>前科</th><td>なし</td></tr>
      </table>`
  },
  camera: {
    title: "防犯カメラ網 ログ — CAM-04 北ゲート",
    pos: { left: "3%", top: "30%" },
    body: `
      <img class="cam-still" src="assets/img/cam-north-gate.png" alt="CAM-04 北ゲートの監視映像">
      <table>
        <tr><th>02:46:58</th><td>フレーム正常。巡回中の真壁が通過</td></tr>
        <tr><th>02:46:59</th><td>フレーム正常</td></tr>
        <tr class="blank-row"><th>02:47:00</th><td>記録なし</td></tr>
        <tr class="blank-row"><th>　　〜</th><td>（この間のフレームが存在しない）</td></tr>
        <tr><th>02:47:47</th><td>記録再開。画面内に人影なし</td></tr>
        <tr><th>02:52:10</th><td>同僚が倒れている真壁を発見</td></tr>
      </table>
      <p class="dim mono">timestamp jump: +47s / frames lost: 1410</p>`
  },
  call: {
    title: "通報・無線記録 — 警備会社",
    pos: { left: "34%", top: "8%" },
    body: `
      <table>
        <tr><th>02:41:03</th><td>真壁「北側、巡回開始します」</td></tr>
        <tr><th>02:44:12</th><td>真壁のボイスレコーダー 録音開始</td></tr>
        <tr class="blank-row"><th>02:47:00</th><td>記録なし</td></tr>
        <tr class="blank-row"><th>　　〜</th><td>（通話記録に空白）</td></tr>
        <tr><th>02:47:47</th><td>記録再開</td></tr>
        <tr><th>02:52:31</th><td>同僚から119番通報</td></tr>
      </table>
      <p class="dim mono">log gap: 02:47:00 – 02:47:47</p>`
  },
  voice: {
    title: "ボイスレコーダー — 真壁 孝 所持品",
    pos: { left: "30%", top: "42%" },
    body: `
      <canvas class="wave-canvas" data-mode="voice" width="560" height="96"></canvas>
      <table>
        <tr><th>02:44:12</th><td>真壁「……はい」</td></tr>
        <tr><th>02:44:19</th><td>真壁「もうすぐ終わります」</td></tr>
        <tr><th>02:45:03</th><td>真壁「あと少しで、全部終わります」</td></tr>
        <tr class="blank-row"><th>相手</th><td>音声なし。ノイズ除去後も検出されず</td></tr>
      </table>
      <p class="dim mono">speakers detected: 1 / reply channel: silent</p>`
  },
  result: {
    title: "照合結果 — 時刻の突き合わせ",
    pos: { left: "26%", top: "22%" },
    body: `
      <table>
        <tr><th>防災無線</th><td>02:47:00 – 02:47:47 無音</td></tr>
        <tr><th>カメラ網</th><td>02:47:00 – 02:47:47 記録なし</td></tr>
        <tr><th>通話記録</th><td>02:47:00 – 02:47:47 空白</td></tr>
        <tr class="blank-row"><th>差分</th><td>すべて 47.0 秒。誤差なし</td></tr>
      </table>
      <p class="dim">三つの記録が、同じ47秒だけ欠けている。</p>`
  },
  memo: {
    title: "相沢のメモ — 紙の手帳より",
    pos: { left: "58%", top: "46%" },
    body: `
      <p class="mono">
        空白　47.0秒（無線／カメラ／通話、一致）<br>
        会話の相手　不明（声なし）<br>
        「もうすぐ終わります」— 誰に？<br>
        <span class="gap">47秒、という数字に覚えがある。</span>
      </p>`
  }
};

/* ---------- シナリオ ----------
   step: { who, text, open:[窓id], close:[窓id], effect, gate } */
const SCENARIO = [
  { who: "", text: "午前2時46分。港南市、埋立地。\n防災無線の受信ログが、静かに流れ続けている。", open: ["radio"] },
  { who: "相沢 透", text: "（記録係の夜は、だいたい他人の声を聞いて終わる）" },
  { who: "", text: "県警捜査一課、記録係。相沢透、32歳。\n取り調べの録音、証拠映像の整理、通報記録の照合。\n現場で犯人を追う仕事ではない。" },
  { who: "", text: "2時47分。\n防災無線に、放送が始まった。", effect: "silence" },
  { who: "", text: "……音がない。\n搬送波だけが立って、声が、ない。" },
  { who: "", text: "音が戻ったとき、時計は47秒進んでいた。\nその47秒の間に、警備員が一人、死んでいた。", open: ["incident", "photo"] },
  { who: "桐生 凛", text: "相沢さん、照合をお願いできますか。\n事故で処理されそうなんですけど、レコーダーが変で" },
  { who: "相沢 透", text: "変、というのは" },
  { who: "桐生 凛", text: "誰かと話してるんです。\n相手の声だけ、入ってないんですよ" },
  { who: "", text: "記録は三つ。防犯カメラ網のログ、警備会社の通話記録、\nそして真壁のボイスレコーダー。\n開いて、並べて、突き合わせる。それが俺の仕事だ。", gate: "records" },
  { who: "桐生 凛", text: "……全部、同じ時刻に欠けてますね" },
  { who: "相沢 透", text: "欠け方まで同じかどうかだ。\n二つの記録を選んで、時刻を突き合わせてみよう", gate: "compare" },
  { who: "桐生 凛", text: "47秒……ぴったり、ですか" },
  { who: "相沢 透", text: "ぴったりだ。\n機械の故障は、こんなに几帳面じゃない" },
  { who: "", text: "真壁の声を、もう一度聞く。\n「もうすぐ終わります」\n「あと少しで、全部終わります」" },
  { who: "相沢 透", text: "（終わる時刻を、誰かに約束している言い方だ）\n（その相手は、記録のどこにもいない）", open: ["memo"] },
  { who: "", text: "空白は、ちょうど47秒。\n5年前、俺の取り調べの録音が切れたときも——\nいや。今は、記録だけを見よう。", effect: "end" }
];

/* 記録ゲート：開く順番は自由。全部開いたら次へ */
const RECORD_GATE = [
  {
    id: "camera", label: "防犯カメラ網のログ",
    lines: [
      { who: "", text: "CAM-04、北ゲート。2時46分59秒まで正常。\n次のフレームは2時47分47秒。\n間のフレームが、丸ごと存在しない。" },
      { who: "相沢 透", text: "（消えたんじゃない。最初から、なかったことになっている）" }
    ]
  },
  {
    id: "call", label: "警備会社の通話記録",
    lines: [
      { who: "", text: "通話記録にも空白がある。\n2時47分00秒から、47秒。\nカメラ網と、同じ時刻だ。" },
      { who: "桐生 凛", text: "無線の無音放送も、同じ47秒ですよね" }
    ]
  },
  {
    id: "voice", label: "ボイスレコーダー",
    lines: [
      { who: "", text: "真壁の声だけが残っている。\n「はい」「もうすぐ終わります」\n「あと少しで、全部終わります」" },
      { who: "相沢 透", text: "（返事の間がある。相手が何か言って、答えている間だ）\n（なのに相手の声だけ、どこにもない）" }
    ]
  }
];

/* 照合ゲート：正しい組み合わせはカメラ×通話記録 */
const COMPARE_GATE = {
  options: [
    { id: "camera", label: "カメラ網ログ" },
    { id: "call", label: "通話記録" },
    { id: "voice", label: "ボイスレコーダー" }
  ],
  correct: ["camera", "call"],
  wrongLines: {
    "camera+voice": "カメラの空白と、真壁の声。\n声の録音は2時44分。空白より前だ。時刻が合わない。",
    "call+voice": "通話記録の空白と、真壁の声。\n声は空白の前に録れている。突き合わせる相手が違う。"
  },
  correctLines: [
    { who: "", text: "カメラ網の空白、2時47分00秒から47秒。\n通話記録の空白も、2時47分00秒から47秒。\n防災無線の無音も、同じ47秒。", open: ["result"] }
  ]
};
