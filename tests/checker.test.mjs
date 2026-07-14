/*
 * 영양제궁합 — checker.js 단위 테스트 (node --test)
 * 실행: node --test  (또는 node tests/checker.test.mjs)
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { analyzeSelection } from '../js/checker.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const data = JSON.parse(readFileSync(join(__dirname, '../data/supplements.json'), 'utf8'));

test('빈 선택은 모든 결과가 비어 있다', () => {
  const r = analyzeSelection(data, []);
  assert.equal(r.supplements.length, 0);
  assert.equal(r.duplicates.length, 0);
  assert.equal(r.good.length, 0);
  assert.equal(r.avoid.length, 0);
  assert.equal(r.timeline.length, 0);
});

test('종합비타민 + 비타민D → 비타민D 중복 감지', () => {
  const r = analyzeSelection(data, ['multivitamin', 'vitaminD_supp']);
  const vd = r.duplicates.find((d) => d.nutrient === 'vitaminD');
  assert.ok(vd, '비타민D 중복이 잡혀야 함');
  assert.equal(vd.sources.length, 2);
});

test('칼슘 + 철분 → 시간 분리(avoid) 궁합', () => {
  const r = analyzeSelection(data, ['calcium_supp', 'iron_supp']);
  const pair = r.avoid.find((x) => x.title.includes('칼슘') && x.title.includes('철분'));
  assert.ok(pair, '칼슘↔철분 avoid가 있어야 함');
  assert.equal(pair.sameProduct, false);
  assert.ok(pair.sourceUrl.startsWith('https://'));
});

test('철분 + 비타민C → 좋은 궁합(good)', () => {
  const r = analyzeSelection(data, ['iron_supp', 'vitaminC_supp']);
  assert.ok(r.good.some((x) => x.title.includes('철분') && x.title.includes('비타민C')));
});

test('칼마디(칼슘+마그네슘+D) 단독 → 비타민D+칼슘 good은 한 제품 내 배합으로 표시', () => {
  const r = analyzeSelection(data, ['calmagd']);
  const good = r.good.find((x) => x.title.includes('비타민D') && x.title.includes('칼슘'));
  assert.ok(good, '칼마디는 D+칼슘 궁합을 포함');
  assert.equal(good.sameProduct, true);
});

test('선택 성분에 없는 기본 영양소는 추천에 등장', () => {
  const r = analyzeSelection(data, ['vitaminC_supp']);
  assert.ok(r.recommendations.some((rec) => rec.supp.id === 'vitaminD_supp'));
  assert.ok(r.recommendations.every((rec) => rec.supp && rec.supp.coupangKey));
});

test('복용 시간표는 timings 순서를 따르고 선택 항목만 포함', () => {
  const r = analyzeSelection(data, ['multivitamin', 'magnesium_supp', 'iron_supp']);
  const total = r.timeline.reduce((n, g) => n + g.items.length, 0);
  assert.equal(total, 3);
  // 각 그룹은 timings 정의에 있는 key
  const keys = data.timings.map((t) => t.key);
  r.timeline.forEach((g) => assert.ok(keys.includes(g.timing.key)));
});
