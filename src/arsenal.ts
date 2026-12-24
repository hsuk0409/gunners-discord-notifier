/** 아스날 관련 글인지 판단합니다. 구단 이름 없이 감독 이름만 쓰는 글도 많아 아르테타를 포함합니다. */
export function mentionsArsenal(text: string): boolean {
  return /arsenal|#afc\b|gunners|arteta/i.test(text);
}

/** 수집원을 처음 추가했을 때 지난 글이 한꺼번에 나가지 않도록 최근 3일 글만 봅니다. */
export const MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;
