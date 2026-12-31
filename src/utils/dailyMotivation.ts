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

export function getCustomQuotes(
  preferences: Pick<UserPreferences, 'customQuotes'>,
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  if (!Array.isArray(preferences.customQuotes)) return result;
  for (const raw of preferences.customQuotes) {
    if (!raw) continue;
    const clean = raw.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
  }
  return result;
}

export function getAllQuotes(customQuotes?: string[]): InspiringQuote[] {
  if (!customQuotes || customQuotes.length === 0) return INSPIRING_QUOTES;
  const seen = new Set<string>(
    INSPIRING_QUOTES.map((q) => q.text.trim().toLowerCase()),
  );
  const extras: InspiringQuote[] = [];
  for (const raw of customQuotes) {
    const clean = raw.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    extras.push({text: clean});
  }
  return extras.length > 0 ? [...INSPIRING_QUOTES, ...extras] : INSPIRING_QUOTES;
}

export interface DailyMotivation {
  line: string;
  author?: string;
  context: string;
  source: 'thought';
  index: number;
  isCustom?: boolean;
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

export function getRandomQuoteIndex(
  excludeIndex?: number,
  customQuotes?: string[],
): number {
  const pool = getAllQuotes(customQuotes);
  const total = pool.length;
  if (total <= 1) return 0;
  let next = Math.floor(Math.random() * total);
  if (excludeIndex !== undefined && next === excludeIndex) {
    next = (next + 1 + Math.floor(Math.random() * (total - 1))) % total;
  }
  return next;
}

export function getQuoteByIndex(
  index: number,
  customQuotes?: string[],
): DailyMotivation {
  const pool = getAllQuotes(customQuotes);
  const total = pool.length;
  const safe = ((index % total) + total) % total;
  const q = pool[safe];
  return {
    line: formatQuoteLine(q),
    author: q.author,
    context: safe >= INSPIRING_QUOTES.length ? 'Your thought' : 'Daily inspiration',
    source: 'thought',
    index: safe,
    isCustom: safe >= INSPIRING_QUOTES.length,
  };
}

export function getDailyMotivation(
  data: DiaryData,
  offset = 0,
): DailyMotivation {
  const customQuotes = getCustomQuotes(data.preferences);
  const pool = getAllQuotes(customQuotes);
  const baseIdx = getDaySeed(getTodayKey()) % pool.length;
  return getQuoteByIndex(baseIdx + offset, customQuotes);
}
