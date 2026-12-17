// Collects every Lotto 6/45 draw and every 연금복권720+ draw from the 동행복권 site into
// draws.json and pension.json. The site has no public API; this uses the JSON addresses its
// own result pages call. Run: node scripts/collect.mjs  (OUT_DIR sets the folder, default public/;
// adds only missing lotto draws; FULL=1 refetches everything)
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { validateDraws, validatePension } from './validate.mjs';

const DIR = process.env.OUT_DIR ? new URL(`file://${process.env.OUT_DIR.replace(/\/?$/, '/')}`) : new URL('../public/', import.meta.url);
const OUT = new URL('draws.json', DIR);
const PENSION_OUT = new URL('pension.json', DIR);
const PENSION = 'https://www.dhlottery.co.kr/pt720/selectPstPt720WnList.do';
const BASE = 'https://www.dhlottery.co.kr/lt645/selectPstLt645InfoNew.do';
const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36',
  Accept: 'application/json, text/javascript, */*; q=0.01',
  Referer: 'https://www.dhlottery.co.kr/lt645/result',
  'X-Requested-With': 'XMLHttpRequest',
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ymd = s => `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;

export function toDraw(row) {
  const w = [row.tm1WnNo, row.tm2WnNo, row.tm3WnNo, row.tm4WnNo, row.tm5WnNo, row.tm6WnNo].map(Number).sort((a, b) => a - b);
  const p = [1, 2, 3, 4, 5].map(r => [Number(row[`rnk${r}WnNope`]), Number(row[`rnk${r}WnAmt`])]);
  // winType1..3 are the first-prize tickets picked automatically, manually and half-automatically.
  return { n: Number(row.ltEpsd), d: ymd(String(row.ltRflYmd)), w, b: Number(row.bnsWnNo), p, f: [row.winType1, row.winType2, row.winType3].map(v => Number(v) || 0), s: Number(row.rlvtEpsdSumNtslAmt) || 0 };
}

async function around(n) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(`${BASE}?srchDir=center&srchLtEpsd=${n}`, { headers: HEADERS });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${n}`);
      const text = await res.text();
      let body;
      try { body = JSON.parse(text); } catch { throw new Error(`not JSON for ${n}: ${text.replace(/\s+/g, ' ').slice(0, 300)}`); }
      const list = body?.data?.list;
      if (!Array.isArray(list)) throw new Error(`unexpected body: ${JSON.stringify(body).slice(0, 200)}`);
      return list.map(toDraw);
    } catch (error) {
      if (attempt >= 4) throw error;
      await sleep(1500 * attempt);
    }
  }
}

// 연금복권720+: one request returns every draw. 조 1~5, 1등 6자리, 보너스 6자리.
export const toPension = row => ({ n: Number(row.psltEpsd), d: ymd(String(row.psltRflYmd)), group: Number(row.wnBndNo), num: String(row.wnRnkVl).padStart(6, '0'), bonus: String(row.bnsRnkVl).padStart(6, '0') });

async function pension() {
  const res = await fetch(PENSION, { headers: { ...HEADERS, Referer: 'https://www.dhlottery.co.kr/pt720/result' } });
  if (!res.ok) throw new Error(`pension HTTP ${res.status}`);
  const text = await res.text();
  let list;
  try { list = JSON.parse(text)?.data?.result; } catch { throw new Error(`pension not JSON: ${text.replace(/\s+/g, ' ').slice(0, 300)}`); }
  if (!Array.isArray(list)) throw new Error('pension: unexpected body');
  const draws = list.map(toPension).sort((a, b) => a.n - b.n);
  const problems = validatePension(draws);
  if (problems.length) throw new Error('연금복권 검사 실패:\n' + problems.slice(0, 20).join('\n'));
  let before = 0;
  try { before = JSON.parse(await readFile(PENSION_OUT, 'utf8')).draws.length; } catch { /* first run */ }
  if (draws.length === before && !process.env.FULL) { console.log(`연금복권 새 회차 없음 (최신 ${before}회)`); return; }
  await mkdir(DIR, { recursive: true });
  await writeFile(PENSION_OUT, JSON.stringify({ source: 'dhlottery.co.kr', updated: new Date().toISOString(), draws }) + '\n');
  console.log(`연금복권 저장: 1~${draws.at(-1).n}회`);
}

// Each game is collected on its own, so a failure in one still saves the other.
async function main() {
  const failed = [];
  for (const [name, job] of [['로또 6/45', lotto], ['연금복권720+', pension]]) {
    try { await job(); } catch (error) { failed.push(`${name}: ${error.message}${error.cause ? ` (${error.cause.code ?? error.cause.message})` : ''}`); }
  }
  if (failed.length) throw new Error(failed.join('\n'));
}

async function lotto() {
  let existing = [];
  if (!process.env.FULL) try { existing = JSON.parse(await readFile(OUT, 'utf8')).draws ?? []; } catch { /* first run */ }
  const byNo = new Map(existing.map(d => [d.n, d]));
  let n = existing.length ? existing.length + 1 : 5;
  for (;;) {
    const got = await around(n);
    let added = 0;
    for (const d of got) if (!byNo.has(d.n) || process.env.FULL) { byNo.set(d.n, d); added++; }
    const top = Math.max(0, ...got.map(d => d.n));
    console.log(`asked ${n}: got ${got.length}, top ${top}, new ${added}`);
    if (top < n) {
      // Asked past the latest draw. Ask once more right after the highest draw we have,
      // so the last few draws before it are not skipped.
      const have = Math.max(0, ...byNo.keys());
      if (n === have + 1) break;
      n = have + 1;
      continue;
    }
    n = top + 5;
    await sleep(400);
  }
  const draws = [...byNo.values()].sort((a, b) => a.n - b.n);
  const problems = validateDraws(draws);
  if (problems.length) throw new Error('검사 실패, 파일을 바꾸지 않아요:\n' + problems.slice(0, 20).join('\n'));
  const before = existing.at(-1)?.n ?? 0;
  if (draws.at(-1).n === before && !process.env.FULL) { console.log(`새 회차 없음 (최신 ${before}회)`); return; }
  await mkdir(DIR, { recursive: true });
  await writeFile(OUT, JSON.stringify({ source: 'dhlottery.co.kr', updated: new Date().toISOString(), draws }) + '\n');
  console.log(`저장: 1~${draws.at(-1).n}회 (${draws.length}개)`);
}

// In GitHub Actions, failures also become annotations so they show on the commit's check.
const report = message => { console.error(message); if (process.env.GITHUB_ACTIONS) console.log(`::error title=당첨 번호 수집 실패::${String(message).replace(/\r?\n/g, '%0A').slice(0, 900)}`); };
if (import.meta.url === `file://${process.argv[1]}`) main().catch(error => { report(error.message); process.exit(1); });
