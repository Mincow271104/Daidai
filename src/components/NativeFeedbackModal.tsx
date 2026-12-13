import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  TextInput,
  ActivityIndicator,
  Alert,
  ScrollView,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as FileSystem from 'expo-file-system/legacy';
import { createAudioPlayer } from 'expo-audio';
import { useRecorder } from '../hooks/useRecorder';
import { cleanupTransientAudioFile } from '../utils/recorderLifecycle';
import { transcribeSpeech } from '../services/api';
import { insertPhraseCorrection } from '../database/repository';
import { speakChinese } from '../utils/speak';
import { useTranslation } from '../i18n';
import { CloudAudioDisclosureModal } from './CloudAudioDisclosureModal';
import { useCloudAudioDisclosure } from '../hooks/useCloudAudioDisclosure';
import { sanitizeErrorForLog } from '../services/diagnostics';

interface NativeFeedbackModalProps {
  visible: boolean;
  onClose: () => void;
  originalPhrase: string;
  fieldKey?: string;
  onSaved?: () => void;
}

export function NativeFeedbackModal({
  visible,
  onClose,
  originalPhrase,
  fieldKey,
  onSaved,
}: NativeFeedbackModalProps) {
  const { appLanguage, t } = useTranslation();
  const {
    ensureCloudAudioDisclosure,
    disclosureVisible,
    acceptDisclosure,
    cancelDisclosure,
  } = useCloudAudioDisclosure();
  const reasons = [
    t('components.nativeFeedbackReason1'),
    t('components.nativeFeedbackReason2'),
    t('components.nativeFeedbackReason3'),
    t('components.nativeFeedbackReason4'),
  ];
  const [nativeSample, setNativeSample] = useState('');
  const [selectedReason, setSelectedReason] = useState(reasons[0]);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [recordedAudioUri, setRecordedAudioUri] = useState<string | null>(null);

  const recorder = useRecorder({
    onError: ({ code, message }) => {
      if (code !== 'REC_PERMISSION_DENIED') {
        Alert.alert(t('common.error'), message);
      }
    },
  });

  useEffect(() => {
    if (visible) {
      setNativeSample('');
      setSelectedReason(reasons[0]);
      setIsTranscribing(false);
      setRecordedAudioUri(null);
    } else if (recorder.isRecording) {
      void recorder.cancelRecording();
    }
  }, [visible]);

  // ─── Ghi âm giọng mẫu của người Đài ──────────────────────────────

  const handleToggleRecord = async () => {
    if (recorder.isRecording) {
      // Dừng ghi âm và nhận diện
      setIsTranscribing(true);
      try {
        const res = await recorder.stopRecording();
        if (res.errorCode || !res.uri) {
          Alert.alert(t('common.error'), res.errorMessage || t('services.recorderStopFailed'));
          return;
        }
        if (res.durationMs < 500) {
          await cleanupTransientAudioFile(res.uri, undefined, FileSystem.cacheDirectory);
          Alert.alert(t('common.notice'), t('services.recorderTooShort'));
          return;
        }
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

        let persistentUri = res.uri;
        if (FileSystem.documentDirectory) {
          const destUri = `${FileSystem.documentDirectory}native_feedback_${Date.now()}.m4a`;
          try {
            await FileSystem.copyAsync({ from: res.uri, to: destUri });
            persistentUri = destUri;
            await cleanupTransientAudioFile(res.uri, undefined, FileSystem.cacheDirectory);
          } catch {
            // Keep original URI if copy fails
          }
        }
        setRecordedAudioUri(persistentUri);
        // Nhận diện giọng nói qua Gemini Cloud STT
        const tx = await transcribeSpeech(persistentUri, 'zh', fieldKey, res.durationMs, appLanguage);
        if (tx && tx.text) {
          setNativeSample(tx.text.trim());
        } else {
          Alert.alert(t('common.notice'), t('components.speakEmptySpeech'));
        }
      } catch (err: any) {
        console.warn('stopRecording error:', sanitizeErrorForLog(err));
        Alert.alert(t('common.error'), err?.message || t('components.speakAudioProcessError'));
      } finally {
        setIsTranscribing(false);
      }
    } else {
      if (!(await ensureCloudAudioDisclosure())) return;
      // Bắt đầu ghi âm
      setRecordedAudioUri(null);
      await recorder.startRecording();
    }
  };

  const playRecordedAudio = () => {
    if (!recordedAudioUri) return;
    try {
      const player = createAudioPlayer(recordedAudioUri);
      player.play();
    } catch {
      // fallback phát âm bằng giọng đọc
      if (nativeSample) speakChinese(nativeSample);
    }
  };

  // ─── Lưu vào kho luật & phản hồi của người bản xứ ────────────────

  const handleSaveCorrection = async () => {
    const trimmedSample = nativeSample.trim();
    if (!trimmedSample) {
      Alert.alert(t('common.notice'), t('components.nativeFeedbackEmptySample'));
      return;
    }

    try {
      await insertPhraseCorrection({
        original_phrase: originalPhrase.trim(),
        native_sample: trimmedSample,
        audio_uri: recordedAudioUri || undefined,
        reason: selectedReason,
        field_key: fieldKey,
      });

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        t('components.nativeFeedbackSavedTitle'),
        t('components.nativeFeedbackSavedMsg')
      );
      onSaved?.();
      onClose();
    } catch (err: any) {
      Alert.alert(t('common.error'), err.message || t('components.nativeFeedbackSaveFail'));
    }
  };

  return (
    <>
      <Modal visible={visible && !disclosureVisible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTitleRow}>
              <Feather name="flag" size={18} color="#EF4444" />
              <Text style={styles.headerTitle}>{t('components.nativeFeedbackTitle')}</Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10}>
              <Feather name="x" size={20} color="#64748B" />
            </Pressable>
          </View>

          <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
            {/* Câu bị chê */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>{t('components.nativeFeedbackCurrentSection')}</Text>
              <View style={styles.originalBox}>
                <Text style={styles.originalText}>{originalPhrase}</Text>
                <Pressable
                  style={styles.speakerBtn}
                  onPress={() => speakChinese(originalPhrase)}
                  hitSlop={6}
                >
                  <Feather name="volume-2" size={15} color="#64748B" />
                </Pressable>
              </View>
            </View>

            {/* Lý do nhận xét */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>{t('components.nativeFeedbackReasonSection')}</Text>
              <View style={styles.reasonsList}>
                {reasons.map((r, i) => {
                  const isSel = selectedReason === r;
                  return (
                    <Pressable
                      key={i}
                      style={[styles.reasonChip, isSel && styles.reasonChipActive]}
                      onPress={() => setSelectedReason(r)}
                    >
                      <Text style={[styles.reasonChipText, isSel && styles.reasonChipTextActive]}>
                        {r}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Đoạn mẫu của người Đài */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>{t('components.nativeFeedbackSampleSection')}</Text>
              <TextInput
                style={styles.sampleInput}
                value={nativeSample}
                onChangeText={setNativeSample}
                placeholder={t('components.nativeFeedbackSamplePlaceholder')}
                placeholderTextColor="#94A3B8"
                multiline
                numberOfLines={3}
              />
            </View>

            {/* Ghi âm giọng mẫu */}
            <View style={styles.voiceSection}>
              <Text style={styles.voiceSectionLabel}>{t('components.nativeFeedbackVoiceSection')}</Text>
              <View style={styles.voiceActionRow}>
                <Pressable
                  style={[styles.recordBtn, recorder.isRecording && styles.recordBtnActive]}
                  onPress={handleToggleRecord}
                >
                  <Feather
                    name={recorder.isRecording ? 'square' : 'mic'}
                    size={16}
                    color="#FFFFFF"
                  />
                  <Text style={styles.recordBtnText}>
                    {recorder.isRecording
                      ? t('components.nativeFeedbackStopRec', { seconds: recorder.duration })
                      : t('components.nativeFeedbackStartRec')}
                  </Text>
                </Pressable>

                {recordedAudioUri && !recorder.isRecording && (
                  <Pressable
                    style={styles.playBtn}
                    onPress={playRecordedAudio}
                  >
                    <Feather
                      name="volume-2"
                      size={15}
                      color="#6366F1"
                    />
                    <Text style={styles.playBtnText}>{t('components.nativeFeedbackPlayBack')}</Text>
                  </Pressable>
                )}
              </View>

              {isTranscribing && (
                <View style={styles.transcribingRow}>
                  <ActivityIndicator size="small" color="#6366F1" />
                  <Text style={styles.transcribingText}>{t('components.nativeFeedbackTranscribing')}</Text>
                </View>
              )}
            </View>

            {/* Nút lưu */}
            <Pressable style={styles.saveSubmitBtn} onPress={handleSaveCorrection}>
              <Feather name="check" size={16} color="#FFFFFF" />
              <Text style={styles.saveSubmitBtnText}>{t('components.nativeFeedbackSubmitBtn')}</Text>
            </Pressable>

            <View style={{ height: 30 }} />
          </ScrollView>
        </View>
      </View>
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
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 16,
    paddingHorizontal: 16,
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    color: '#0F172A',
    fontSize: 16,
    fontWeight: '800',
  },
  body: {
    marginTop: 12,
  },
  section: {
    marginBottom: 16,
  },
  sectionLabel: {
    color: '#64748B',
    fontSize: 11,
    fontWeight: '800',
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  originalBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FEF2F2',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  originalText: {
    color: '#991B1B',
    fontSize: 15,
    fontWeight: '700',
    flex: 1,
    paddingRight: 8,
  },
  speakerBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
  },
  reasonsList: {
    gap: 8,
  },
  reasonChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  reasonChipActive: {
    backgroundColor: '#EEF2FF',
    borderColor: '#6366F1',
  },
  reasonChipText: {
    color: '#475569',
    fontSize: 12,
    fontWeight: '600',
  },
  reasonChipTextActive: {
    color: '#6366F1',
    fontWeight: '700',
  },
  sampleInput: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 12,
    fontSize: 15,
    color: '#0F172A',
    lineHeight: 22,
    minHeight: 70,
    textAlignVertical: 'top',
  },
  voiceSection: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 20,
  },
  voiceSectionLabel: {
    color: '#64748B',
    fontSize: 11,
    fontWeight: '800',
    marginBottom: 10,
  },
  voiceActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  recordBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#6366F1',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  recordBtnActive: {
    backgroundColor: '#DC2626',
  },
  recordBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  playBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  playBtnText: {
    color: '#6366F1',
    fontSize: 13,
    fontWeight: '700',
  },
  transcribingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  transcribingText: {
    color: '#6366F1',
    fontSize: 12,
    fontStyle: 'italic',
  },
  saveSubmitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#10B981',
    borderRadius: 14,
    paddingVertical: 14,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  saveSubmitBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
});
