import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  TextInput,
  Switch,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as Clipboard from 'expo-clipboard';
import {
  getAutoSpeakSetting,
  setAutoSpeakSetting,
  getNotificationSettings,
  setNotificationSettings,
  getAudioOneCallEnabled,
  setAudioOneCallEnabled,
  getBgEnrichmentEnabled,
  setBgEnrichmentEnabled,
  getSetting,
  NotificationSettings,
} from '../database/repository';
import {
  ensureGeminiKeysInitialized,
  setCustomUserKeys,
  getGeminiKeys,
  testGeminiApiKey,
  getKeyQuotaInfo,
  KeyQuotaInfo,
} from '../services/api';
import {
  getDiagnostics,
  clearDiagnostics,
  formatDiagnosticsReport,
  DiagnosticEntry,
  MAX_DIAGNOSTIC_ENTRIES,
} from '../services/diagnostics';
import {
  saveSecureGeminiKeys,
  getLastSecureStoreError,
} from '../services/secureKeys';
import {
  syncAllSmartNotifications,
  syncAllSmartNotificationsDetailed,
  formatQuestTimeLabel,
} from '../services/notifications';
import { ensureOnline } from '../services/network';
import { AppLanguage, SUPPORTED_APP_LANGUAGES, useTranslation } from '../i18n';
import { useLocaleStore } from '../store/localeStore';
import { getLanguageChangeAlert, selectAppLanguageWithSync } from '../utils/localeSettingsFlow';
import { CloudAudioDisclosureModal } from './CloudAudioDisclosureModal';
import { useCloudAudioDisclosure } from '../hooks/useCloudAudioDisclosure';

interface ApiKeySettingsModalProps {
  visible: boolean;
  onClose: () => void;
  onSettingsChanged?: () => void;
}

