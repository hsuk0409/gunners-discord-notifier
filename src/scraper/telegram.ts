import axios from 'axios';
import { FetchResult, NewsItem } from '../types.js';
import { MAX_AGE_MS, mentionsArsenal } from '../arsenal.js';

/** Fabrizio Romano 본인 채널 (인증 배지 있음, 본인 유튜브 소개에서 링크. 2026-12-24 확인) */
const CHANNEL = 'FabrizioRomanoTG';
const AUTHOR = 'Fabrizio Romano';

/** 한 페이지가 20건이고 하루 40건 안팎이라 3일치는 6~7페이지. 무한 반복을 막는 상한 */
const MAX_PAGES = 12;

export interface TelegramPost {
  id: number;
  timestamp: string;
  text: string;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function htmlToText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(?:#x([0-9a-f]+)|#(\d+)|([a-z]+));/gi, (all, hex, dec, name) => {
      if (hex) return String.fromCodePoint(parseInt(hex, 16));
      if (dec) return String.fromCodePoint(Number(dec));
      return ENTITIES[name.toLowerCase()] ?? all;
    });
}

/** X 에서 옮겨 온 글 끝에 붙는 단축 링크와 서명을 지웁니다. */
function cleanText(text: string): string {
  return text
    .replace(/https?:\/\/t\.co\/\w+/g, '')
    .replace(/—\s*Fabrizio Romano\s*\(\s*@FabrizioRomano\s*\).*$/s, '')
    .split('\n').map(line => line.replace(/[ \t]+/g, ' ').trim())
    .join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** 공개 웹 미리보기(t.me/s/채널) HTML 에서 글 목록을 뽑습니다. 사진만 있는 글은 text 가 빈 문자열입니다. */
export function parsePosts(html: string): TelegramPost[] {
  return html.split('data-post="').slice(1).flatMap(block => {
    const id = block.match(/^[^/"]+\/(\d+)"/);
    const time = block.match(/<time[^>]*\sdatetime="([^"]+)"/);
    if (!id || !time) return [];
    const body = block.match(/js-message_text[^>]*>([\s\S]*?)<\/div>/);
    return [{ id: Number(id[1]), timestamp: new Date(time[1]).toISOString(), text: body ? cleanText(htmlToText(body[1])) : '' }];
  });
}

/** 아스날을 언급한 최근 글이면 뉴스로 바꿉니다. 발언·경기 결과·영상 안내도 거르지 않습니다. */
export function toNewsItem(post: TelegramPost, now = Date.now()): NewsItem | undefined {
  if (now - new Date(post.timestamp).getTime() > MAX_AGE_MS || !mentionsArsenal(post.text)) return undefined;

  const [first, ...rest] = post.text.split('\n').filter(Boolean);
  return {
    title: Array.from(first).slice(0, 200).join(''),
    url: `https://t.me/${CHANNEL}/${post.id}`,
    author: AUTHOR,
    source: 'telegram',
    timestamp: post.timestamp,
    excerpt: Array.from(rest.join('\n')).slice(0, 1000).join('') || undefined,
  };
}

/** Romano 의 텔레그램 글을 3일 전까지 거슬러 읽어 아스날 관련 글을 모읍니다. */
export async function fetchTelegramNews(): Promise<FetchResult> {
  const items: NewsItem[] = [];
  const cutoff = Date.now() - MAX_AGE_MS;
  let before: number | undefined;

  try {
    for (let page = 0; page < MAX_PAGES; page++) {
      const response = await axios.get<string>(`https://t.me/s/${CHANNEL}`, { params: { before }, timeout: 10000 });
      const posts = parsePosts(response.data);
      // 차단되거나 페이지 구조가 바뀌면 200 이어도 글이 0건이므로 실패로 드러냄
      if (posts.length === 0) throw new Error('글을 찾지 못했습니다 (차단 또는 페이지 구조 변경)');

      for (const post of posts) {
        const item = toNewsItem(post);
        if (item) items.push(item);
      }
      before = Math.min(...posts.map(p => p.id));
      if (posts.some(p => new Date(p.timestamp).getTime() < cutoff)) break;
    }
    return { items, sources: 1, failures: [] };
  } catch (error: any) {
    const message = `Telegram 수집 실패 (${AUTHOR}): ${error.message}`;
    console.error(message);
    return { items, sources: 1, failures: [message] }; // 앞 페이지에서 모은 글은 보냄
  }
}
