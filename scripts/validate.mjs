// Checks for the draw data file. Shared by the collector and the tests, so a bad
// response from the lottery site never reaches the app.
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(`${s}T00:00:00Z`));

export function validateDraw(draw) {
  const problems = [];
  if (!Number.isInteger(draw?.n) || draw.n < 1) problems.push('회차 번호');
  if (!isDate(draw?.d)) problems.push('추첨일');
  const w = draw?.w;
  if (!Array.isArray(w) || w.length !== 6 || new Set(w).size !== 6 || !w.every(x => Number.isInteger(x) && x >= 1 && x <= 45)) problems.push('당첨 번호');
  else if (w.some((x, i) => i && w[i - 1] > x)) problems.push('번호 정렬');
  if (!Number.isInteger(draw?.b) || draw.b < 1 || draw.b > 45 || w?.includes?.(draw.b)) problems.push('보너스');
  const p = draw?.p;
  if (!Array.isArray(p) || p.length !== 5 || !p.every(r => Array.isArray(r) && r.length === 2 && r.every(v => Number.isInteger(v) && v >= 0))) problems.push('등수별 당첨금');
  return problems;
}

export function validateDraws(draws) {
  if (!Array.isArray(draws) || !draws.length) return ['회차가 비어 있음'];
  const problems = [];
  draws.forEach((draw, i) => {
    const bad = validateDraw(draw);
    if (bad.length) problems.push(`${draw?.n ?? i}회: ${bad.join(', ')}`);
    if (draw?.n !== i + 1) problems.push(`${i + 1}번째 항목이 ${draw?.n}회예요(빠진 회차)`);
    if (i && draw?.d <= draws[i - 1]?.d) problems.push(`${draw?.n}회 날짜가 앞 회차보다 빠름`);
  });
  return problems;
}

export function validatePension(draws) {
  if (!Array.isArray(draws) || !draws.length) return ['회차가 비어 있음'];
  const problems = [];
  draws.forEach((d, i) => {
    const bad = [];
    if (d?.n !== i + 1) bad.push('빠진 회차');
    if (!isDate(d?.d) || (i && d.d <= draws[i - 1].d)) bad.push('추첨일');
    if (!Number.isInteger(d?.group) || d.group < 1 || d.group > 5) bad.push('조');
    if (!/^\d{6}$/.test(d?.num ?? '')) bad.push('1등 번호');
    if (!/^\d{6}$/.test(d?.bonus ?? '')) bad.push('보너스 번호');
    if (bad.length) problems.push(`${d?.n ?? i + 1}회: ${bad.join(', ')}`);
  });
  return problems;
}
