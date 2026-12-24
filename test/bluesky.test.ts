import { describe, it, expect } from 'vitest';
import { BLUESKY_ACCOUNTS, BlueskyFeedEntry, toNewsItem } from '../src/scraper/bluesky.js';
import { findTrustedJournalist } from '../src/trustedSources.js';

const NOW = Date.parse('2026-12-24T12:00:00Z');
const entry = (text: string, uri?: string, over: { createdAt?: string; title?: string; reason?: unknown } = {}): BlueskyFeedEntry => ({
  reason: over.reason,
  post: {
    uri: 'at://x',
    record: {
      text,
      createdAt: over.createdAt ?? '2026-12-23T12:00:00Z',
      embed: uri ? { external: { uri, title: over.title } } : undefined,
    },
  },
});
const ATHLETIC = 'https://www.nytimes.com/athletic/7824622/2026/12/08/arsenal-declan-rice-contract/';

describe('toNewsItem', () => {
  it('아스날 기사 링크가 있는 글을 뉴스로 바꾸고 추적 파라미터를 지워야 합니다', () => {
    const item = toNewsItem(entry('🚨 Declan Rice signs new contract', `${ATHLETIC}?smid=bsky#x`, { title: 'Rice signs' }), 'David Ornstein', NOW);
    expect(item).toMatchObject({ title: 'Rice signs', url: ATHLETIC, author: 'David Ornstein', source: 'bluesky' });
  });

  it('카드 제목이 없으면 글 첫 줄을 제목으로 써야 합니다', () => {
    expect(toNewsItem(entry('Arsenal news\nmore', ATHLETIC), 'A', NOW)?.title).toBe('Arsenal news');
  });

  it.each([
    ['링크가 없는 글', entry('Arsenal top')],
    ['영상 링크', entry('Arsenal 3-2 Man Utd', 'https://youtu.be/abc')],
    ['허용 도메인을 흉내 낸 주소', entry('Arsenal', 'https://notnytimes.com/a')],
    ['다른 구단 기사', entry('🚨 Ipswich Town sack manager', 'https://www.nytimes.com/athletic/1/ipswich')],
    ['리포스트', entry('Arsenal', ATHLETIC, { reason: {} })],
    ['3일 지난 글', entry('Arsenal', ATHLETIC, { createdAt: '2026-12-20T00:00:00Z' })],
    ['날짜가 깨진 글', entry('Arsenal', ATHLETIC, { createdAt: 'bad' })],
  ])('%s은 제외해야 합니다', (_name, e) => {
    expect(toNewsItem(e, 'A', NOW)).toBeUndefined();
  });
});

it('Bluesky 계정의 기자 이름은 모두 신뢰 기자 목록의 표시용 이름이어야 합니다', () => {
  for (const { author } of BLUESKY_ACCOUNTS) expect(findTrustedJournalist(author)).toBe(author);
});
