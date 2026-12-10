import { translate, TranslationKey } from '../i18n';
import { AppLanguage } from '../i18n/types';
import { getRuntimeAppLanguage } from '../i18n/runtime';

export interface Field {
  key: string;
  label: string;
  /** Tên ngành đưa vào prompt cho AI */
  prompt: string;
}

export const FIELDS: Field[] = [
  { key: 'daily', label: 'Đời sống & Giao tiếp', prompt: 'daily life, lifestyle, travel, food, casual conversation and living' },
  { key: 'it', label: 'Công nghệ thông tin', prompt: 'information technology / software engineering' },
  { key: 'finance', label: 'Tài chính – Ngân hàng', prompt: 'finance and banking' },
  { key: 'medical', label: 'Y tế', prompt: 'medicine and healthcare' },
  { key: 'law', label: 'Luật', prompt: 'law and legal affairs' },
  { key: 'marketing', label: 'Marketing', prompt: 'marketing and advertising' },
  { key: 'mechanical', label: 'Cơ khí – Sản xuất', prompt: 'mechanical engineering and manufacturing' },
  { key: 'electronics', label: 'Điện tử – Bán dẫn', prompt: 'electronics and semiconductor industry' },
  { key: 'logistics', label: 'Logistics – Xuất nhập khẩu', prompt: 'logistics, shipping and import-export' },
  { key: 'hospitality', label: 'Du lịch – Nhà hàng', prompt: 'tourism, hotel and restaurant' },
  { key: 'education', label: 'Giáo dục', prompt: 'education and teaching' },
];

export const BUILTIN_FIELD_KEYS = new Set(FIELDS.map((f) => f.key));

export const DEFAULT_FIELD = 'daily';

let customFieldsCache: Field[] = [];

export function setCustomFieldsCache(fields: Field[]): void {
  customFieldsCache = fields;
}

export function getFieldLabel(
  key: string,
  lang: AppLanguage = getRuntimeAppLanguage(),
  customFields?: Field[]
): string {
  if (BUILTIN_FIELD_KEYS.has(key)) {
    return translate(lang, `catalogs.fields.${key}.label` as TranslationKey);
  }
  const list = customFields || customFieldsCache;
  const custom = list.find((f) => f.key === key);
  return custom ? custom.label : key;
}

export function getField(
  key: string,
  customFields?: Field[],
  lang: AppLanguage = getRuntimeAppLanguage()
): Field {
  const list = customFields || customFieldsCache;
  const builtin = FIELDS.find((f) => f.key === key);
  if (builtin) {
    return {
      ...builtin,
      label: getFieldLabel(key, lang, list),
    };
  }
  const found = list.find((f) => f.key === key);
  if (found) return found;
  return { key, label: key, prompt: key };
}
