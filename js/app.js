/*
 * 영양제궁합 — 메인 앱 (궁합/중복 체커)
 * 순수 정적 · Vanilla ES module. 서버 전송 없음.
 */
import { analyzeSelection } from './checker.js';

var state = { data: null, selected: {} };

/* ---------- 데이터 로드 ---------- */
async function loadData() {
  var res = await fetch('./data/supplements.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error('supplements.json load failed: ' + res.status);
  return res.json();
}

/* ---------- 유틸 ---------- */
function el(tag, attrs, children) {
  var e = document.createElement(tag);
  if (attrs) Object.keys(attrs).forEach(function (k) {
    if (k === 'class') e.className = attrs[k];
    else if (k === 'text') e.textContent = attrs[k];
    else if (k === 'html') e.innerHTML = attrs[k];
    else e.setAttribute(k, attrs[k]);
  });
  (children || []).forEach(function (c) { if (c) e.appendChild(c); });
  return e;
}
function buyLinkFor(key) {
  return window.coupangLinkFor ? window.coupangLinkFor(key) : '#';
}
function selectedIds() {
  return Object.keys(state.selected).filter(function (id) { return state.selected[id]; });
}

/* ---------- 영양제 선택 칩 ---------- */
function renderChips() {
  var wrap = document.getElementById('supp-picker');
  if (!wrap) return;
  wrap.innerHTML = '';
  var cats = state.data.categories.length ? state.data.categories : [{ key: null, name: '영양제' }];
  cats.forEach(function (cat) {
    var group = state.data.supplements.filter(function (s) { return s.category === cat.key; });
    if (!group.length) return;
    wrap.appendChild(el('div', { class: 'picker-cat', text: cat.icon + ' ' + cat.name }));
    var grid = el('div', { class: 'chip-grid' });
    group.forEach(function (s) {
      var chip = el('button', {
        type: 'button',
        class: 'chip' + (state.selected[s.id] ? ' on' : ''),
        'data-id': s.id,
        'aria-pressed': state.selected[s.id] ? 'true' : 'false'
      }, [
        el('span', { class: 'chip-ic', text: s.icon }),
        el('span', { text: s.name })
      ]);
      chip.addEventListener('click', function () {
        state.selected[s.id] = !state.selected[s.id];
        chip.classList.toggle('on', state.selected[s.id]);
        chip.setAttribute('aria-pressed', state.selected[s.id] ? 'true' : 'false');
        render();
      });
      grid.appendChild(chip);
    });
    wrap.appendChild(grid);
  });
}

/* ---------- 결과 렌더 ---------- */
function sectionTitle(icon, text) {
  return el('h3', { class: 'res-h', text: icon + ' ' + text });
}

function renderResult() {
  var box = document.getElementById('checker-result');
  if (!box) return;
  var ids = selectedIds();
  box.innerHTML = '';

  // 선택 요약
  var countEl = document.getElementById('sel-count');
  if (countEl) countEl.textContent = ids.length ? ('선택 ' + ids.length + '개') : '';

  if (!ids.length) {
    box.appendChild(el('p', { class: 'res-empty', text: '복용 중인(또는 고려 중인) 영양제를 위에서 선택하면 중복 성분·궁합·복용 시간표를 정리해 드립니다.' }));
    box.classList.add('show');
    return;
  }

  var r = analyzeSelection(state.data, ids);

  /* 1) 중복 성분 경고 */
  var dupCard = el('div', { class: 'res-block' });
  dupCard.appendChild(sectionTitle('⚠️', '중복 성분 경고'));
  if (!r.duplicates.length) {
    dupCard.appendChild(el('p', { class: 'res-ok', text: '선택한 영양제 사이에 겹치는 대표 성분은 없습니다. (제품 라벨의 실제 함량은 직접 확인하세요.)' }));
  } else {
    dupCard.appendChild(el('p', { class: 'res-lead', text: '아래 성분이 여러 제품에 겹칩니다. 합산 섭취량이 상한을 넘지 않도록 라벨의 함량을 확인하세요.' }));
    var dl = el('ul', { class: 'res-list' });
    r.duplicates.forEach(function (d) {
      dl.appendChild(el('li', { class: 'dup-item' }, [
        el('div', { class: 'dup-head' }, [
          el('span', { class: 'dup-ic', text: d.icon }),
          el('span', { class: 'dup-name', text: d.name }),
          el('span', { class: 'tag tag-warn', text: d.sources.length + '개 제품 중복' })
        ]),
        el('div', { class: 'dup-src', text: '겹치는 제품: ' + d.sources.join(', ') }),
        d.upper ? el('div', { class: 'dup-note', text: '⚠ ' + d.upper }) : null
      ]));
    });
    dupCard.appendChild(dl);
  }
  box.appendChild(dupCard);

  /* 2) 궁합 (좋은 조합 / 피할·시간 분리) */
  var comboCard = el('div', { class: 'res-block' });
  comboCard.appendChild(sectionTitle('🤝', '영양제 궁합'));
  if (!r.good.length && !r.avoid.length) {
    comboCard.appendChild(el('p', { class: 'res-ok', text: '선택한 조합에서 특별히 알려진 궁합(좋은/피할)은 확인되지 않았습니다.' }));
  } else {
    r.good.forEach(function (g) {
      comboCard.appendChild(el('div', { class: 'combo good' }, [
        el('div', { class: 'combo-head' }, [
          el('span', { class: 'tag tag-good', text: '같이 먹으면 좋아요' }),
          el('span', { class: 'combo-title', text: g.title })
        ]),
        el('p', { class: 'combo-advice', text: g.advice }),
        srcLine(g)
      ]));
    });
    r.avoid.forEach(function (a) {
      var advice = a.advice + (a.sameProduct ? ' (선택하신 한 제품에 함께 배합된 경우라면, 제조사가 배합비를 조정한 것이니 라벨 지침을 따르세요.)' : '');
      comboCard.appendChild(el('div', { class: 'combo avoid' }, [
        el('div', { class: 'combo-head' }, [
          el('span', { class: 'tag tag-bad', text: '시간을 나누세요' }),
          el('span', { class: 'combo-title', text: a.title })
        ]),
        el('p', { class: 'combo-advice', text: advice }),
        srcLine(a)
      ]));
    });
  }
  box.appendChild(comboCard);

  /* 3) 복용 시간표 */
  var timeCard = el('div', { class: 'res-block' });
  timeCard.appendChild(sectionTitle('⏰', '추천 복용 시간표'));
  timeCard.appendChild(el('p', { class: 'res-lead', text: '아래는 일반적인 흡수·편의 기준의 예시입니다. 제품 라벨의 복용법과 다르면 라벨을 우선하세요.' }));
  var tl = el('div', { class: 'timeline' });
  r.timeline.forEach(function (g) {
    tl.appendChild(el('div', { class: 'tl-row' }, [
      el('div', { class: 'tl-when', text: g.timing.label }),
      el('div', { class: 'tl-body' }, [
        el('div', { class: 'tl-items', text: g.items.map(function (s) { return s.icon + ' ' + s.name; }).join('  ·  ') }),
        el('div', { class: 'tl-desc', text: g.timing.desc })
      ])
    ]));
  });
  timeCard.appendChild(tl);
  box.appendChild(timeCard);

  /* 4) 추천 / 부족 성분 CTA */
  if (r.recommendations.length) {
    var recCard = el('div', { class: 'res-block' });
    recCard.appendChild(sectionTitle('🧩', '많이 찾는 기본 영양제'));
    recCard.appendChild(el('p', { class: 'ad-notice', html: '📢 아래 <strong>‘구매하기’</strong> 링크는 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.' }));
    recCard.appendChild(el('p', { class: 'res-lead', text: '선택 목록에 없는, 일반적으로 많이 찾는 영양소입니다. 필요 여부는 식단·건강 상태에 따라 다르니 참고용으로만 보세요.' }));
    var rg = el('div', { class: 'rec-grid' });
    r.recommendations.forEach(function (rec) {
      rg.appendChild(el('div', { class: 'rec-card' }, [
        el('div', { class: 'rec-head', text: rec.supp.icon + ' ' + rec.supp.name }),
        el('p', { class: 'rec-reason', text: rec.reason }),
        el('a', { class: 'btn-buy', href: buyLinkFor(rec.supp.coupangKey), target: '_blank', rel: 'sponsored noopener', text: '구매하기' })
      ]));
    });
    recCard.appendChild(rg);
    box.appendChild(recCard);
  }

  box.classList.add('show');
}

function srcLine(x) {
  if (!x.sourceLabel) return null;
  if (x.sourceUrl) {
    var a = el('a', { class: 'combo-src', href: x.sourceUrl, target: '_blank', rel: 'noopener', text: '근거: ' + x.sourceLabel });
    return a;
  }
  return el('span', { class: 'combo-src', text: '근거: ' + x.sourceLabel });
}

function resetSelection() {
  state.selected = {};
  renderChips();
  render();
}

/* ---------- 렌더 ---------- */
function render() {
  renderResult();
}

/* ---------- 부트 ---------- */
(async function boot() {
  try {
    state.data = await loadData();
    renderChips();
    var resetBtn = document.getElementById('reset-btn');
    if (resetBtn) resetBtn.addEventListener('click', resetSelection);
    render();
  } catch (err) {
    console.error(err);
    var box = document.getElementById('checker-result');
    if (box) {
      box.classList.add('show');
      box.innerHTML = '<p style="color:var(--bad)">영양제 데이터를 불러오지 못했습니다. 새로고침 해주세요.</p>';
    }
  }
})();
