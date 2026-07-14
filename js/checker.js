/*
 * 영양제궁합 — 궁합/중복 분석 (순수 함수)
 * 선택한 영양제 목록을 받아 중복 성분·궁합·복용 시간표·추천을 계산한다.
 * DOM/네트워크 의존 없음 → 단위 테스트 가능.
 */

/** data.supplements/nutrients/interactions 를 받아 빠른 조회용 인덱스를 만든다. */
export function buildIndex(data) {
  var suppById = {};
  (data.supplements || []).forEach(function (s) { suppById[s.id] = s; });
  var nutrientById = {};
  (data.nutrients || []).forEach(function (n) { nutrientById[n.id] = n; });
  var timingByKey = {};
  (data.timings || []).forEach(function (t) { timingByKey[t.key] = t; });
  return { suppById: suppById, nutrientById: nutrientById, timingByKey: timingByKey };
}

/**
 * 선택 분석.
 * @param {object} data supplements.json 파싱 결과
 * @param {string[]} selectedIds 선택된 영양제 id 배열
 * @returns {{
 *   supplements: object[],
 *   duplicates: {nutrient:string, sources:string[]}[],
 *   good: object[], avoid: object[],
 *   timeline: {timing:object, items:object[]}[],
 *   recommendations: {supp:object, reason:string}[]
 * }}
 */
export function analyzeSelection(data, selectedIds) {
  var idx = buildIndex(data);
  var supps = (selectedIds || [])
    .map(function (id) { return idx.suppById[id]; })
    .filter(Boolean);

  // 성분별 기여 영양제(이름) 목록
  var contributors = {}; // nutrientId -> [suppName]
  supps.forEach(function (s) {
    (s.nutrients || []).forEach(function (nid) {
      if (!contributors[nid]) contributors[nid] = [];
      contributors[nid].push(s.name);
    });
  });
  var present = contributors; // 존재 여부 = 키 존재

  // 1) 중복 성분 (2개 이상 제품에서 겹치는 성분)
  var duplicates = Object.keys(contributors)
    .filter(function (nid) { return contributors[nid].length >= 2; })
    .map(function (nid) {
      var n = idx.nutrientById[nid];
      return {
        nutrient: nid,
        name: n ? n.name : nid,
        icon: n ? n.icon : '•',
        upper: n ? n.upper : '',
        sources: contributors[nid].slice()
      };
    });

  // 2) 궁합 (선택된 성분 집합에서 상호작용 쌍 매칭)
  var good = [], avoid = [];
  (data.interactions || []).forEach(function (it) {
    if (present[it.a] && present[it.b]) {
      var aSrc = contributors[it.a], bSrc = contributors[it.b];
      // 두 성분이 '한 제품에만' 함께 들어있는지 (제조사가 배합비를 조정한 경우)
      var sameProduct = aSrc.length === 1 && bSrc.length === 1 && aSrc[0] === bSrc[0];
      var entry = {
        type: it.type, title: it.title, advice: it.advice,
        sourceLabel: it.sourceLabel, sourceUrl: it.sourceUrl,
        aSources: aSrc.slice(), bSources: bSrc.slice(),
        sameProduct: sameProduct
      };
      (it.type === 'good' ? good : avoid).push(entry);
    }
  });

  // 3) 복용 시간표 (timings 순서대로 그룹핑)
  var timeline = (data.timings || []).map(function (t) {
    var items = supps.filter(function (s) { return s.timing === t.key; });
    return { timing: t, items: items };
  }).filter(function (g) { return g.items.length > 0; });

  // 4) 추천 (선택 성분에 없는 기본 영양소 제안)
  var recommendations = [];
  var recSeen = {};
  (data.recommendations || []).forEach(function (rec) {
    if (present[rec.ifMissing]) return;          // 이미 챙기고 있음
    var supp = idx.suppById[rec.suppId];
    if (!supp || recSeen[rec.suppId]) return;
    recSeen[rec.suppId] = true;
    recommendations.push({ supp: supp, reason: rec.reason });
  });

  return {
    supplements: supps,
    duplicates: duplicates,
    good: good,
    avoid: avoid,
    timeline: timeline,
    recommendations: recommendations
  };
}
