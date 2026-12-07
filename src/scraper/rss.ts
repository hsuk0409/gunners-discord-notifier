import axios from 'axios';
import Parser from 'rss-parser';
import { FetchResult, NewsItem } from '../types.js';
import { findTrustedJournalist } from '../trustedSources.js';

interface FeedConfig {
  url: string;
  defaultAuthor: string;
}

const parser = new Parser();

// 항상 포함되는 기본 피드 (football.london 아스날 뉴스 RSS)
const DEFAULT_FEED: FeedConfig = {
  url: 'https://www.football.london/arsenal-fc/?service=rss',
  defaultAuthor: 'Football.London (Arsenal)',
};

/**
 * 기본 피드에 환경변수로 등록된 추가 RSS 피드 목록을 합쳐 반환합니다.
 * 환경변수 포맷 예: RSS_FEEDS="https://www.arsenal.com/news/rss|Arsenal Official,https://nitter.privacydev.net/David_Ornstein/rss|David Ornstein"
 */
export function getFeedConfigs(): FeedConfig[] {
  const envFeeds = process.env.RSS_FEEDS;
  const configs: FeedConfig[] = [DEFAULT_FEED];

  if (envFeeds) {
    try {
      const additionalFeeds = envFeeds.split(',').flatMap(item => {
        const [url, author] = item.split('|');
        const trimmedUrl = url.trim();
        if (!trimmedUrl.startsWith('https://')) {
          console.warn(`RSS_FEEDS에 유효하지 않은 URL이 포함되어 건너뜁니다: ${trimmedUrl}`);
          return [];
        }
        return [{
          url: trimmedUrl,
          defaultAuthor: (author || 'RSS Source').trim(),
        }];
      });

      for (const feed of additionalFeeds) {
        if (!configs.some(c => c.url === feed.url)) {
          configs.push(feed);
        }
      }
    } catch (e) {
      console.error('RSS_FEEDS 환경변수 파싱 에러, 기본 피드만 사용합니다.', e);
    }
  }

  return configs;
}

/**
 * RSS 아이템의 바이라인(dc:creator 또는 author)에 신뢰 기자가 있으면 표시용 이름을 반환합니다.
 * 바이라인이 없는 피드(BBC 등)의 글은 통과하지 못합니다 — 기자 단위 엄격 필터.
 * 예: 'football.london@trinitymirror.com (John Cross)' → 'John Cross'
 */
export function trustedBylineOf(item: { creator?: string; author?: string }): string | undefined {
  return findTrustedJournalist(item.creator) ?? findTrustedJournalist(item.author);
}

/**
 * 등록된 RSS 피드들로부터 신뢰 기자가 쓴 최신 소식만 긁어옵니다.
 */
export async function fetchRssNews(): Promise<FetchResult> {
  const configs = getFeedConfigs();
  const newsItems: NewsItem[] = [];
  const failures: string[] = [];

  for (const config of configs) {
    try {
      // 10초 타임아웃 처리를 포함한 피드 파싱 (axios로 받아 parseString에 넘겨 연결 누수 방지)
      const response = await axios.get(config.url, {
        headers: { 'Accept': 'application/rss+xml, application/xml, text/xml, */*' },
        timeout: 10000,
      });
      const feed = await parser.parseString(response.data);

      const items = feed.items || [];
      
      for (const item of items) {
        if (!item.link || !item.title) continue;

        // 바이라인에 신뢰 기자가 없으면 건너뜀
        const author = trustedBylineOf(item);
        if (!author) continue;
        
        // 날짜 파싱
        let timestamp = new Date().toISOString();
        if (item.isoDate) {
          timestamp = item.isoDate;
        } else if (item.pubDate) {
          timestamp = new Date(item.pubDate).toISOString();
        }

        newsItems.push({
          title: item.title,
          url: item.link,
          author: author,
          source: 'rss',
          timestamp: timestamp,
          excerpt: item.contentSnippet ? item.contentSnippet.substring(0, 200) + (item.contentSnippet.length > 200 ? '...' : '') : undefined,
        });
      }
    } catch (error: any) {
      // 일부 피드 장해 시 전체 루프가 뻗지 않도록 개별 예외 우회 처리
      const message = `RSS 피드 스크랩 실패 (${config.defaultAuthor}): ${error.message}`;
      console.error(message);
      failures.push(message);
    }
  }

  return { items: newsItems, sources: configs.length, failures };
}
