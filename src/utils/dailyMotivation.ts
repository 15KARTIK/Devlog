import {INSPIRING_QUOTES, type InspiringQuote} from '../data/inspiringQuotes';
import type {DiaryData, UserPreferences} from '../types';
import {getTodayKey} from './dateUtils';

export const MAX_PINNED_QUOTES = 5;

export function getPinnedQuotes(
  preferences: Pick<UserPreferences, 'pinnedQuote' | 'pinnedQuotes'>,
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  const pushUnique = (raw?: string) => {
    if (!raw) return;
    const clean = raw.trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    result.push(clean);
  };

  if (Array.isArray(preferences.pinnedQuotes)) {
    preferences.pinnedQuotes.forEach(pushUnique);
  }
  if (preferences.pinnedQuote) {
    pushUnique(preferences.pinnedQuote);
  }
  return result.slice(0, MAX_PINNED_QUOTES);
}

export interface DailyMotivation {
  line: string;
  author?: string;
  context: string;
  source: 'thought';
  index: number;
}

function getDaySeed(dateKey: string): number {
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) % 100000;
  }
  return Math.abs(hash);
}

export function formatQuoteLine(q: InspiringQuote): string {
  return q.text;
}

export function getRandomQuoteIndex(excludeIndex?: number): number {
  const total = INSPIRING_QUOTES.length;
  if (total <= 1) return 0;
  let next = Math.floor(Math.random() * total);
  if (excludeIndex !== undefined && next === excludeIndex) {
    next = (next + 1 + Math.floor(Math.random() * (total - 1))) % total;
  }
  return next;
}

export function getQuoteByIndex(index: number): DailyMotivation {
  const total = INSPIRING_QUOTES.length;
  const safe = ((index % total) + total) % total;
  const q = INSPIRING_QUOTES[safe];
  return {
    line: formatQuoteLine(q),
    author: q.author,
    context: 'Daily inspiration',
    source: 'thought',
    index: safe,
  };
}

export function getDailyMotivation(
  _data: DiaryData,
  offset = 0,
): DailyMotivation {
  const baseIdx = getDaySeed(getTodayKey()) % INSPIRING_QUOTES.length;
  return getQuoteByIndex(baseIdx + offset);
}
