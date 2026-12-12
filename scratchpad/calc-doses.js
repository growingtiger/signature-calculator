/* 수의 임상 계산기 — 원내 기본 용량값 복원 확인
   cd /home/user/signature-calculator && python3 -m http.server 8215  →  node 이 파일 */
const { chromium } = require("playwright");

const BASE = "http://127.0.0.1:8215/index.html";
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; } else { fail++; console.log("  실패: " + m); } };

(async () => {
  const b = await chromium.launch({ args: ["--no-sandbox"] });
  const p = await b.newPage();
  const errs = [];
  p.on("console", m => { if (m.type() === "error") errs.push(m.text()); });
  p.on("pageerror", e => errs.push("pageerror: " + e.message));
  await p.goto(BASE, { waitUntil: "networkidle" });
  await p.waitForSelector("#c-cri");

  // 1) 콘솔 오류 없음
  ok(errs.length === 0, "콘솔 오류: " + JSON.stringify(errs));

  // 2) 계산기 29종이 그대로 떠 있다
  const n = await p.locator("article.calc").count();
  ok(n === 29, "계산기 수가 29가 아니다: " + n);

  const val = (id) => p.locator("#" + id).inputValue();
  const cardText = (id) => p.locator("#c-" + id).innerText();

  // ---- CRI: 처음 열 때 니트로프루시드 ----
  ok(await val("cri-preset") === "nitro", "CRI 첫 약물이 니트로프루시드가 아니다");
  ok(await val("cri-dose") === "3", "니트로프루시드 기본 용량이 3이 아니다: " + await val("cri-dose"));
  ok(await val("cri-unit") === "mcgkgmin", "단위가 µg/kg/min 이 아니다");
  ok(await val("cri-conc") === "25", "니트로프루시드 농도가 25가 아니다");
  ok(await val("cri-bag") === "54", "기본 희석백이 54 mL 가 아니다");
  ok(await val("cri-rate") === "3", "기본 수액 속도가 3 mL/hr 가 아니다");

  let t = await cardText("cri");
  ok(/일반 범위/.test(t), "권장 범위 안내가 안 보인다");
  ok(/0\.5–10/.test(t), "니트로프루시드 범위 0.5–10 이 안 보인다");
  ok(/시안화물/.test(t), "니트로프루시드 시안화물 경고가 안 보인다");
  ok(/동맥압 지속 감시/.test(t), "혈압 감시 경고가 안 보인다");
  ok(/광분해/.test(t), "차광 안내가 안 보인다");
  ok(/중심정맥/.test(t), "승압제 중심정맥 안내가 안 보인다");
  ok(!/수의사 입력/.test(t), "옛 '수의사 입력' 안내가 남아 있다");

  // ---- 바소프레신: 고정용량 + 원내 규격 백·속도 ----
  await p.selectOption("#cri-preset", "vasofix");
  await p.waitForTimeout(120);
  ok(await val("cri-dose") === "0.04", "바소프레신 기본 용량이 0.04 가 아니다: " + await val("cri-dose"));
  ok(await val("cri-unit") === "uanmin", "바소프레신 단위가 U/마리/min 이 아니다");
  ok(await val("cri-conc") === "20", "바소프레신 농도가 20 이 아니다");
  ok(await val("cri-bag") === "54", "바소프레신 백이 54 mL 가 아니다");
  ok(await val("cri-rate") === "3", "바소프레신 속도가 3 mL/hr 가 아니다");
  t = await cardText("cri");
  ok(/고정 0\.04 U\/마리\/min/.test(t), "바소프레신 고정용량 표기가 안 보인다");
  ok(/말초·장간막 허혈/.test(t), "바소프레신 허혈 경고가 안 보인다");
  ok(/마리당 고정용량/.test(t), "마리당 고정용량 안내가 안 보인다");

  // ---- 시타라빈: 총량 방식 + 100 mL · 12 mL/hr ----
  await p.selectOption("#cri-preset", "cytarabine");
  await p.waitForTimeout(120);
  ok(await val("cri-dose") === "300", "시타라빈 기본 총량이 300 이 아니다: " + await val("cri-dose"));
  ok(await val("cri-unit") === "mgm2bag", "시타라빈 단위가 mg/m² 총량이 아니다");
  ok(await val("cri-bag") === "100", "시타라빈 백이 100 mL 가 아니다");
  ok(await val("cri-rate") === "12", "시타라빈 속도가 12 mL/hr 가 아니다");
  t = await cardText("cri");
  ok(/세포독성 항암제/.test(t), "시타라빈 세포독성 경고가 안 보인다");
  ok(/보호구/.test(t), "보호구 착용 안내가 안 보인다");
  ok(/골수억제/.test(t), "골수억제 경고가 안 보인다");
  ok(/8\.3시간|8\.3 시간/.test(t), "주입 시간 안내가 안 보인다");

  // ---- 도부타민: 개·고양이 범위 ----
  await p.selectOption("#cri-preset", "dobut");
  await p.waitForTimeout(120);
  ok(await val("cri-dose") === "5", "도부타민 기본 용량이 5 가 아니다");
  ok(await val("cri-conc") === "50", "도부타민 농도가 50 mg/mL 가 아니다");
  t = await cardText("cri");
  ok(/개 2–10, 고양이 1–5/.test(t), "도부타민 개·고양이 범위가 안 보인다");
  // 규격 백·속도가 없는 약물은 바소프레신 값을 끌고 오지 않아야 한다
  ok(await val("cri-bag") === "100" || await val("cri-bag") === "54",
     "백 값이 엉뚱하다: " + await val("cri-bag"));

  // ---- 리도카인: 고양이 주의 ----
  await p.selectOption("#cri-preset", "lido");
  await p.waitForTimeout(120);
  ok(await val("cri-dose") === "40", "리도카인 기본 용량이 40 이 아니다");
  t = await cardText("cri");
  ok(/고양이/.test(t), "리도카인 고양이 주의가 안 보인다");

  // ---- 직접 입력으로 돌아가도 계산이 된다 ----
  await p.selectOption("#cri-preset", "custom");
  await p.waitForTimeout(120);
  t = await cardText("cri");
  ok(!/일반 범위/.test(t), "직접 입력에 범위 안내가 뜬다");
  ok(/mL\/hr/.test(t), "직접 입력에서 계산 결과가 안 보인다");

  // ---- 약물 용량 계산: 2 mg/kg · 10 mg/mL ----
  ok(await val("dose-d") === "2", "약물 용량 기본값이 2 mg/kg 가 아니다: " + await val("dose-d"));
  ok(await val("dose-c") === "10", "제제 농도 기본값이 10 mg/mL 가 아니다: " + await val("dose-c"));
  t = await cardText("dose");
  ok(/2 mL/.test(t), "10 kg · 2 mg/kg · 10 mg/mL = 2 mL 결과가 안 보인다: " + t.slice(0, 300));
  ok(!/수의사 입력/.test(t), "약물 용량에 옛 '수의사 입력' 표기가 남아 있다");

  // ---- 바닥글 문구는 그대로 둔다 ----
  const foot = await p.locator("footer").innerText();
  ok(/행정 업무의 자동화/.test(foot), "바닥글 사용 목적 문구가 사라졌다");

  // ---- 체중을 바꾸면 결과가 따라온다 (기본값 회귀가 계산을 깨지 않았나) ----
  await p.fill("#bw", "20");
  await p.waitForTimeout(200);
  t = await cardText("dose");
  ok(/4 mL/.test(t), "체중 20 kg 에서 4 mL 가 안 나온다");

  ok(errs.length === 0, "끝까지 콘솔 오류 없음: " + JSON.stringify(errs));

  await b.close();
  console.log("\n통과 " + pass + " / 실패 " + fail);
  process.exit(fail ? 1 : 0);
})();
