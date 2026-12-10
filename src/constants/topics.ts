import { translate, TranslationKey } from '../i18n';
import { AppLanguage } from '../i18n/types';
import { getRuntimeAppLanguage } from '../i18n/runtime';

export interface Topic {
  id?: string;
  key: string;
  label: string;
  icon?: string;
  is_default?: boolean;
  scope?: 'communication' | 'domain';
}

export type TopicItem = Topic;

export const DEFAULT_TOPICS: Topic[] = [
  { key: 'other', label: 'Khác', is_default: true, scope: 'communication' },
  { key: 'work', label: 'Công sở', is_default: true, scope: 'communication' },
  { key: 'daily', label: 'Đời sống', is_default: true, scope: 'communication' },
  { key: 'food', label: 'Ăn uống', is_default: true, scope: 'communication' },
  { key: 'shopping', label: 'Mua sắm', is_default: true, scope: 'communication' },
  { key: 'travel', label: 'Di chuyển & hỏi đường', is_default: true, scope: 'communication' },
  { key: 'greeting', label: 'Chào hỏi', is_default: true, scope: 'communication' },
  { key: 'feelings', label: 'Cảm xúc', is_default: true, scope: 'communication' },
  { key: 'health', label: 'Sức khỏe', is_default: true, scope: 'communication' },
];

export const BUILTIN_TOPIC_KEYS = new Set(DEFAULT_TOPICS.map((t) => t.key.toLowerCase()));

export const TOPICS: Topic[] = DEFAULT_TOPICS;

export const DEFAULT_TOPIC = 'other';

const topicCache: Map<string, Topic> = new Map(
  DEFAULT_TOPICS.map((t) => [t.key.toLowerCase(), t])
);

export function registerTopics(topics: Topic[]): void {
  for (const t of topics) {
    if (t?.key) {
      topicCache.set(t.key.toLowerCase(), t);
    }
  }
}

export function isBuiltInTopicKey(key?: string): boolean {
  return Boolean(key && BUILTIN_TOPIC_KEYS.has(key.toLowerCase()));
}

export function getTopicLabel(
  keyOrTopic?: string | Partial<Topic>,
  lang: AppLanguage = getRuntimeAppLanguage()
): string {
  const key = typeof keyOrTopic === 'string' ? keyOrTopic : keyOrTopic?.key;
  if (!key) {
    return translate(lang, 'catalogs.topics.other');
  }
  const normalized = key.toLowerCase();
  if (BUILTIN_TOPIC_KEYS.has(normalized)) {
    return translate(lang, `catalogs.topics.${normalized}` as TranslationKey);
  }
  if (typeof keyOrTopic === 'object' && keyOrTopic?.label) {
    return keyOrTopic.label;
  }
  const cached = topicCache.get(normalized);
  return cached?.label || key;
}

export function getTopic(
  key?: string,
  lang: AppLanguage = getRuntimeAppLanguage()
): Topic {
  if (!key) {
    return {
      key: 'other',
      label: translate(lang, 'catalogs.topics.other'),
      is_default: true,
    };
  }
  const normalized = key.toLowerCase();
  const cached = topicCache.get(normalized);
  if (BUILTIN_TOPIC_KEYS.has(normalized)) {
    return {
      ...(cached || { key, is_default: true }),
      label: translate(lang, `catalogs.topics.${normalized}` as TranslationKey),
    };
  }
  if (cached) return cached;
  return { key, label: key, is_default: false };
}
