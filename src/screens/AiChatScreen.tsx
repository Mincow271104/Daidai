import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  Pressable,
  ActivityIndicator,
  Modal,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { cleanupTransientAudioFile } from '../utils/recorderLifecycle';
import { RecorderStopResult } from '../utils/recorderController';
import { rankAiChatFeedbacks } from '../services/feedbackRelevance';
import {
  AiChatSession,
  AiChatMessage,
  AiChatFeedback,
  AiChatMetadata,
} from '../types';
import {
  getAiChatSessions,
  createAiChatSession,
  deleteAiChatSession,
  getAiChatMessages,
  insertAiChatMessage,
  updateAiChatMessageFeedback,
  insertAiChatFeedback,
  getRecentAiChatFeedbacks,
  insertVocabulary,
  termExists,
  updateAiChatSessionTitle,
  getSetting,
  setSetting,
} from '../database/repository';
import {
  resolvePartialReasoningNoticeKey,
  sendAiChatMessage,
  transcribeSpeech,
} from '../services/api';
import { useRecorder } from '../hooks/useRecorder';
import { speakChinese } from '../utils/speak';
import { getPhraseBadgeInfo, extractValidPhraseRole } from '../utils/aiChatUi';
import { ensureOnline } from '../services/network';
import { ClickableSentence } from '../components/ClickableSentence';
import { WordContextModal } from '../components/WordContextModal';
import { useScrollLockStore } from '../store/scrollLockStore';
import { useFieldStore } from '../store/fieldStore';
import { useVocabularyStore } from '../store/vocabularyStore';
import { formatDateTime, useTranslation } from '../i18n';
import { getRuntimeAppLanguage } from '../i18n/runtime';
import { CloudAudioDisclosureModal } from '../components/CloudAudioDisclosureModal';
import { useCloudAudioDisclosure } from '../hooks/useCloudAudioDisclosure';
import { sanitizeErrorForLog } from '../services/diagnostics';

