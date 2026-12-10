import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { t } from '../i18n';
import {
  getNotificationSettings,
  getSetting,
  getDueVocabulary,
  getQuestStreak,
  hasCompletedQuestToday,
  getRandomLearnedWord,
} from '../database/repository';

export function parseQuestTime(raw: string | null): { hour: number; minute: number } {
  if (!raw) return { hour: 20, minute: 30 };
  const match = raw.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return { hour: 20, minute: 30 };
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (
    !Number.isInteger(hour) ||
    !Number.isInteger(minute) ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return { hour: 20, minute: 30 };
  }
  return { hour, minute };
}

export function formatQuestTimeLabel(raw: string | null): string {
  const { hour, minute } = parseQuestTime(raw);
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export async function requestNotificationPermission(): Promise<boolean> {
  try {
    const { status } = await Notifications.requestPermissionsAsync({
      ios: {
        allowAlert: true,
        allowBadge: true,
        allowSound: true,
      },
    });
    return status === 'granted';
  } catch (err) {
    console.warn('Notification permission error:', err);
    return false;
  }
}

// ─── 1. Nhắc nhở Ôn tập Buổi tối (20:30) ───────────────────────────

export async function scheduleEveningQuest(
  vocabContextPreview?: string
): Promise<string> {
  try {
    const settings = await getNotificationSettings();
    if (!settings.eveningEnabled) {
      await cancelEveningQuest();
      return '';
    }

    await cancelEveningQuest();

    const savedQuestTime = await getSetting('quest_time');
    const { hour, minute } = parseQuestTime(savedQuestTime);

    const now = new Date();
    const questTime = new Date();
    questTime.setHours(hour, minute, 0, 0);

    // Nếu đã qua giờ nhắc tối nay -> hẹn vào ngày mai
    if (now >= questTime) {
      questTime.setDate(questTime.getDate() + 1);
    }

    let contextMsg = '';
    if (vocabContextPreview && vocabContextPreview.trim()) {
      contextMsg = t('notifications.eveningContextSpoken', { preview: vocabContextPreview.trim() });
    } else {
      // Lấy từ vựng đến hạn cần ôn tập theo thuật toán FSRS
      const dueVocabs = await getDueVocabulary(1);
      if (dueVocabs.length > 0) {
        const item = dueVocabs[0];
        contextMsg = t('notifications.eveningContextDue', {
          tw: item.tw_traditional,
          term: item.original_term,
        });
      } else {
        contextMsg = t('notifications.eveningContextDefault');
      }
    }

    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: t('notifications.eveningTitle'),
        body: t('notifications.eveningBody', { context: contextMsg }),
        sound: true,
        data: { type: 'evening_quest' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: questTime,
      },
    });

    return id;
  } catch (err) {
    console.warn('scheduleEveningQuest error:', err);
    return '';
  }
}

export async function cancelEveningQuest(): Promise<void> {
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    const questNotifs = scheduled.filter(
      (n) => (n.content.data as any)?.type === 'evening_quest'
    );
    await Promise.all(
      questNotifs.map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier))
    );
  } catch (err) {
    console.warn('cancelEveningQuest error:', err);
  }
}

// ─── 2. Cảnh báo Cứu Streak Khẩn cấp (21:45) ───────────────────────

export async function scheduleStreakSaverAlert(): Promise<string> {
  try {
    const settings = await getNotificationSettings();
    if (!settings.streakEnabled) {
      await cancelStreakSaverAlert();
      return '';
    }

    await cancelStreakSaverAlert();

    // Nếu hôm nay người dùng đã hoàn thành bài tập / giữ streak rồi -> không cần nhắc tối nay!
    const completedToday = await hasCompletedQuestToday();
    const now = new Date();
    const streakTime = new Date();
    streakTime.setHours(21, 45, 0, 0);

    // Nếu đã học hôm nay hoặc đã quá 21:45 -> lên lịch cho 21:45 tối mai
    if (completedToday || now >= streakTime) {
      streakTime.setDate(streakTime.getDate() + 1);
    }

    const currentStreak = await getQuestStreak();
    const bodyMsg =
      currentStreak > 0
        ? t('notifications.streakBodyActive', { count: currentStreak })
        : t('notifications.streakBodyZero');

    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: t('notifications.streakTitle'),
        body: bodyMsg,
        sound: true,
        data: { type: 'streak_saver' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: streakTime,
      },
    });

    return id;
  } catch (err) {
    console.warn('scheduleStreakSaverAlert error:', err);
    return '';
  }
}

