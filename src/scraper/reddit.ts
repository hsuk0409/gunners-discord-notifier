import axios from 'axios';
import Parser from 'rss-parser';
import { FetchResult, NewsItem } from '../types.js';
import { TRUSTED_KEYWORDS, findTrustedJournalist } from '../trustedSources.js';

const parser = new Parser();

/**
 * Reddit 제목에서 공신력 있는 기자의 이름을 파싱해 냅니다.
 */
export function parseAuthorFromTitle(title: string): string {
  const match = title.match(/\[([^\]]+)\]/);
  if (match) {
    const rawAuthor = match[1];
    const lowerAuthor = rawAuthor.toLowerCase();
    if (TRUSTED_KEYWORDS.some(keyword => lowerAuthor.includes(keyword))) {
      return rawAuthor;
    }
  }

  return findTrustedJournalist(title) ?? 'r/Gunners';
}

/**
 * r/Gunners 글이 수집 대상인지 검사합니다. 제목에 신뢰 기자 이름이 있어야 통과합니다.
 * (플레어·매체 이름만으로는 통과시키지 않습니다 — 기자 단위 엄격 필터)
 */
export function isTrustedPost(title: string): boolean {
  return findTrustedJournalist(title) !== undefined;
}

/**
 * Reddit RSS 글 본문 HTML에서 실제 외부 공유된 아티클/트윗 링크를 발굴해냅니다.
 */
function extractOriginalUrl(content: string, redditFallbackUrl: string): string {
  if (!content) return redditFallbackUrl;

  // HTML 내용 내 모든 href 주소 추출
  const hrefMatch = content.match(/href="([^"]+)"/g);
  if (!hrefMatch) return redditFallbackUrl;

  const links = hrefMatch.map(h => h.replace('href="', '').replace('"', ''));

  // 1. 공신력 기자/매체 외부 링크 후보가 있는지 탐색
  const externalLink = links.find(l =>
    l.includes('x.com') ||
    l.includes('twitter.com') ||
    l.includes('theathletic.com') ||
    l.includes('t.co') ||
    l.includes('football.london') ||
    l.includes('telegraph.co.uk') ||
    l.includes('thetimes.com') ||
    l.includes('bbc.co.uk') ||
    l.includes('bbc.com') ||
    l.includes('skysports.com') ||
    l.includes('standard.co.uk') ||
    l.includes('mirror.co.uk') ||
    l.includes('espn.com') ||
    l.includes('theguardian.com') ||
    l.includes('givemesport.com')
  );

  if (externalLink) {
    return externalLink;
  }

  // 2. 외부 뉴스 링크가 없고 단순 레딧 미디어나 덧글 링크 위주라면, 레딧 포스트 자체 링크 반환
  return redditFallbackUrl;
}

/**
 * Reddit r/Gunners RSS 피드를 가져와 공신력 있는 소식들을 필터링해 반환합니다.
 * (API 403 및 429 차단을 우회하기 위해 RSS 포맷을 활용하며 브라우저 헤더를 입혀 호출합니다.)
 */
export async function fetchRedditNews(): Promise<FetchResult> {
  const rssUrl = 'https://www.reddit.com/r/Gunners/new/.rss';
  
  try {
    const response = await axios.get(rssUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/xml, text/xml, */*',
        'Accept-Language': 'en-US,en;q=0.9',
        'Cache-Control': 'no-cache',
      },
      timeout: 10000,
    });

    const xmlText = response.data;
    if (!xmlText) {
      throw new Error('비어있는 XML 응답 수신');
    }

    const feed = await parser.parseString(xmlText);
    const items = feed.items || [];
    const newsItems: NewsItem[] = [];

    for (const item of items) {
      if (!item.title || !item.link) continue;

      // 제목에 신뢰 기자 이름이 있는 글만 통과
      const title = item.title;
      if (!isTrustedPost(title)) {
        continue;
      }

      const author = parseAuthorFromTitle(title);
      const sourceUrl = item.link;
      const originalUrl = extractOriginalUrl(item.content || '', sourceUrl);

      newsItems.push({
        title: title,
        url: originalUrl,
        author: author,
        source: 'reddit',
        timestamp: item.isoDate || new Date().toISOString(),
        excerpt: item.contentSnippet ? item.contentSnippet.substring(0, 200) + (item.contentSnippet.length > 200 ? '...' : '') : undefined,
        sourceUrl: sourceUrl,
      });
    }

    return { items: newsItems, sources: 1, failures: [] };
  } catch (error: any) {
    const message = `Reddit RSS 스크랩 실패: ${error.message}`;
    console.error(message);
    return { items: [], sources: 1, failures: [message] };
  }
}
