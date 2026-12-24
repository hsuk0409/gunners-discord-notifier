/**
 * 아스날 관련 공신력 있는 기자 목록 (rss.ts, discord.ts 공용. Bluesky 계정은 scraper/bluesky.ts 에 있음).
 *
 * 매체 이름(The Athletic, BBC Sport 등)은 넣지 않습니다. 매체 단위로 통과시키면 같은 매체의
 * 일반 기사(평점, 라이브, 영상)까지 전부 나가므로, 기자 이름이 확인된 글만 보냅니다.
 *
 * 소문자 키워드 기준으로 매칭하며, 오탐(false positive)을 줄이기 위해
 * 일반 단어와 겹치는 성(姓)은 두 단어 이상의 구문으로 등록합니다 ('olley' ⊂ 'volley').
 */

// 1티어: 아스날/이적 시장을 전담하다시피 하는 최상위 신뢰 기자
export const TIER1_KEYWORDS = [
  'ornstein',
  'romano',
  'charles watts',
  'mcnicholas',
  'gunnerblog',
  'amy lawrence',
];

// 2티어: 신뢰도 높은 아스날 전담 기자
export const TIER2_KEYWORDS = [
  'mokbel',
  'di marzio',
  'wheatley',
  'collings',
  'kinsella',
  'james olley',
  'john cross',
  'hytner',
  'solhekol',
];

export const TRUSTED_KEYWORDS = [...TIER1_KEYWORDS, ...TIER2_KEYWORDS];

// 키워드 매칭 시 노출할 표시용 이름
export const AUTHOR_DISPLAY_NAMES: Record<string, string> = {
  ornstein: 'David Ornstein',
  romano: 'Fabrizio Romano',
  'charles watts': 'Charles Watts',
  mcnicholas: 'James McNicholas',
  gunnerblog: 'James McNicholas',
  'amy lawrence': 'Amy Lawrence',
  mokbel: 'Sami Mokbel',
  'di marzio': 'Gianluca Di Marzio',
  wheatley: 'Chris Wheatley',
  collings: 'Simon Collings',
  kinsella: 'Nizaar Kinsella',
  'james olley': 'James Olley',
  'john cross': 'John Cross',
  hytner: 'David Hytner',
  solhekol: 'Kaveh Solhekol',
};

/**
 * 텍스트(제목 또는 바이라인)에 신뢰 기자 이름이 있으면 표시용 이름을, 없으면 undefined 를 반환합니다.
 */
export function findTrustedJournalist(text: string | undefined): string | undefined {
  if (!text) return undefined;
  const lower = text.toLowerCase();
  const keyword = TRUSTED_KEYWORDS.find(k => lower.includes(k));
  return keyword ? AUTHOR_DISPLAY_NAMES[keyword] : undefined;
}