export async function cancelStreakSaverAlert(): Promise<void> {
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    const streakNotifs = scheduled.filter(
      (n) => (n.content.data as any)?.type === 'streak_saver'
    );
    await Promise.all(
      streakNotifs.map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier))
    );
  } catch (err) {
    console.warn('cancelStreakSaverAlert error:', err);
  }
}

// ─── 3. Khẩu ngữ Đi làm Buổi sáng (08:15) ──────────────────────────

export async function scheduleMorningPhrase(): Promise<string> {
  try {
    const settings = await getNotificationSettings();
    if (!settings.morningEnabled) {
      await cancelMorningPhrase();
      return '';
    }

    await cancelMorningPhrase();

    const now = new Date();
    const morningTime = new Date();
    morningTime.setHours(8, 15, 0, 0);

    // Nếu đã qua 08:15 sáng nay -> lên lịch cho 08:15 sáng mai
    if (now >= morningTime) {
      morningTime.setDate(morningTime.getDate() + 1);
    }

    const randomWord = await getRandomLearnedWord();
    let title = t('notifications.morningTitleWithWord');
    let body = '';

    if (randomWord) {
      const meaning = randomWord.vi || randomWord.original_term;
      body = t('notifications.morningBodyWithWord', {
        tw: randomWord.tw_traditional,
        pinyin: randomWord.pinyin,
        meaning,
      });
    } else {
      title = t('notifications.morningTitleEmpty');
      body = t('notifications.morningBodyEmpty');
    }

    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: true,
        data: { type: 'morning_phrase' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: morningTime,
      },
    });

    return id;
  } catch (err) {
    console.warn('scheduleMorningPhrase error:', err);
    return '';
  }
}

export async function cancelMorningPhrase(): Promise<void> {
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    const morningNotifs = scheduled.filter(
      (n) => (n.content.data as any)?.type === 'morning_phrase'
    );
    await Promise.all(
      morningNotifs.map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier))
    );
  } catch (err) {
    console.warn('cancelMorningPhrase error:', err);
  }
}

// ─── 4. Kiểm tra Thông báo Ngay (Test Notification) ────────────────

export async function scheduleTestNotification(): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: t('notifications.testTitle'),
      body: t('notifications.testBody'),
      sound: true,
      data: { type: 'test' },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 2,
    },
  });
}

// ─── 5. Đồng bộ Tất cả Thông báo Thông minh (Master Sync) ──────────

export async function syncAllSmartNotifications(): Promise<void> {
  try {
    const settings = await getNotificationSettings();
    if (settings.eveningEnabled) {
      await scheduleEveningQuest();
    } else {
      await cancelEveningQuest();
    }

    if (settings.streakEnabled) {
      await scheduleStreakSaverAlert();
    } else {
      await cancelStreakSaverAlert();
    }

    if (settings.morningEnabled) {
      await scheduleMorningPhrase();
    } else {
      await cancelMorningPhrase();
    }
  } catch (err) {
    console.warn('syncAllSmartNotifications error:', err);
  }
}

// ─── 6. Cảnh báo Hạn mức Quota API Key Sắp Hết ─────────────────────

export async function sendQuotaWarningNotification(
  title: string,
  body: string
): Promise<void> {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('quota-warnings', {
        name: t('notifications.quotaChannelName'),
        importance: Notifications.AndroidImportance.HIGH,
        sound: 'default',
        vibrationPattern: [0, 250, 250, 250],
      }).catch(() => {});
    }

    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: true,
        data: { type: 'quota_warning' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 1,
      },
    });
  } catch (err) {
    console.warn('sendQuotaWarningNotification error:', err);
  }
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

