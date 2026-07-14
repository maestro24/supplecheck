/*
 * 영양제궁합 — 쿠팡 파트너스 상품 CTA 설정
 * ------------------------------------------------------------------
 * 지금은 모든 항목이 기본 딥링크(_generic)로 연결됩니다.
 * 항목별 전용 딥링크를 만들려면:
 *   1) 쿠팡 파트너스(partners.coupang.com)에서 해당 상품 검색/상품의 "딥링크" 생성
 *   2) 발급된 https://link.coupang.com/a/XXXXXX 주소를 아래 값에 붙여넣기 (null → 링크)
 * ※ 존재하지 않는 /a/XXXX 코드를 임의로 지어내지 말 것. 반드시 파트너스에서 발급받은 실제 링크만 사용.
 *
 * "이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다." (고지문 필수)
 */
(function () {
  var GENERIC = 'https://link.coupang.com/a/fnEalKhYVU'; // 발급받은 기본 딥링크(전 항목 공용, 추적됨)

  // 항목키 → 전용 딥링크 (미설정 시 null → 기본값 사용). TODO: 파트너스 딥링크로 교체.
  var LINKS = {
    _generic:    GENERIC,
    multivitamin: null, // TODO: 종합비타민
    calmagd:      null, // TODO: 칼슘+마그네슘+비타민D
    vitaminD:     null, // TODO: 비타민D
    vitaminC:     null, // TODO: 비타민C
    vitaminB:     null, // TODO: 비타민B군
    vitaminA:     null, // TODO: 비타민A
    vitaminE:     null, // TODO: 비타민E
    calcium:      null, // TODO: 칼슘
    magnesium:    null, // TODO: 마그네슘
    iron:         null, // TODO: 철분
    zinc:         null, // TODO: 아연
    omega3:       null, // TODO: 오메가3
    probiotics:   null, // TODO: 유산균
    milkthistle:  null, // TODO: 밀크씨슬
    lutein:       null, // TODO: 루테인
    coq10:        null  // TODO: 코엔자임Q10
  };

  function linkFor(key) {
    return (key && LINKS[key]) ? LINKS[key] : LINKS._generic;
  }

  // 전역 노출 (모듈/인라인 양쪽에서 사용)
  window.coupangLinkFor = linkFor;

  // data-coupang-key 를 가진 정적 CTA 링크의 href 를 설정값으로 덮어씀
  function applyStaticLinks() {
    document.querySelectorAll('a[data-coupang-key]').forEach(function (a) {
      a.href = linkFor(a.getAttribute('data-coupang-key'));
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', applyStaticLinks);
  } else {
    applyStaticLinks();
  }
})();