export function AiChatScreen() {
  const { appLanguage, t } = useTranslation();
  const {
    ensureCloudAudioDisclosure,
    disclosureVisible,
    acceptDisclosure,
    cancelDisclosure,
  } = useCloudAudioDisclosure();
  const activeField = useFieldStore((s) => s.field);
  const [sessions, setSessions] = useState<AiChatSession[]>([]);
  const [currentSession, setCurrentSession] = useState<AiChatSession | null>(null);
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [historyModalVisible, setHistoryModalVisible] = useState(false);

  // 2 chế độ: Flash (nhanh, 1024 tokens) & Reasoning (suy nghĩ & tự phản biện sửa lỗi, 3000 tokens)
  const [aiChatMode, setAiChatMode] = useState<'flash' | 'reasoning'>('flash');

  // Tra từ / cụm từ theo ngữ cảnh khi kéo hoặc chạm vào câu tiếng Trung
  const [selectedWord, setSelectedWord] = useState<string | null>(null);
  const [selectedSentence, setSelectedSentence] = useState<string>('');
  const isScrollLocked = useScrollLockStore((state) => state.isScrollLocked);

  // Trạng thái thu gọn/mở rộng các mục của Reasoning (thought, variations, vocab, culture)
  const [expandedSections, setExpandedSections] = useState<
    Record<string, { thought?: boolean; variations?: boolean; vocab?: boolean; culture?: boolean }>
  >({});

  const toggleSection = (
    msgId: string,
    section: 'thought' | 'variations' | 'vocab' | 'culture'
  ) => {
    Haptics.selectionAsync();
    setExpandedSections((prev) => {
      const current = prev[msgId] || {};
      return {
        ...prev,
        [msgId]: {
          ...current,
          [section]: !current[section],
        },
      };
    });
  };

  const toggleAllSections = (msgId: string, expand: boolean) => {
    Haptics.selectionAsync();
    setExpandedSections((prev) => ({
      ...prev,
      [msgId]: {
        thought: expand,
        variations: expand,
        vocab: expand,
        culture: expand,
      },
    }));
  };

  // Modal đóng góp ý kiến / sửa lỗi (Feedback)
  const [feedbackModalVisible, setFeedbackModalVisible] = useState(false);
  const [feedbackTargetMessage, setFeedbackTargetMessage] = useState<AiChatMessage | null>(null);
  const [userCorrectionText, setUserCorrectionText] = useState('');
  const [userReasonText, setUserReasonText] = useState('');

  // Thông báo nhỏ khi lưu từ vựng
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flatListRef = useRef<FlatList<AiChatMessage>>(null);
  const activeSessionIdRef = useRef<string | null>(null);
  const skipNextLoadSessionIdRef = useRef<string | null>(null);
  const activeChatAbortRef = useRef<AbortController | null>(null);
  const chatRequestIdRef = useRef<number>(0);
  const mountedRef = useRef<boolean>(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      chatRequestIdRef.current += 1;
      activeChatAbortRef.current?.abort();
      activeChatAbortRef.current = null;
    };
  }, []);

  // Voice recording qua useRecorder
  const [isTranscribing, setIsTranscribing] = useState(false);
  const handleRecorderOutcome = async (res: RecorderStopResult) => {
    if (res.stopReason === 'cancel' || res.stopReason === 'unmount') {
      return;
    }
    if (res.errorCode || !res.uri) {
      showToast(res.errorMessage || t('services.recorderStopFailed'));
      return;
    }
    if (res.durationMs < 500) {
      await cleanupTransientAudioFile(res.uri);
      showToast(t('services.recorderTooShort'));
      return;
    }
    await handleVoiceTranscribe(res.uri, res.durationMs);
  };

  const recorder = useRecorder({
    autoStopOnSilence: true,
    silenceTimeoutMs: 1600,
    onAutoStop: async (res) => {
      await handleRecorderOutcome(res);
    },
    onError: ({ message }) => {
      showToast(message);
    },
  });

  const showToast = useCallback((msg: string) => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }
    setToastMessage(msg);
    toastTimeoutRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 2500);
  }, []);

  const loadSessions = useCallback(async () => {
    try {
      const list = await getAiChatSessions(5);
      setSessions(list);
      if (list.length > 0) {
        setCurrentSession((prev) => prev ?? list[0]);
      }
    } catch (e) {
      console.warn('loadSessions error:', sanitizeErrorForLog(e));
    }
  }, []);

  const loadMessages = useCallback(async (sessionId: string) => {
    try {
      const msgs = await getAiChatMessages(sessionId);
      if (activeSessionIdRef.current === sessionId) {
        setMessages(msgs);
      }
    } catch (e) {
      console.warn('loadMessages error:', sanitizeErrorForLog(e));
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  useEffect(() => {
    activeSessionIdRef.current = currentSession?.id ?? null;
    if (currentSession) {
      if (skipNextLoadSessionIdRef.current === currentSession.id) {
        skipNextLoadSessionIdRef.current = null;
        return;
      }
      loadMessages(currentSession.id);
    } else {
      setMessages([]);
    }
  }, [currentSession, loadMessages]);

  // Khôi phục nấc gạt chế độ đã lưu
  useEffect(() => {
    getSetting('ai_chat_mode')
      .then((val) => {
        if (val === 'reasoning' || val === 'flash') {
          setAiChatMode(val);
        }
      })
      .catch(() => {});
  }, []);

  const handleToggleMode = (mode: 'flash' | 'reasoning') => {
    if (aiChatMode === mode) return;
    Haptics.selectionAsync();
    setAiChatMode(mode);
    setSetting('ai_chat_mode', mode).catch(() => {});
  };

  const cancelInFlightChat = useCallback(() => {
    chatRequestIdRef.current += 1;
    activeChatAbortRef.current?.abort();
    activeChatAbortRef.current = null;
    setIsProcessing(false);
  }, []);

  const handleStartNewSession = async () => {
    Haptics.selectionAsync();
    cancelInFlightChat();
    try {
      const newSess = await createAiChatSession(t('aiChat.newSessionTitle'));
      setCurrentSession(newSess);
      setMessages([]);
      await loadSessions();
      setHistoryModalVisible(false);
    } catch (e) {
      console.warn('handleStartNewSession error:', sanitizeErrorForLog(e));
    }
  };

  const handleSelectSession = (sess: AiChatSession) => {
    Haptics.selectionAsync();
    if (currentSession?.id !== sess.id) {
      cancelInFlightChat();
    }
    setCurrentSession(sess);
    setHistoryModalVisible(false);
  };

  const handleDeleteSession = async (sessId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      if (currentSession?.id === sessId) {
        cancelInFlightChat();
      }
      await deleteAiChatSession(sessId);
      const remaining = sessions.filter((s) => s.id !== sessId);
      setSessions(remaining);
      if (currentSession?.id === sessId) {
        setCurrentSession(remaining.length > 0 ? remaining[0] : null);
      }
    } catch (e) {
      console.warn('handleDeleteSession error:', sanitizeErrorForLog(e));
    }
  };

  const handleVoiceTranscribe = async (audioUri: string, durationMs?: number) => {
    const requestLang = getRuntimeAppLanguage();
    setIsTranscribing(true);
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const res = await transcribeSpeech(
        audioUri,
        requestLang === 'en' ? undefined : 'vi',
        undefined,
        durationMs,
        requestLang
      );
      const text = res?.text?.trim() || '';
      if (text) {
        setInputText((prev) => (prev ? `${prev} ${text}` : text));
      } else {
        showToast(t('components.speakEmptySpeech'));
      }
    } catch (e: any) {
      console.warn('Transcribe error:', sanitizeErrorForLog(e));
      showToast(e?.message || t('services.recorderSttUnavailable'));
    } finally {
      setIsTranscribing(false);
      await cleanupTransientAudioFile(audioUri);
    }
  };

  const toggleRecording = async () => {
    if (recorder.isRecording) {
      const res = await recorder.stopRecording();
      await handleRecorderOutcome(res);
    } else {
      if (!(await ensureCloudAudioDisclosure())) return;
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const ok = await recorder.startRecording();
      if (!ok && recorder.lastError) {
        showToast(recorder.lastError);
      }
    }
  };

  const handleSendMessage = async () => {
    const text = inputText.trim();
    if (!text || isProcessing) return;

    const requestLang = getRuntimeAppLanguage();
    const online = await ensureOnline(t('aiChat.sendFeature'));
    if (!online) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    activeChatAbortRef.current?.abort();
    const chatController = new AbortController();
    activeChatAbortRef.current = chatController;
    const reqId = ++chatRequestIdRef.current;

    setInputText('');
    setIsProcessing(true);

    try {
      let session = currentSession;
      let isFirstMessageInSession = false;

      // Nếu chưa có phiên làm việc thì tạo phiên mới
      if (!session) {
        const title = text.slice(0, 30);
        session = await createAiChatSession(title);
        activeSessionIdRef.current = session.id;
        skipNextLoadSessionIdRef.current = session.id;
        setCurrentSession(session);
        isFirstMessageInSession = true;
      } else if (
        (session.title === 'Hội thoại mới' ||
          session.title === 'New Conversation' ||
          session.title === t('aiChat.newSessionTitle')) &&
        messages.length === 0
      ) {
        const newTitle = text.slice(0, 30);
        await updateAiChatSessionTitle(session.id, newTitle);
        session.title = newTitle;
      }

      if (chatRequestIdRef.current !== reqId || chatController.signal.aborted) {
        return;
      }

      const targetSessionId = session.id;

      // Lưu tin nhắn của người dùng
      const userMsg = await insertAiChatMessage({
        session_id: targetSessionId,
        role: 'user',
        content: text,
      });

      if (
        activeSessionIdRef.current === targetSessionId &&
        chatRequestIdRef.current === reqId &&
        mountedRef.current
      ) {
        setMessages((prev) => [...prev, userMsg]);
      }

      // Chuẩn bị rolling history (tối đa 4 tin nhắn gần nhất trước câu này)
      const rollingHistory = messages.slice(-4).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      // Lấy các feedback sửa lỗi liên quan nhất từ kho ứng dụng (tối đa 4 mục phù hợp)
      const feedbackPool = await getRecentAiChatFeedbacks(30);
      const relevantFeedbacks = rankAiChatFeedbacks(text, feedbackPool, 4);

      if (chatRequestIdRef.current !== reqId || chatController.signal.aborted) {
        return;
      }

      // Gọi API Gemini (Flash hoặc Reasoning) với AbortSignal theo phiên
      const reply = await sendAiChatMessage(
        text,
        rollingHistory,
        relevantFeedbacks,
        aiChatMode,
        requestLang,
        { signal: chatController.signal }
      );

      if (chatRequestIdRef.current !== reqId || chatController.signal.aborted) {
        return;
      }

      const validPhraseRole = extractValidPhraseRole(reply, reply.metadata);

      // Lưu câu trả lời của trợ lý
      const botMsg = await insertAiChatMessage({
        session_id: targetSessionId,
        role: 'assistant',
        content: reply.content || '...',
        tw: reply.tw,
        pinyin: reply.pinyin,
        vi: reply.vi,
        explanation: reply.explanation,
        phrase_role: validPhraseRole ?? undefined,
        metadata: reply.metadata,
      });

      if (
        activeSessionIdRef.current === targetSessionId &&
        chatRequestIdRef.current === reqId &&
        mountedRef.current
      ) {
        setMessages((prev) => [...prev, botMsg]);
      }
      await loadSessions();

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err: any) {
      if (
        err?.code === 'REQUEST_ABORTED' ||
        chatController.signal.aborted ||
        chatRequestIdRef.current !== reqId
      ) {
        return;
      }
      Alert.alert(t('common.error'), err.message || t('aiChat.replyError'));
    } finally {
      if (activeChatAbortRef.current === chatController) {
        activeChatAbortRef.current = null;
      }
      if (chatRequestIdRef.current === reqId && mountedRef.current) {
        setIsProcessing(false);
      }
    }
  };

  const handlePositiveFeedback = async (msg: AiChatMessage) => {
    Haptics.selectionAsync();
    try {
      const nextFeedback = msg.feedback === 1 ? 0 : 1;
      await updateAiChatMessageFeedback(msg.id, nextFeedback);
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, feedback: nextFeedback } : m))
      );
      if (nextFeedback === 1) {
        showToast(t('aiChat.positiveToast'));
      }
    } catch (e) {
      console.warn('Feedback error:', sanitizeErrorForLog(e));
    }
  };

  const handleOpenNegativeFeedback = (msg: AiChatMessage) => {
    Haptics.selectionAsync();
    setFeedbackTargetMessage(msg);
    setUserCorrectionText('');
    setUserReasonText('');
    setFeedbackModalVisible(true);
  };

  const handleSubmitNegativeFeedback = async () => {
    if (!feedbackTargetMessage) return;
    const correction = userCorrectionText.trim();
    if (!correction) {
      Alert.alert(t('common.notice'), t('aiChat.emptyCorrectionMsg'));
      return;
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    try {
      // Tìm câu hỏi tương ứng của người dùng
      const msgIdx = messages.findIndex((m) => m.id === feedbackTargetMessage.id);
      let originalQuery = '';
      if (msgIdx > 0 && messages[msgIdx - 1].role === 'user') {
        originalQuery = messages[msgIdx - 1].content;
      }

      await insertAiChatFeedback({
        message_id: feedbackTargetMessage.id,
        original_query: originalQuery || feedbackTargetMessage.content,
        bot_response: feedbackTargetMessage.tw
          ? `${feedbackTargetMessage.tw} (${feedbackTargetMessage.content})`
          : feedbackTargetMessage.content,
        user_correction: correction,
        reason: userReasonText.trim() || undefined,
      });

      await updateAiChatMessageFeedback(feedbackTargetMessage.id, -1, correction);

      setMessages((prev) =>
        prev.map((m) =>
          m.id === feedbackTargetMessage.id
            ? { ...m, feedback: -1, feedback_note: correction }
            : m
        )
      );

      setFeedbackModalVisible(false);
      setFeedbackTargetMessage(null);
      showToast(t('aiChat.feedbackSavedToast'));
    } catch (e) {
      console.warn('Submit feedback error:', sanitizeErrorForLog(e));
    }
  };

  const handleSaveToVocab = async (msg: AiChatMessage) => {
    const tw = msg.tw?.trim();
    if (!tw) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    try {
      const kind: 'term' | 'sentence' =
        tw.length <= 4 && !/[，。！？,?!]/.test(tw) ? 'term' : 'sentence';
      let metaEn = msg.en?.trim() || '';
      if (!metaEn && msg.metadata) {
        try {
          const parsedMeta = JSON.parse(msg.metadata);
          if (typeof parsedMeta?.en === 'string') metaEn = parsedMeta.en.trim();
        } catch {}
      }
      const originalTerm =
        appLanguage === 'en'
          ? metaEn || tw
          : msg.vi?.trim() || metaEn || tw;

      const exists = await termExists(originalTerm, kind, tw, 'communication');
      if (exists) {
        showToast(t('aiChat.alreadyInVocabToast'));
        return;
      }

      await insertVocabulary({
        original_term: originalTerm,
        tw_term: tw,
        tw_traditional: tw,
        pinyin: msg.pinyin || '',
        vi: msg.vi?.trim() || undefined,
        category: activeField || 'general',
        scope: 'communication',
        kind,
        topic: 'other',
        context_sentence: tw,
        context_note: msg.explanation || undefined,
        source: 'ai_chat',
      });
      useVocabularyStore.getState().loadVocabulary().catch(() => {});
      useVocabularyStore.getState().loadStats().catch(() => {});
      showToast(t('aiChat.savedToVocabToast'));
    } catch (e) {
      console.warn('Save to vocab error:', sanitizeErrorForLog(e));
    }
  };

  const renderMessageItem = ({ item }: { item: AiChatMessage }) => {
    const isUser = item.role === 'user';

    if (isUser) {
      return (
        <View style={styles.userMessageRow}>
          <View style={styles.userBubble}>
            <Text style={styles.userMessageText}>{item.content}</Text>
          </View>
        </View>
      );
    }

    let metadataObj: AiChatMetadata | null = null;
    if (item.metadata) {
      try {
        metadataObj = JSON.parse(item.metadata);
      } catch {}
    }

    const msgSections = expandedSections[item.id] || {};
    const isThoughtExpanded = !!msgSections.thought;
    const isVariationsExpanded = !!msgSections.variations;
    const isVocabExpanded = !!msgSections.vocab;
    const isCultureExpanded = !!msgSections.culture;

    const hasVariations = !!metadataObj?.variations && Array.isArray(metadataObj.variations) && metadataObj.variations.length > 0;
    const hasVocab = !!metadataObj?.key_words && Array.isArray(metadataObj.key_words) && metadataObj.key_words.length > 0;
    const hasCulture = !!metadataObj?.cultural_insight && typeof metadataObj.cultural_insight === 'string' && metadataObj.cultural_insight.trim().length > 0;
    const hasThought = !!metadataObj?.thought_summary && typeof metadataObj.thought_summary === 'string' && metadataObj.thought_summary.trim().length > 0;
    const hasTw = !!item.tw && item.tw.trim().length > 0;
    const hasAnyCollapsible = hasVariations || hasVocab || hasCulture;
    const isAllExpanded =
      (!hasVariations || isVariationsExpanded) &&
      (!hasVocab || isVocabExpanded) &&
      (!hasCulture || isCultureExpanded);

    return (
      <View style={styles.botMessageRow}>
        <View style={styles.botBubble}>
          {/* Nội dung hội thoại / giải thích của bot */}
          <Text style={styles.botMessageText}>{item.content}</Text>
          {(metadataObj as any)?.partial_reasoning ? (
            <Text style={{ fontSize: 11, color: '#64748B', marginTop: 4, fontStyle: 'italic' }}>
              {t(resolvePartialReasoningNoticeKey((metadataObj as any)?.pass2_fallback_reason))}
            </Text>
          ) : null}

          {/* Thanh quá trình suy luận & phản biện ngầm (Reasoning Thought Accordion) */}
          {hasThought && (
            <View style={styles.thoughtWrap}>
              <Pressable
                style={styles.thoughtHeader}
                onPress={() => toggleSection(item.id, 'thought')}
                hitSlop={6}
              >
                <View style={styles.thoughtHeaderLeft}>
                  <Feather name="cpu" size={12} color="#6366F1" />
                  <Text style={styles.thoughtHeaderText}>{t('aiChat.thoughtTitle')}</Text>
                </View>
                <Feather
                  name={isThoughtExpanded ? 'chevron-up' : 'chevron-down'}
                  size={14}
                  color="#64748B"
                />
              </Pressable>
              {isThoughtExpanded && (
                <View style={styles.thoughtBody}>
                  <Text style={styles.thoughtBodyText}>{metadataObj!.thought_summary}</Text>
                </View>
              )}
            </View>
          )}

          {/* Card từ vựng / câu mẫu Phồn thể Đài Loan nếu có */}
          {hasTw && (() => {
            const badgeInfo = getPhraseBadgeInfo(item, metadataObj, appLanguage);
            const badgeStyle = (styles as any)[badgeInfo.badgeStyleKey] || styles.phraseBadge;
            const textStyle = (styles as any)[badgeInfo.textStyleKey] || styles.phraseBadgeText;

            const enMeaning = (item.en || metadataObj?.en || '').trim();
            const viMeaning = (item.vi || '').trim();
            const displayGloss =
              appLanguage === 'en'
                ? enMeaning || (viMeaning ? t('common.viGlossInline', { vi: viMeaning }) : '')
                : viMeaning || enMeaning;

            const isExplanationDuplicate =
              !item.explanation ||
              item.explanation.trim() === item.content.trim() ||
              item.explanation.trim() === item.vi?.trim() ||
              (!!enMeaning && item.explanation.trim() === enMeaning);

            return (
              <View style={styles.phraseCard}>
                <View style={styles.phraseCardHeader}>
                  <View style={[styles.phraseBadge, badgeStyle]}>
                    <Text style={[styles.phraseBadgeText, textStyle]}>
                      {badgeInfo.label}
                    </Text>
                  </View>

                  <View style={styles.phraseActions}>
                    <Pressable
                      style={styles.iconBtn}
                      onPress={() => speakChinese(item.tw!)}
                      hitSlop={8}
                    >
                      <Feather name="volume-2" size={16} color="#475569" />
                    </Pressable>

                    <Pressable
                      style={styles.iconBtn}
                      onPress={() => handleSaveToVocab(item)}
                      hitSlop={8}
                    >
                      <Feather name="plus-circle" size={16} color="#475569" />
                    </Pressable>
                  </View>
                </View>

                {/* Câu Phồn thể Đài Loan: Hỗ trợ chạm hoặc kéo từ/cụm từ để Nghe và Phân tích */}
                <ClickableSentence
                  sentence={item.tw!}
                  onPressWord={(w) => {
                    setSelectedWord(w);
                    setSelectedSentence(item.tw || '');
                  }}
                  textStyle={styles.phraseTwText}
                  highlightColor="#EEF2FF"
                />

                {!!item.pinyin && item.pinyin.trim().length > 0 && <Text style={styles.phrasePinyinText}>{item.pinyin}</Text>}

                {!!displayGloss && <Text style={styles.phraseViText}>{displayGloss}</Text>}

                {!!item.explanation && item.explanation.trim().length > 0 && !isExplanationDuplicate && (
                  <View style={styles.explanationBox}>
                    <Feather name="info" size={13} color="#64748B" style={styles.explanationIcon} />
                    <Text style={styles.explanationText}>{item.explanation}</Text>
                  </View>
                )}
              </View>
            );
          })()}

          {/* Nút thao tác nhanh Mở tất cả / Thu gọn chi tiết nếu có các mục phụ */}
          {hasAnyCollapsible && (
            <View style={styles.toggleAllRow}>
              <Pressable
                style={styles.toggleAllBtn}
                onPress={() => toggleAllSections(item.id, !isAllExpanded)}
                hitSlop={6}
              >
                <Feather
                  name={isAllExpanded ? 'minimize-2' : 'maximize-2'}
                  size={11}
                  color="#6366F1"
                />
                <Text style={styles.toggleAllText}>
                  {isAllExpanded ? t('aiChat.collapseDetails') : t('aiChat.expandDetails')}
                </Text>
              </Pressable>
            </View>
          )}

          {/* Biến thể theo ngữ cảnh thực tế đời thường (Reasoning Mode - Accordion) */}
          {hasVariations && (
            <View style={styles.accordionWrap}>
              <Pressable
                style={styles.accordionHeader}
                onPress={() => toggleSection(item.id, 'variations')}
                hitSlop={6}
              >
                <View style={styles.accordionHeaderLeft}>
                  <Feather name="layers" size={13} color="#4F46E5" />
                  <Text style={styles.accordionHeaderText}>{t('aiChat.variationsTitle')}</Text>
                  <View style={styles.countBadge}>
                    <Text style={styles.countBadgeText}>{metadataObj!.variations!.length}</Text>
                  </View>
                </View>
                <Feather
                  name={isVariationsExpanded ? 'chevron-up' : 'chevron-down'}
                  size={14}
                  color="#64748B"
                />
              </Pressable>
              {isVariationsExpanded && (
                <View style={styles.accordionBody}>
                  {metadataObj!.variations!.map((v, vIdx) => (
                    <View key={vIdx} style={styles.variationCard}>
                      <View style={styles.variationHeader}>
                        <View style={styles.variationTag}>
                          <Text style={styles.variationTagText}>{v.tag || t('aiChat.variationFallback', { index: vIdx + 1 })}</Text>
                        </View>
                        <Pressable
                          style={styles.iconBtn}
                          onPress={() => speakChinese(v.tw)}
                          hitSlop={8}
                        >
                          <Feather name="volume-2" size={14} color="#475569" />
                        </Pressable>
                      </View>
                      <ClickableSentence
                        sentence={v.tw}
                        onPressWord={(w) => {
                          setSelectedWord(w);
                          setSelectedSentence(v.tw);
                        }}
                        textStyle={styles.variationTwText}
                        highlightColor="#EEF2FF"
                      />
                      {!!v.pinyin && v.pinyin.trim().length > 0 && <Text style={styles.variationPinyinText}>{v.pinyin}</Text>}
                      {(() => {
                        const vEn = (v.en || '').trim();
                        const vVi = (v.vi || '').trim();
                        const vGloss =
                          appLanguage === 'en'
                            ? vEn || (vVi ? t('common.viGlossInline', { vi: vVi }) : '')
                            : vVi || vEn;
                        return vGloss ? <Text style={styles.variationViText}>{vGloss}</Text> : null;
                      })()}
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}

          {/* Từ vựng then chốt đắt giá (Reasoning Mode - Accordion & Tránh tràn viền ngang) */}
          {hasVocab && (
            <View style={styles.accordionWrap}>
              <Pressable
                style={styles.accordionHeader}
                onPress={() => toggleSection(item.id, 'vocab')}
                hitSlop={6}
              >
                <View style={styles.accordionHeaderLeft}>
                  <Feather name="bookmark" size={13} color="#4F46E5" />
                  <Text style={styles.accordionHeaderText}>{t('aiChat.keyVocabTitle')}</Text>
                  <View style={styles.countBadge}>
                    <Text style={styles.countBadgeText}>{metadataObj!.key_words!.length}</Text>
                  </View>
                </View>
                <Feather
                  name={isVocabExpanded ? 'chevron-up' : 'chevron-down'}
                  size={14}
                  color="#64748B"
                />
              </Pressable>
              {isVocabExpanded && (
                <View style={styles.accordionBody}>
                  {metadataObj!.key_words!.map((kw, kwIdx) => (
                    <Pressable
                      key={kwIdx}
                      style={styles.keyWordCard}
                      onPress={() => {
                        Haptics.selectionAsync();
                        speakChinese(kw.word);
                        setSelectedWord(kw.word);
                        setSelectedSentence(item.tw || kw.word);
                      }}
                    >
                      <View style={styles.keyWordCardLeft}>
                        <View style={styles.keyWordCardTitleRow}>
                          <Text style={styles.keyWordCardTw}>{kw.word}</Text>
                          <Text style={styles.keyWordCardPinyin}>({kw.pinyin})</Text>
                        </View>
                        <Text style={styles.keyWordCardMeaning}>{kw.meaning}</Text>
                      </View>
                      <View style={styles.keyWordAudioBtn}>
                        <Feather name="volume-2" size={13} color="#6366F1" />
                      </View>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          )}

          {/* Văn hóa ứng xử & Cảnh báo từ vựng (Reasoning Mode - Accordion) */}
          {hasCulture && (
            <View style={styles.accordionWrap}>
              <Pressable
                style={styles.accordionHeader}
                onPress={() => toggleSection(item.id, 'culture')}
                hitSlop={6}
              >
                <View style={styles.accordionHeaderLeft}>
                  <Feather name="info" size={13} color="#4F46E5" />
                  <Text style={styles.accordionHeaderText}>{t('aiChat.cultureTitle')}</Text>
                </View>
                <Feather
                  name={isCultureExpanded ? 'chevron-up' : 'chevron-down'}
                  size={14}
                  color="#64748B"
                />
              </Pressable>
              {isCultureExpanded && (
                <View style={styles.accordionBody}>
                  <Text style={styles.culturalText}>{metadataObj!.cultural_insight}</Text>
                </View>
              )}
            </View>
          )}

          {/* Dải nút đánh giá phản hồi (Monochrome, tối giản) */}
          <View style={styles.feedbackRow}>
            <Pressable
              style={[
                styles.feedbackBtn,
                item.feedback === 1 && styles.feedbackBtnActive,
              ]}
              onPress={() => handlePositiveFeedback(item)}
              hitSlop={6}
            >
              <Feather
                name="thumbs-up"
                size={13}
                color={item.feedback === 1 ? '#4F46E5' : '#64748B'}
              />
              <Text
                style={[
                  styles.feedbackText,
                  item.feedback === 1 && styles.feedbackTextActive,
                ]}
              >
                {t('aiChat.thumbsUp')}
              </Text>
            </Pressable>

            <Pressable
              style={[
                styles.feedbackBtn,
                item.feedback === -1 && styles.feedbackBtnNegativeActive,
              ]}
              onPress={() => handleOpenNegativeFeedback(item)}
              hitSlop={6}
            >
              <Feather
                name="thumbs-down"
                size={13}
                color={item.feedback === -1 ? '#475569' : '#64748B'}
              />
              <Text
                style={[
                  styles.feedbackText,
                  item.feedback === -1 && styles.feedbackTextNegativeActive,
                ]}
              >
                {t('aiChat.thumbsDown')}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      {/* Header thanh lịch, tối giản */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.headerTitle}>{t('aiChat.title')}</Text>
          <View style={styles.twTag}>
            <Text style={styles.twTagText}>繁體</Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          {/* Nút xem lịch sử 5 phiên */}
          <Pressable
            style={styles.headerActionBtn}
            onPress={() => {
              Haptics.selectionAsync();
              setHistoryModalVisible(true);
            }}
            hitSlop={8}
          >
            <Feather name="clock" size={17} color="#475569" />
            {sessions.length > 0 && (
              <View style={styles.sessionCountBadge}>
                <Text style={styles.sessionCountText}>{sessions.length}</Text>
              </View>
            )}
          </Pressable>

          {/* Nút tạo cuộc hội thoại mới */}
          <Pressable
            style={styles.headerActionBtn}
            onPress={handleStartNewSession}
            hitSlop={8}
          >
            <Feather name="plus" size={18} color="#475569" />
          </Pressable>
        </View>
      </View>

      {/* Nấc gạt 2 chế độ: Flash / Reasoning (Tối giản, icon monochrome, không chú thích) */}
      <View style={styles.modeBar}>
        <View style={styles.modeToggleContainer}>
          <Pressable
            style={[
              styles.modePill,
              aiChatMode === 'flash' && styles.modePillActive,
            ]}
            onPress={() => handleToggleMode('flash')}
          >
            <Feather
              name="zap"
              size={12}
              color={aiChatMode === 'flash' ? '#6366F1' : '#64748B'}
            />
            <Text
              style={[
                styles.modePillText,
                aiChatMode === 'flash' && styles.modePillTextActive,
              ]}
            >
              Flash
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.modePill,
              aiChatMode === 'reasoning' && styles.modePillActive,
            ]}
            onPress={() => handleToggleMode('reasoning')}
          >
            <Feather
              name="cpu"
              size={12}
              color={aiChatMode === 'reasoning' ? '#6366F1' : '#64748B'}
            />
            <Text
              style={[
                styles.modePillText,
                aiChatMode === 'reasoning' && styles.modePillTextActive,
              ]}
            >
              Reasoning
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Thông báo dạng Toast nhỏ khi lưu từ */}
      {toastMessage && (
        <View style={styles.toastContainer}>
          <Text style={styles.toastText}>{toastMessage}</Text>
        </View>
      )}

      {/* Danh sách tin nhắn */}
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <FlatList
          ref={flatListRef}
          data={messages}
          renderItem={renderMessageItem}
          keyExtractor={(m) => m.id}
          scrollEnabled={!isScrollLocked}
          contentContainerStyle={[
            styles.messagesContainer,
            messages.length === 0 && styles.emptyContainer,
          ]}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <View style={styles.emptyIconBox}>
                <Feather name="message-square" size={32} color="#64748B" />
              </View>
              <Text style={styles.emptyTitle}>{t('aiChat.emptyTitle')}</Text>
              <Text style={styles.emptySubtitle}>
                {t('aiChat.emptySubtitle')}
              </Text>
            </View>
          }
        />

        {/* Trạng thái AI đang suy nghĩ */}
        {isProcessing && (
          <View style={styles.loadingRow}>
            <ActivityIndicator size="small" color="#6366F1" />
            <Text style={styles.loadingText}>{t('aiChat.loadingText')}</Text>
            <Pressable
              onPress={cancelInFlightChat}
              hitSlop={8}
              style={{ marginLeft: 'auto', paddingHorizontal: 8, paddingVertical: 3 }}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#6366F1' }}>
                {t('field.cancelBtn')}
              </Text>
            </Pressable>
          </View>
        )}

        {/* Thanh nhập liệu phía dưới */}
        <View style={styles.inputBar}>
          <Pressable
            style={[
              styles.micBtn,
              recorder.isRecording && styles.micBtnActive,
              isTranscribing && styles.micBtnTranscribing,
            ]}
            onPress={toggleRecording}
            disabled={isProcessing || isTranscribing}
          >
            {isTranscribing ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Feather
                name={recorder.isRecording ? 'square' : 'mic'}
                size={18}
                color={recorder.isRecording ? '#FFFFFF' : '#475569'}
              />
            )}
          </Pressable>

          <TextInput
            style={styles.textInput}
            value={inputText}
            onChangeText={setInputText}
            placeholder={
              recorder.isRecording
                ? t('aiChat.listeningPlaceholder')
                : t('aiChat.inputPlaceholder')
            }
            placeholderTextColor="#94A3B8"
            multiline
            maxLength={600}
            editable={!isProcessing}
          />

          <Pressable
            style={[
              styles.sendBtn,
              (!inputText.trim() || isProcessing) && styles.sendBtnDisabled,
            ]}
            onPress={handleSendMessage}
            disabled={!inputText.trim() || isProcessing}
          >
            <Feather name="arrow-up" size={18} color="#FFFFFF" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      {/* Modal Lịch sử 5 phiên trò chuyện gần nhất */}
      <Modal
        visible={historyModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setHistoryModalVisible(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setHistoryModalVisible(false)}
        >
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderTitleRow}>
                <Feather name="clock" size={17} color="#475569" />
                <Text style={styles.modalTitle}>{t('aiChat.historyTitle')}</Text>
              </View>
              <Pressable
                onPress={() => setHistoryModalVisible(false)}
                hitSlop={8}
              >
                <Feather name="x" size={20} color="#64748B" />
              </Pressable>
            </View>

            <View style={styles.sessionList}>
              {sessions.map((s, idx) => {
                const isActive = currentSession?.id === s.id;
                const dateStr = formatDateTime(s.updated_at, appLanguage);

                return (
                  <View
                    key={s.id}
                    style={[styles.sessionItem, isActive && styles.sessionItemActive]}
                  >
                    <Pressable
                      style={styles.sessionItemContent}
                      onPress={() => handleSelectSession(s)}
                    >
                      <Text
                        style={[
                          styles.sessionTitle,
                          isActive && styles.sessionTitleActive,
                        ]}
                        numberOfLines={1}
                      >
                        {s.title && s.title !== 'Hội thoại mới' && s.title !== 'New Conversation'
                          ? s.title
                          : s.title === 'Hội thoại mới' || s.title === 'New Conversation'
                            ? t('aiChat.newSessionTitle')
                            : t('aiChat.sessionFallback', { index: idx + 1 })}
                      </Text>
                      <Text style={styles.sessionDate}>{dateStr}</Text>
                    </Pressable>

                    <Pressable
                      style={styles.deleteSessionBtn}
                      onPress={() => handleDeleteSession(s.id)}
                      hitSlop={8}
                    >
                      <Feather name="trash-2" size={14} color="#94A3B8" />
                    </Pressable>
                  </View>
                );
              })}

              {sessions.length === 0 && (
                <Text style={styles.emptySessionText}>{t('aiChat.emptySessions')}</Text>
              )}
            </View>

            <Pressable
              style={styles.newSessionModalBtn}
              onPress={handleStartNewSession}
            >
              <Feather name="plus" size={16} color="#FFFFFF" />
              <Text style={styles.newSessionModalBtnText}>{t('aiChat.startNewSessionBtn')}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Modal Góp ý câu chưa chuẩn để AI tự học hỏi */}
      <Modal
        visible={feedbackModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setFeedbackModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <Pressable
            style={styles.modalOverlay}
            onPress={() => setFeedbackModalVisible(false)}
          >
            <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
              <View style={styles.modalHeader}>
                <View style={styles.modalHeaderTitleRow}>
                  <Feather name="edit-3" size={17} color="#475569" />
                  <Text style={styles.modalTitle}>{t('aiChat.feedbackModalTitle')}</Text>
                </View>
                <Pressable
                  onPress={() => setFeedbackModalVisible(false)}
                  hitSlop={8}
                >
                  <Feather name="x" size={20} color="#64748B" />
                </Pressable>
              </View>

              <Text style={styles.feedbackGuideText}>
                {t('aiChat.feedbackModalHint')}
              </Text>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>{t('aiChat.feedbackCorrectionLabel')}</Text>
                <TextInput
                  style={styles.feedbackInput}
                  value={userCorrectionText}
                  onChangeText={setUserCorrectionText}
                  placeholder={t('aiChat.feedbackCorrectionPlaceholder')}
                  placeholderTextColor="#94A3B8"
                  multiline
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>{t('aiChat.feedbackReasonLabel')}</Text>
                <TextInput
                  style={[styles.feedbackInput, { height: 60 }]}
                  value={userReasonText}
                  onChangeText={setUserReasonText}
                  placeholder={t('aiChat.feedbackReasonPlaceholder')}
                  placeholderTextColor="#94A3B8"
                  multiline
                />
              </View>

              <View style={styles.modalBtnRow}>
                <Pressable
                  style={styles.modalCancelBtn}
                  onPress={() => setFeedbackModalVisible(false)}
                >
                  <Text style={styles.modalCancelBtnText}>{t('common.cancel')}</Text>
                </Pressable>

                <Pressable
                  style={styles.modalSubmitBtn}
                  onPress={handleSubmitNegativeFeedback}
                >
                  <Text style={styles.modalSubmitBtnText}>{t('aiChat.feedbackSubmitBtn')}</Text>
                </Pressable>
              </View>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal tra từ / phân tích ngữ cảnh khi kéo hoặc chạm vào chữ tiếng Trung */}
      <WordContextModal
        visible={!!selectedWord}
        word={selectedWord || ''}
        fullSentence={selectedSentence}
        fieldKey={activeField}
        scope="communication"
        onClose={() => setSelectedWord(null)}
        onWordSaved={() => {
          useVocabularyStore.getState().loadVocabulary().catch(() => {});
          useVocabularyStore.getState().loadStats().catch(() => {});
          showToast(t('aiChat.savedWordToast'));
        }}
      />

      <CloudAudioDisclosureModal
        visible={disclosureVisible}
        onAccept={acceptDisclosure}
        onCancel={cancelDisclosure}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#FFFDF9',
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
  },
  modeBar: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    alignItems: 'center',
  },
  modeToggleContainer: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 20,
    padding: 3,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    width: '100%',
    maxWidth: 240,
  },
  modePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    gap: 6,
  },
  modePillActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  modePillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  modePillTextActive: {
    color: '#6366F1',
    fontWeight: '700',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
  },
  twTag: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E0E7FF',
  },
  twTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#4F46E5',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerActionBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  sessionCountBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    backgroundColor: '#6366F1',
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sessionCountText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  toastContainer: {
    position: 'absolute',
    top: 60,
    left: 20,
    right: 20,
    zIndex: 99,
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  toastText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  messagesContainer: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 14,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyWrap: {
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyIconBox: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 6,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
  },
  userMessageRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  userBubble: {
    maxWidth: '82%',
    backgroundColor: '#4F46E5',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    borderBottomRightRadius: 4,
  },
  userMessageText: {
    fontSize: 14,
    color: '#FFFFFF',
    lineHeight: 20,
  },
  botMessageRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
  },
  botBubble: {
    maxWidth: '92%',
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 16,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
    overflow: 'hidden',
  },
  botMessageText: {
    fontSize: 14,
    color: '#1E293B',
    lineHeight: 21,
  },
  phraseCard: {
    marginTop: 10,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  phraseCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  phraseBadge: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  phraseBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#4F46E5',
  },
  phraseActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    padding: 4,
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  phraseTwText: {
    fontSize: 22,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 2,
    letterSpacing: 0.5,
  },
  phrasePinyinText: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
  },
  phraseViText: {
    fontSize: 13,
    color: '#334155',
    fontWeight: '600',
    marginTop: 4,
  },
  explanationBox: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  explanationIcon: {
    marginTop: 2,
  },
  explanationText: {
    flex: 1,
    fontSize: 12,
    color: '#475569',
    lineHeight: 18,
  },
  // ─── Reasoning Components Styling ─────────────────────────────
  thoughtWrap: {
    marginTop: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    overflow: 'hidden',
  },
  thoughtHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  thoughtHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  thoughtHeaderText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6366F1',
    letterSpacing: 0.3,
  },
  thoughtBody: {
    paddingHorizontal: 10,
    paddingBottom: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  thoughtBodyText: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 18,
    fontStyle: 'italic',
  },
  phraseBadgeReasoning: {
    backgroundColor: '#EEF2FF',
    borderColor: '#C7D2FE',
    borderWidth: 1,
  },
  phraseBadgeTextReasoning: {
    color: '#4F46E5',
    fontWeight: '800',
  },
  phraseBadgeRecommended: {
    backgroundColor: '#F5F3FF',
    borderColor: '#DDD6FE',
    borderWidth: 1,
  },
  phraseBadgeTextRecommended: {
    color: '#7C3AED',
    fontWeight: '800',
  },
  phraseBadgeQuote: {
    backgroundColor: '#F0F9FF',
    borderColor: '#BAE6FD',
    borderWidth: 1,
  },
  phraseBadgeTextQuote: {
    color: '#0284C7',
    fontWeight: '800',
  },
  phraseBadgeAnalysis: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
    borderWidth: 1,
  },
  phraseBadgeTextAnalysis: {
    color: '#D97706',
    fontWeight: '800',
  },
  phraseBadgeVocab: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
    borderWidth: 1,
  },
  phraseBadgeTextVocab: {
    color: '#059669',
    fontWeight: '800',
  },
  // ─── Collapsible Accordion Styling ────────────────────────────
  accordionWrap: {
    marginTop: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    backgroundColor: '#F8FAFC',
  },
  accordionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flex: 1,
  },
  accordionHeaderText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  countBadge: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  countBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#4F46E5',
  },
  accordionBody: {
    padding: 10,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 8,
  },
  toggleAllRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 8,
    marginBottom: 2,
  },
  toggleAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 3,
    paddingHorizontal: 8,
    backgroundColor: '#F1F5F9',
    borderRadius: 6,
  },
  toggleAllText: {
    fontSize: 11,
    color: '#6366F1',
    fontWeight: '600',
  },
  variationCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  variationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  variationTag: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  variationTagText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#475569',
  },
  variationTwText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 2,
  },
  variationPinyinText: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  variationViText: {
    fontSize: 12,
    color: '#334155',
    fontWeight: '500',
    marginTop: 2,
  },
  keyWordCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    width: '100%',
  },
  keyWordCardLeft: {
    flex: 1,
    marginRight: 8,
  },
  keyWordCardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  keyWordCardTw: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  keyWordCardPinyin: {
    fontSize: 12,
    color: '#6366F1',
    fontWeight: '500',
  },
  keyWordCardMeaning: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 17,
  },
  keyWordAudioBtn: {
    padding: 6,
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  culturalText: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 18,
  },
  feedbackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  feedbackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#F8FAFC',
  },
  feedbackBtnActive: {
    backgroundColor: '#EEF2FF',
  },
  feedbackBtnNegativeActive: {
    backgroundColor: '#F1F5F9',
  },
  feedbackText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  feedbackTextActive: {
    color: '#4F46E5',
  },
  feedbackTextNegativeActive: {
    color: '#0F172A',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  loadingText: {
    fontSize: 12,
    color: '#6366F1',
    fontWeight: '600',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 8,
  },
  micBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  micBtnActive: {
    backgroundColor: '#EF4444',
  },
  micBtnTranscribing: {
    backgroundColor: '#6366F1',
  },
  textInput: {
    flex: 1,
    minHeight: 38,
    maxHeight: 100,
    backgroundColor: '#F8FAFC',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontSize: 14,
    color: '#0F172A',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#4F46E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    opacity: 0.4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  modalHeaderTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  sessionList: {
    marginVertical: 12,
    gap: 8,
  },
  sessionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sessionItemActive: {
    backgroundColor: '#EEF2FF',
    borderColor: '#C7D2FE',
  },
  sessionItemContent: {
    flex: 1,
  },
  sessionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  sessionTitleActive: {
    color: '#4F46E5',
  },
  sessionDate: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
  deleteSessionBtn: {
    padding: 8,
  },
  emptySessionText: {
    textAlign: 'center',
    color: '#94A3B8',
    fontSize: 13,
    paddingVertical: 16,
  },
  newSessionModalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#4F46E5',
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 6,
  },
  newSessionModalBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  feedbackGuideText: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 18,
    marginVertical: 10,
  },
  fieldGroup: {
    marginTop: 10,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
  },
  feedbackInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 10,
    fontSize: 13,
    color: '#0F172A',
    minHeight: 70,
    textAlignVertical: 'top',
  },
  modalBtnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  modalCancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748B',
  },
  modalSubmitBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#4F46E5',
    alignItems: 'center',
  },
  modalSubmitBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
