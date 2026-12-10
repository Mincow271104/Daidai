import { AppLanguage } from '../i18n/types';
import { getRuntimeAppLanguage } from '../i18n/runtime';
import { MascotState } from '../types';

const PHRASES_BY_LOCALE: Record<AppLanguage, Record<MascotState, string[]>> = {
  vi: {
    idle: [
      'Sư phụ ơi, hôm nay có từ mới nào không?',
      'DaiDai ngồi chờ từ sáng rồi đó.',
      'Nói một câu tiếng Anh đi, DaiDai ghi lại.',
    ],
    listening: ['DaiDai đang nghe...', 'Sư phụ cứ nói, DaiDai ghi nhớ.'],
    processing: ['Đợi DaiDai tra từ điển chút...', 'Não DaiDai đang chạy hết công suất...'],
    eureka: ['Sư phụ giỏi quá!', 'Đúng rồi! DaiDai hiểu rồi.', 'Tuyệt vời, thêm một từ nữa!'],
    confused: ['Hmm, chữ này khó quá...', 'Sai rồi, mình học lại nhé.'],
    sleeping: ['Zzz... không có gì cần ôn rồi.', 'DaiDai đi ngủ đây.'],
    teaching: ['DaiDai nghe sư phụ giảng đây.', 'Chọn đáp án đúng giúp DaiDai nhé.'],
  },
  en: {
    idle: [
      'Any new terms to learn today?',
      'DaiDai has been waiting to practice with you.',
      'Say an English sentence and DaiDai will translate it.',
    ],
    listening: ['DaiDai is listening...', 'Go ahead, DaiDai is taking notes.'],
    processing: ['Hold on, checking the dictionary...', 'DaiDai is thinking at full speed...'],
    eureka: ['Great job!', 'That is right! DaiDai got it.', 'Awesome, one more phrase learned!'],
    confused: ['Hmm, this phrase is tricky...', 'Not quite—let us review it again.'],
    sleeping: ['Zzz... nothing due for review right now.', 'DaiDai is taking a quick nap.'],
    teaching: ['DaiDai is ready to learn with you.', 'Pick the best answer for DaiDai.'],
  },
};

export function getRandomPhrase(
  state: MascotState,
  lang: AppLanguage = getRuntimeAppLanguage()
): string {
  const dict = PHRASES_BY_LOCALE[lang] || PHRASES_BY_LOCALE.vi;
  const list = dict[state];
  return list[Math.floor(Math.random() * list.length)];
}
