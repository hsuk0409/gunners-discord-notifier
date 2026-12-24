import axios from 'axios';
import { FetchResult, NewsItem } from '../types.js';

const API = 'https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed';

/** 계정을 처음 추가했을 때 지난 글이 한꺼번에 나가지 않도록 최근 글만 봅니다. */
const MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;

/**
 * 기자 본인의 Bluesky 계정. author 는 trustedSources.ts 의 표시용 이름과 같아야 임베드 색상이 맞습니다.
 * Romano·Solhekol·Wheatley 는 계정이 멈춰 있어 넣지 않았습니다 (2026-12-24 확인).
 */
export const BLUESKY_ACCOUNTS = [
  { handle: 'david-ornstein.bsky.social', author: 'David Ornstein' },
  { handle: 'gunnerblog.bsky.social', author: 'James McNicholas' },
  { handle: 'amylawrence.bsky.social', author: 'Amy Lawrence' },
  { handle: 'srcollings.bsky.social', author: 'Simon Collings' },
];

/** 기사로 인정하는 매체. 팟캐스트·영상 링크를 거르기 위해 허용 목록으로 둡니다. */
const ARTICLE_DOMAINS = [
  'nytimes.com', 'theathletic.com', 'thesun.co.uk', 'theguardian.com', 'bbc.co.uk', 'bbc.com', 'skysports.com',
  'standard.co.uk', 'telegraph.co.uk', 'thetimes.com', 'mirror.co.uk', 'espn.com', 'espn.co.uk', 'arsenal.com',
];

interface LinkCard {
  uri: string;
  title?: string;
  description?: string;
}

/** getAuthorFeed 응답의 feed 항목 중 사용하는 부분 */
export interface BlueskyFeedEntry {
  reason?: unknown; // 리포스트면 존재
  post: {
    uri: string;
    record: {
      text: string;
      createdAt: string;
      embed?: { external?: LinkCard; media?: { external?: LinkCard } };
    };
  };
}

function isArticleUrl(url: URL): boolean {
  return ARTICLE_DOMAINS.some(d => url.hostname === d || url.hostname.endsWith(`.${d}`));
}

/**
 * Bluesky 글을 뉴스로 바꿉니다. 본인이 최근에 올린, 아스날 관련 기사 링크가 있는 글만 통과합니다.
 */
export function toNewsItem(entry: BlueskyFeedEntry, author: string, now = Date.now()): NewsItem | undefined {
  if (entry.reason) return undefined;

  const { text, createdAt, embed } = entry.post.record;
  if (!(now - new Date(createdAt).getTime() <= MAX_AGE_MS)) return undefined;

  const card = embed?.external ?? embed?.media?.external;
  if (!card || !URL.canParse(card.uri)) return undefined;

  const url = new URL(card.uri);
  if (!isArticleUrl(url)) return undefined;

  // 링크 설명문은 다른 구단 기사에서도 아스날을 스치듯 언급하므로 보지 않습니다
  if (!/arsenal|#afc\b|gunners/i.test(`${text} ${card.title ?? ''} ${url.pathname}`)) return undefined;

  // 공유용 추적 파라미터만 다른 같은 기사가 두 번 나가지 않도록 정리
  url.search = '';
  url.hash = '';

  return {
    title: card.title?.trim() || text.split('\n')[0].slice(0, 200),
    url: url.toString(),
    author,
    source: 'bluesky',
    timestamp: new Date(createdAt).toISOString(),
    excerpt: text || undefined,
  };
}

/**
 * 신뢰 기자들의 Bluesky 글에서 아스날 기사 링크를 수집합니다. (공개 API, 로그인 불필요)
 */
export async function fetchBlueskyNews(): Promise<FetchResult> {
  const items: NewsItem[] = [];
  const failures: string[] = [];

  for (const { handle, author } of BLUESKY_ACCOUNTS) {
    try {
      const response = await axios.get<{ feed: BlueskyFeedEntry[] }>(API, {
        params: { actor: handle, filter: 'posts_no_replies', limit: 30 },
        timeout: 10000,
      });
      for (const entry of response.data.feed) {
        const item = toNewsItem(entry, author);
        if (item) items.push(item);
      }
    } catch (error: any) {
      const message = `Bluesky 수집 실패 (${author}): ${error.message}`;
      console.error(message);
      failures.push(message);
    }
  }

  return { items, sources: BLUESKY_ACCOUNTS.length, failures };
}