export function ApiKeySettingsModal({
  visible,
  onClose,
  onSettingsChanged,
}: ApiKeySettingsModalProps) {
  const { appLanguage, t } = useTranslation();
  const {
    disclosureVisible,
    openDisclosureReview,
    acceptDisclosure,
    cancelDisclosure,
  } = useCloudAudioDisclosure();
  const [switchingLang, setSwitchingLang] = useState(false);
  const [keysInput, setKeysInput] = useState('');
  const [activeKeys, setActiveKeys] = useState<string[]>([]);
  const [audioOneCall, setAudioOneCall] = useState(false);
  const [bgEnrichment, setBgEnrichment] = useState(true);
  const [diagnostics, setDiagnostics] = useState<DiagnosticEntry[]>([]);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [notifSettings, setNotifSettings] = useState<NotificationSettings>({
    eveningEnabled: true,
    streakEnabled: true,
    morningEnabled: true,
  });
  const [questTimeDisplay, setQuestTimeDisplay] = useState<string>(() => formatQuestTimeLabel(null));
  const [isSaving, setIsSaving] = useState(false);
  const [testingStatusText, setTestingStatusText] = useState('');
  const [keyValidationMap, setKeyValidationMap] = useState<
    Record<string, { status: 'idle' | 'testing' | 'valid' | 'invalid'; message?: string }>
  >({});
  const [quotaMap, setQuotaMap] = useState<Record<string, KeyQuotaInfo>>({});

  useEffect(() => {
    if (visible) {
      loadSettings();
    }
  }, [visible]);

  // Cập nhật lượng Quota & thời gian hồi theo thời gian thực mỗi 1 giây khi mở modal
  useEffect(() => {
    if (visible && activeKeys.length > 0) {
      const updateQuotas = () => {
        const map: Record<string, KeyQuotaInfo> = {};
        for (const k of activeKeys) {
          map[k] = getKeyQuotaInfo(k);
        }
        setQuotaMap(map);
      };

      updateQuotas();
      const timer = setInterval(updateQuotas, 1000);
      return () => clearInterval(timer);
    }
  }, [visible, activeKeys]);

  const loadSettings = async () => {
    try {
      await ensureGeminiKeysInitialized();
      const [speakEnabled, notif, oneCallEnabled, bgEnabled, savedQuestTime] = await Promise.all([
        getAutoSpeakSetting(),
        getNotificationSettings(),
        getAudioOneCallEnabled(),
        getBgEnrichmentEnabled(),
        getSetting('quest_time'),
      ]);
      const loadedKeys = getGeminiKeys();
      setActiveKeys(loadedKeys);
      setAutoSpeak(speakEnabled);
      setNotifSettings(notif);
      setAudioOneCall(oneCallEnabled);
      setBgEnrichment(bgEnabled);
      setQuestTimeDisplay(formatQuestTimeLabel(savedQuestTime));
      setDiagnostics(getDiagnostics());
      setKeysInput('');

      const initialMap: Record<string, { status: 'idle' | 'testing' | 'valid' | 'invalid'; message?: string }> = {};
      const initialQuota: Record<string, KeyQuotaInfo> = {};
      loadedKeys.forEach((k) => {
        initialMap[k] = { status: 'valid', message: t('settings.keySaved') };
        initialQuota[k] = getKeyQuotaInfo(k);
      });
      setKeyValidationMap(initialMap);
      setQuotaMap(initialQuota);
    } catch {
      // ignore
    }
  };

  const handleSelectLanguage = async (next: AppLanguage) => {
    if (switchingLang || next === appLanguage) return;
    setSwitchingLang(true);
    Haptics.selectionAsync();
    try {
      const res = await selectAppLanguageWithSync({
        next,
        setAppLanguage: (lang) => useLocaleStore.getState().setAppLanguage(lang),
        syncNotifications: syncAllSmartNotificationsDetailed,
      });
      const alertInfo = getLanguageChangeAlert(res);
      if (res.notificationSyncWarning) {
        console.warn('[Settings] Notification sync after language change:', res.notificationSyncWarning);
      }
      if (alertInfo) {
        Alert.alert(alertInfo.title, alertInfo.message);
      }
      if (res.ok && res.persisted) {
        onSettingsChanged?.();
      }
    } finally {
      setSwitchingLang(false);
    }
  };

  const handleToggleAutoSpeak = async (value: boolean) => {
    setAutoSpeak(value);
    Haptics.selectionAsync();
    await setAutoSpeakSetting(value);
    onSettingsChanged?.();
  };

  const handleToggleNotif = async (key: keyof NotificationSettings, val: boolean) => {
    const updated = { ...notifSettings, [key]: val };
    setNotifSettings(updated);
    Haptics.selectionAsync();
    await setNotificationSettings({ [key]: val });
    await syncAllSmartNotifications();
    onSettingsChanged?.();
  };

  const handleAddKeys = async () => {
    const raw = keysInput.trim();
    if (!raw) return;

    // Tách theo dấu phẩy hoặc dấu xuống dòng nếu người dùng dán nhiều key
    const tokens = raw
      .split(/[\n,]+/)
      .map((k) => k.trim())
      .filter(Boolean);

    if (tokens.length === 0) {
      Alert.alert(t('settings.keyInvalidTitle'), t('settings.keyEmptyMessage'));
      return;
    }

    // Kiểm tra định dạng cơ bản: không chứa khoảng trắng
    for (const token of tokens) {
      if (/\s/.test(token)) {
        Alert.alert(
          t('settings.keyInvalidTitle'),
          t('settings.keyWhitespaceMessage')
        );
        return;
      }
    }

    // Kiểm tra kết nối mạng trước khi test ngầm
    const online = await ensureOnline(t('settings.keyOnlineFeature'));
    if (!online) return;

    setIsSaving(true);
    setTestingStatusText(t('settings.keyTestingGoogle'));

    try {
      const validNewKeys: string[] = [];

      for (const token of tokens) {
        const checkResult = await testGeminiApiKey(token, appLanguage);
        if (!checkResult.valid) {
          Alert.alert(
            t('settings.keyNotWorkingTitle'),
            t('settings.keyCannotAdd', { masked: maskKey(token), reason: checkResult.reason })
          );
          setIsSaving(false);
          setTestingStatusText('');
          return;
        }
        validNewKeys.push(token);
      }

      const combined = Array.from(new Set([...activeKeys, ...validNewKeys]));
      await saveSecureGeminiKeys(combined);
      setCustomUserKeys(combined);
      setActiveKeys(combined);

      // Cập nhật trạng thái hợp lệ cho các key vừa thêm
      const updatedMap = { ...keyValidationMap };
      validNewKeys.forEach((k) => {
        updatedMap[k] = { status: 'valid', message: t('settings.keyValid') };
      });
      setKeyValidationMap(updatedMap);

      setKeysInput('');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        t('settings.keyAddedTitle'),
        t('settings.keyAddedMessage', { count: validNewKeys.length })
      );
      onSettingsChanged?.();
    } catch (err: any) {
      Alert.alert(t('settings.keyTestErrorTitle'), err.message || t('settings.keyTestErrorFallback'));
    } finally {
      setIsSaving(false);
      setTestingStatusText('');
    }
  };

  const handleTestKey = async (keyToTest: string) => {
    const online = await ensureOnline(t('settings.keyOnlineFeature'));
    if (!online) return;

    setKeyValidationMap((prev) => ({
      ...prev,
      [keyToTest]: { status: 'testing', message: t('settings.keyChecking') },
    }));
    Haptics.selectionAsync();

    const result = await testGeminiApiKey(keyToTest, appLanguage);

    setKeyValidationMap((prev) => ({
      ...prev,
      [keyToTest]: {
        status: result.valid ? 'valid' : 'invalid',
        message: result.reason,
      },
    }));

    if (result.valid) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(t('settings.keyAddedTitle'), `${maskKey(keyToTest)}:\n${result.reason}`);
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert(t('settings.keyErrorTitle'), `${maskKey(keyToTest)}:\n${result.reason}`);
    }
  };

  const handleDeleteKey = async (keyToDelete: string) => {
    try {
      const updated = activeKeys.filter((k) => k !== keyToDelete);
      await saveSecureGeminiKeys(updated);
      setActiveKeys(updated);
      setCustomUserKeys(updated);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      onSettingsChanged?.();
    } catch (err: any) {
      Alert.alert(t('settings.secureStoreErrorTitle'), err?.message || t('settings.secureStoreDeleteError'));
    }
  };

  const handleToggleOneCall = async (val: boolean) => {
    setAudioOneCall(val);
    try {
      await setAudioOneCallEnabled(val);
      Haptics.selectionAsync();
      onSettingsChanged?.();
    } catch (err: any) {
      setAudioOneCall(!val);
      Alert.alert(t('settings.gpuSaveErrTitle'), err?.message || t('settings.gpuSaveErrMsg'));
    }
  };

  const handleToggleBgEnrichment = async (val: boolean) => {
    setBgEnrichment(val);
    try {
      await setBgEnrichmentEnabled(val);
      Haptics.selectionAsync();
      onSettingsChanged?.();
    } catch (err: any) {
      setBgEnrichment(!val);
      Alert.alert(t('settings.gpuSaveErrTitle'), err?.message || t('settings.gpuSaveErrMsg'));
    }
  };

  const handleCopyDiagnostics = async () => {
    try {
      await Clipboard.setStringAsync(
        formatDiagnosticsReport(diagnostics, { platformOs: Platform.OS, appVersion: '1.0.0' })
      );
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(t('common.notice'), t('settings.diagCopied'));
    } catch {
      // ignore clipboard errors cleanly
    }
  };

  const maskKey = (key: string) => {
    const trimmed = key.trim();
    if (trimmed.length <= 14) return trimmed;
    return `${trimmed.slice(0, 8)}...${trimmed.slice(-4)}`;
  };

  const getEnergyColor = (ratio: number): string => {
    if (ratio >= 0.7) return '#10B981'; // >= 70%: màu xanh lá
    if (ratio >= 0.3) return '#F59E0B'; // 30% - 69%: màu vàng
    return '#EF4444'; // < 30%: màu đỏ
  };

  const formatResetTime = (quota: KeyQuotaInfo): string => {
    if (quota.isCoolingDown || quota.status === 'exhausted_rpm') {
      return t('settings.resetRpmOnly', { seconds: quota.rpmResetSeconds });
    }
    if (quota.status === 'exhausted_daily') {
      return t('settings.resetDailyOnly', {
        hours: quota.dailyResetHoursRemaining,
        minutes: quota.dailyResetMinutesRemaining,
      });
    }
    if (quota.rpmResetSeconds > 0) {
      return t('settings.resetRpmAndDaily', {
        seconds: quota.rpmResetSeconds,
        hours: quota.dailyResetHoursRemaining,
        minutes: quota.dailyResetMinutesRemaining,
      });
    }
    return t('settings.resetDailyOnly', {
      hours: quota.dailyResetHoursRemaining,
      minutes: quota.dailyResetMinutesRemaining,
    });
  };

  return (
    <>
      <Modal visible={visible && !disclosureVisible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={styles.sheet}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTitleRow}>
              <View style={styles.headerIcon}>
                <Feather name="settings" size={20} color="#6366F1" />
              </View>
              <Text style={styles.title}>{t('settings.title')}</Text>
            </View>
            <Pressable
              style={styles.closeBtn}
              onPress={() => {
                Haptics.selectionAsync();
                onClose();
              }}
              hitSlop={12}
            >
              <Feather name="x" size={22} color="#64748B" />
            </Pressable>
          </View>

          <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
            {/* Tùy chọn 0: Ngôn ngữ ứng dụng (App Language) */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={[styles.cardIconBox, { backgroundColor: '#EEF2FF' }]}>
                  <Feather name="globe" size={18} color="#6366F1" />
                </View>
                <View style={styles.cardInfo}>
                  <Text style={styles.cardTitle}>{t('settings.appLanguageSection')}</Text>
                  <Text style={styles.cardSubtitle}>{t('settings.appLanguageHint')}</Text>
                </View>
              </View>
              <View style={styles.langRow}>
                {SUPPORTED_APP_LANGUAGES.map((lang) => {
                  const selected = appLanguage === lang;
                  return (
                    <Pressable
                      key={lang}
                      accessibilityRole="button"
                      accessibilityState={{ selected, disabled: switchingLang }}
                      disabled={switchingLang}
                      onPress={() => handleSelectLanguage(lang)}
                      style={[
                        styles.langOptionBtn,
                        selected && styles.langOptionBtnActive,
                        switchingLang && styles.langOptionBtnDisabled,
                      ]}
                    >
                      <Text
                        style={[
                          styles.langOptionText,
                          selected && styles.langOptionTextActive,
                        ]}
                      >
                        {lang === 'vi' ? t('settings.langVi') : t('settings.langEn')}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Tùy chọn 1: Phát âm thanh sau khi dịch */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.cardIconBox}>
                  <Feather
                    name={autoSpeak ? 'volume-2' : 'volume-x'}
                    size={18}
                    color={autoSpeak ? '#10B981' : '#94A3B8'}
                  />
                </View>
                <View style={styles.cardInfo}>
                  <Text style={styles.cardTitle}>{t('settings.autoSpeakTitle')}</Text>
                  <Text style={styles.cardSubtitle}>
                    {autoSpeak
                      ? t('settings.autoSpeakOn')
                      : t('settings.autoSpeakOff')}
                  </Text>
                </View>
                <Switch
                  value={autoSpeak}
                  onValueChange={handleToggleAutoSpeak}
                  trackColor={{ false: '#CBD5E1', true: '#818CF8' }}
                  thumbColor={autoSpeak ? '#6366F1' : '#F1F5F9'}
                />
              </View>
            </View>

            {/* Tùy chọn 2: Thông báo Thông minh */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={[styles.cardIconBox, { backgroundColor: '#EEF2FF' }]}>
                  <Feather name="bell" size={18} color="#6366F1" />
                </View>
                <View style={styles.cardInfo}>
                  <Text style={styles.cardTitle}>{t('settings.smartNotifTitle')}</Text>
                </View>
              </View>

              <View style={styles.notifList}>
                {/* 1. Nhắc ôn tập buổi tối */}
                <View style={styles.notifRow}>
                  <View style={styles.notifTitleRow}>
                    <Feather name="moon" size={15} color="#475569" />
                    <Text style={styles.notifTitle}>{t('settings.eveningReminder', { time: questTimeDisplay })}</Text>
                  </View>
                  <Switch
                    value={notifSettings.eveningEnabled}
                    onValueChange={(v) => handleToggleNotif('eveningEnabled', v)}
                    trackColor={{ false: '#CBD5E1', true: '#818CF8' }}
                    thumbColor={notifSettings.eveningEnabled ? '#6366F1' : '#F1F5F9'}
                  />
                </View>

                {/* 2. Cứu Streak khẩn cấp */}
                <View style={styles.notifRow}>
                  <View style={styles.notifTitleRow}>
                    <Feather name="zap" size={15} color="#475569" />
                    <Text style={styles.notifTitle}>{t('settings.streakReminder')}</Text>
                  </View>
                  <Switch
                    value={notifSettings.streakEnabled}
                    onValueChange={(v) => handleToggleNotif('streakEnabled', v)}
                    trackColor={{ false: '#CBD5E1', true: '#818CF8' }}
                    thumbColor={notifSettings.streakEnabled ? '#6366F1' : '#F1F5F9'}
                  />
                </View>

                {/* 3. Khẩu ngữ buổi sáng */}
                <View style={[styles.notifRow, { borderBottomWidth: 0 }]}>
                  <View style={styles.notifTitleRow}>
                    <Feather name="sun" size={15} color="#475569" />
                    <Text style={styles.notifTitle}>{t('settings.morningReminder')}</Text>
                  </View>
                  <Switch
                    value={notifSettings.morningEnabled}
                    onValueChange={(v) => handleToggleNotif('morningEnabled', v)}
                    trackColor={{ false: '#CBD5E1', true: '#818CF8' }}
                    thumbColor={notifSettings.morningEnabled ? '#6366F1' : '#F1F5F9'}
                  />
                </View>
              </View>
            </View>


            {/* Tùy chọn: Quản lý Gemini API Keys & Hạn mức Quota */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.cardIconBox}>
                  <Feather name="key" size={18} color="#64748B" />
                </View>
                <View style={styles.cardInfo}>
                  <Text style={styles.cardTitle}>{t('settings.apiKeyListTitle')}</Text>
                </View>
              </View>

              {/* Danh sách các key đang có */}
              {activeKeys.length > 0 ? (
                <View style={styles.keyList}>
                  {activeKeys.map((k, idx) => {
                    const statusInfo = keyValidationMap[k] || { status: 'valid', message: t('settings.keySaved') };
                    const quota = quotaMap[k] || getKeyQuotaInfo(k);
                    const rpmRatio = quota.rpmRemaining / quota.rpmLimit;
                    const rpdRatio = quota.rpdRemaining / quota.rpdLimit;

                    return (
                      <View key={k + idx} style={styles.keyCard}>
                        {/* Dòng tiêu đề Key */}
                        <View style={styles.keyCardHeader}>
                          <View style={styles.keyBadge}>
                            <Text style={styles.keyBadgeText}>{t('settings.keyBadge', { index: idx + 1 })}</Text>
                          </View>
                          <Text style={styles.keyText} numberOfLines={1}>
                            {maskKey(k)}
                          </Text>

                          {/* Huy hiệu trạng thái nếu đang test hoặc lỗi */}
                          {statusInfo.status === 'testing' ? (
                            <View style={styles.statusPillTesting}>
                              <ActivityIndicator size="small" color="#64748B" />
                            </View>
                          ) : statusInfo.status === 'invalid' ? (
                            <Pressable
                              style={styles.statusPillInvalid}
                              onPress={() =>
                                Alert.alert(t('settings.keyErrorDetailTitle'), statusInfo.message || t('settings.keyInvalidFallback'))
                              }
                              hitSlop={6}
                            >
                              <Feather name="alert-circle" size={10} color="#DC2626" />
                              <Text style={styles.statusTextInvalid}>{t('settings.keyErrorBadge')}</Text>
                            </Pressable>
                          ) : null}

                          {/* Nút kiểm tra lại */}
                          <Pressable
                            style={styles.keyActionBtn}
                            onPress={() => handleTestKey(k)}
                            hitSlop={8}
                            disabled={statusInfo.status === 'testing'}
                          >
                            <Feather name="refresh-cw" size={12} color="#64748B" />
                          </Pressable>

                          {/* Nút xóa */}
                          <Pressable
                            style={styles.keyActionBtn}
                            onPress={() => handleDeleteKey(k)}
                            hitSlop={8}
                          >
                            <Feather name="trash-2" size={13} color="#94A3B8" />
                          </Pressable>
                        </View>

                        {/* Thanh năng lượng & Thời gian reset */}
                        <View style={styles.energyPanel}>
                          <View style={styles.energyRow}>
                            <Text style={styles.energyLabel} numberOfLines={1}>{t('settings.energyMinute')}</Text>
                            <View style={styles.energyTrack}>
                              <View
                                style={[
                                  styles.energyFill,
                                  {
                                    width: `${Math.max(4, Math.round(rpmRatio * 100))}%`,
                                    backgroundColor: getEnergyColor(rpmRatio),
                                  },
                                ]}
                              />
                            </View>
                          </View>

                          <View style={styles.energyRow}>
                            <Text style={styles.energyLabel} numberOfLines={1}>{t('settings.energyDay')}</Text>
                            <View style={styles.energyTrack}>
                              <View
                                style={[
                                  styles.energyFill,
                                  {
                                    width: `${Math.max(4, Math.round(rpdRatio * 100))}%`,
                                    backgroundColor: getEnergyColor(rpdRatio),
                                  },
                                ]}
                              />
                            </View>
                          </View>

                          <View style={styles.resetRow}>
                            <Feather name="clock" size={11} color="#64748B" />
                            <Text style={styles.resetText} numberOfLines={1}>
                              {formatResetTime(quota)}
                            </Text>
                          </View>
                        </View>
                      </View>
                    );
                  })}
                </View>
              ) : (
                <View style={styles.emptyKeyBox}>
                  <Text style={styles.emptyKeyText}>{t('settings.emptyKeys')}</Text>
                </View>
              )}

              {/* Form thêm key mới */}
              <View style={styles.inputContainer}>
                <View style={styles.inputWrap}>
                  <TextInput
                    style={styles.input}
                    value={keysInput}
                    onChangeText={setKeysInput}
                    placeholder={t('settings.keyInputPlaceholder')}
                    placeholderTextColor="#94A3B8"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>

                <Pressable
                  style={[
                    styles.saveBtn,
                    (!keysInput.trim() || isSaving) && styles.saveBtnDisabled,
                  ]}
                  onPress={handleAddKeys}
                  disabled={!keysInput.trim() || isSaving}
                >
                  {isSaving ? (
                    <>
                      <ActivityIndicator size="small" color="#FFFFFF" />
                      <Text style={styles.saveBtnText}>
                        {testingStatusText || t('settings.keyChecking')}
                      </Text>
                    </>
                  ) : (
                    <>
                      <Feather name="check-circle" size={16} color="#FFFFFF" />
                      <Text style={styles.saveBtnText}>{t('settings.checkAndAddKey')}</Text>
                    </>
                  )}
                </Pressable>
              </View>

              <Text style={styles.helperText}>
                {t('settings.byokHelperPrefix')}
                <Text style={styles.helperLink}>aistudio.google.com</Text>
                {t('settings.byokHelperMid')}
                <Text style={styles.helperLink}>SecureStore</Text>
                {t('settings.byokHelperSuffix')}
              </Text>
              {getLastSecureStoreError() ? (
                <Text style={[styles.helperText, { color: '#DC2626', marginTop: 4 }]}>
                  {t('settings.secureStorePrefix', { error: getLastSecureStoreError() || '' })}
                </Text>
              ) : null}
            </View>

            {/* Đường ống Âm thanh thuần Cloud & Tùy chọn Thử nghiệm 1 lệnh gọi */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.cardIconBox}>
                  <Feather name="cloud" size={18} color="#6366F1" />
                </View>
                <View style={styles.cardInfo}>
                  <Text style={styles.cardTitle}>{t('settings.cloudPipelineTitle')}</Text>
                  <Text style={styles.cardSub}>{t('settings.cloudPipelineSubtitle')}</Text>
                </View>
              </View>
              <View style={styles.notifRow}>
                <View style={{ flex: 1, marginRight: 10 }}>
                  <Text style={styles.notifTitle}>{t('settings.oneCallLabel')}</Text>
                  <Text style={styles.cardSubtitle}>{t('settings.oneCallSub')}</Text>
                </View>
                <Switch
                  value={audioOneCall}
                  onValueChange={handleToggleOneCall}
                  trackColor={{ false: '#E2E8F0', true: '#C7D2FE' }}
                  thumbColor={audioOneCall ? '#6366F1' : '#94A3B8'}
                />
              </View>
              <View style={[styles.notifRow, { borderBottomWidth: 0, paddingBottom: 0 }]}>
                <View style={{ flex: 1, marginRight: 10 }}>
                  <Text style={styles.notifTitle}>{t('settings.bgEnrichLabel')}</Text>
                  <Text style={styles.cardSubtitle}>{t('settings.bgEnrichSub')}</Text>
                </View>
                <Switch
                  value={bgEnrichment && !audioOneCall}
                  onValueChange={handleToggleBgEnrichment}
                  disabled={audioOneCall}
                  trackColor={{ false: '#E2E8F0', true: '#C7D2FE' }}
                  thumbColor={bgEnrichment && !audioOneCall ? '#6366F1' : '#94A3B8'}
                />
              </View>
            </View>

            {/* Quyền riêng tư & Điều khoản âm thanh đám mây */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.cardIconBox}>
                  <Feather name="shield" size={18} color="#4F46E5" />
                </View>
                <View style={styles.cardInfo}>
                  <Text style={styles.cardTitle}>
                    {t('settings.cloudAudioPrivacyTitle')}
                  </Text>
                  <Text style={styles.cardSub}>
                    {t('settings.cloudAudioPrivacyNote')}
                  </Text>
                </View>
              </View>
              <Pressable
                style={styles.diagBtn}
                onPress={openDisclosureReview}
              >
                <Text style={styles.diagBtnText}>{t('settings.cloudAudioDisclosureModalTitle')}</Text>
              </Pressable>
            </View>

            {/* Chẩn đoán bộ nhớ tạm (tối đa 50 sự kiện, không chứa API key/token/prompt) */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.cardIconBox}>
                  <Feather name="activity" size={18} color="#6366F1" />
                </View>
                <View style={styles.cardInfo}>
                  <Text style={styles.cardTitle}>
                    {t('settings.diagTitle', { max: MAX_DIAGNOSTIC_ENTRIES })}
                  </Text>
                  <Text style={styles.cardSub}>
                    {t('settings.diagSubtitle')}
                  </Text>
                </View>
              </View>
              <View style={styles.diagActionsRow}>
                <Pressable
                  style={styles.diagBtn}
                  onPress={() => setDiagnostics(getDiagnostics())}
                >
                  <Text style={styles.diagBtnText}>{t('settings.diagRefresh', { count: diagnostics.length })}</Text>
                </Pressable>
                <Pressable
                  style={styles.diagBtn}
                  onPress={handleCopyDiagnostics}
                >
                  <Text style={styles.diagBtnText}>{t('settings.diagCopy')}</Text>
                </Pressable>
                <Pressable
                  style={styles.diagBtnClear}
                  onPress={() => {
                    clearDiagnostics();
                    setDiagnostics([]);
                  }}
                >
                  <Text style={styles.diagBtnClearText}>{t('settings.diagClear')}</Text>
                </Pressable>
              </View>
              {diagnostics.length === 0 ? (
                <Text style={styles.cardSub}>{t('settings.diagEmpty')}</Text>
              ) : (
                diagnostics.slice(-5).reverse().map((d, idx) => (
                  <View key={`${d.timestamp}_${idx}`} style={styles.diagRow}>
                    <Text style={styles.diagRowText}>
                      {`${d.task ? `[${d.task}] ` : ''}${d.model} · HTTP ${d.status ?? '-'} · ${d.latencyMs}ms · attempts:${d.httpAttemptCount} · retry:${d.retryCount}${d.cacheHit ? ' · cache' : ''}${d.sttSource ? ` · stt:${d.sttSource}` : ''}${d.audioDurationMs ? ` · audio:${d.audioDurationMs}ms` : ''}`}
                    </Text>
                    {(d.errorCategory || (d.guardrailWarnings && d.guardrailWarnings.length > 0)) ? (
                      <Text style={styles.diagWarnText}>
                        {[d.errorCategory, ...(d.guardrailWarnings || [])].filter(Boolean).join(', ')}
                      </Text>
                    ) : null}
                  </View>
                ))
              )}
            </View>

            <View style={{ height: 24 }} />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
      </Modal>
      <CloudAudioDisclosureModal
        visible={disclosureVisible}
        onAccept={acceptDisclosure}
        onCancel={cancelDisclosure}
      />
    </>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 20,
    paddingHorizontal: 20,
    maxHeight: '85%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    marginTop: 14,
  },
  card: {
    backgroundColor: '#F8FAFC',
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cardIconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardInfo: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  cardSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
    lineHeight: 16,
  },
  keyList: {
    marginTop: 12,
    gap: 10,
  },
  keyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  keyCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  keyBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  keyBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  keyText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
    letterSpacing: 0.2,
  },
  keyActionBtn: {
    padding: 6,
    borderRadius: 6,
  },
  statusPillInvalid: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  statusTextInvalid: {
    fontSize: 10,
    fontWeight: '700',
    color: '#DC2626',
  },
  statusPillTesting: {
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  energyPanel: {
    backgroundColor: '#FAFAFA',
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 8,
    gap: 6,
  },
  energyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  energyLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    width: 42,
  },
  energyTrack: {
    flex: 1,
    height: 6,
    backgroundColor: '#E2E8F0',
    borderRadius: 3,
    overflow: 'hidden',
  },
  energyFill: {
    height: '100%',
    borderRadius: 3,
  },
  resetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  resetText: {
    flex: 1,
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  emptyKeyBox: {
    marginTop: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  emptyKeyText: {
    fontSize: 13,
    color: '#94A3B8',
    fontStyle: 'italic',
  },
  inputContainer: {
    marginTop: 12,
    gap: 10,
  },
  inputWrap: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 6,
  },
  input: {
    fontSize: 13,
    color: '#0F172A',
    padding: 0,
    minHeight: 28,
  },
  charCountText: {
    alignSelf: 'flex-end',
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 4,
    fontWeight: '500',
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#6366F1',
    borderRadius: 12,
    paddingVertical: 12,
    gap: 8,
  },
  saveBtnDisabled: {
    opacity: 0.5,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  helperText: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 18,
    marginTop: 12,
  },
  helperLink: {
    color: '#6366F1',
    fontWeight: '700',
  },
  notifList: {
    marginTop: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  notifRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 12,
  },
  notifTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  notifTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  cardSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  diagActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  diagBtn: {
    flex: 1,
    backgroundColor: '#EEF2FF',
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: 'center',
  },
  diagBtnText: {
    color: '#4338CA',
    fontSize: 12,
    fontWeight: '700',
  },
  diagBtnClear: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: 'center',
  },
  diagBtnClearText: {
    color: '#475569',
    fontSize: 12,
    fontWeight: '700',
  },
  diagRow: {
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  diagRowText: {
    fontSize: 11.5,
    color: '#1E293B',
    fontWeight: '600',
  },
  diagWarnText: {
    fontSize: 11,
    color: '#D97706',
    marginTop: 2,
  },
  langRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  langOptionBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  langOptionBtnActive: {
    borderColor: '#6366F1',
    backgroundColor: '#EEF2FF',
  },
  langOptionBtnDisabled: {
    opacity: 0.65,
  },
  langOptionText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
  },
  langOptionTextActive: {
    color: '#4338CA',
  },
});
