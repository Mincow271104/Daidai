import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { useIsFocused } from '@react-navigation/native';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  FlatList,
  Alert,
  Modal,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Feather, FontAwesome } from '@expo/vector-icons';
import { useFieldStore } from '../store/fieldStore';
import { useVocabularyStore } from '../store/vocabularyStore';
import { FIELDS, getField, getFieldLabel, Field } from '../constants/fields';
import { suggestTerms } from '../services/api';
import { useTranslation } from '../i18n';
import { getRuntimeAppLanguage } from '../i18n/runtime';
import {
  insertVocabulary,
  termExists,
  ensureFieldTopic,
  getUserCustomFields,
  addUserCustomField,
  getPinnedFields,
  togglePinField,
  getAllVocabulary,
  normalizeTerm,
} from '../database/repository';
import { ApiKeySettingsModal } from '../components/ApiKeySettingsModal';
import { ensureOnline } from '../services/network';
import { COLORS } from '../theme/tokens';
import { AITerm } from '../types';
import {
  FieldSuggestionRequestManager,
  executeFieldSuggestionLoad,
  removeSavedTermFromFieldCache,
} from '../services/fieldSuggestionsController';

export function FieldScreen() {
  const { appLanguage, t } = useTranslation();
  const isFocused = useIsFocused();
  const { field, setField, load: loadFieldStore } = useFieldStore();
  const { vocabulary, loadVocabulary, loadStats } = useVocabularyStore();
  const [suggestions, setSuggestions] = useState<AITerm[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showingCached, setShowingCached] = useState(false);
  const [noNewAfterFilter, setNoNewAfterFilter] = useState(false);
  const [addedTerms, setAddedTerms] = useState<Set<string>>(new Set());
  const addedTermsRef = useRef<Set<string>>(new Set());
  const [settingsModalVisible, setSettingsModalVisible] = useState(false);

  // Danh sách ngành nghề tùy biến & các ngành đã ghim
  const [customFields, setCustomFields] = useState<Field[]>([]);
  const [pinnedFieldKeys, setPinnedFieldKeys] = useState<string[]>([]);
  const [showAddFieldModal, setShowAddFieldModal] = useState(false);
  const [newFieldName, setNewFieldName] = useState('');
  const [isAddingField, setIsAddingField] = useState(false);

  const loadCustomAndPinned = useCallback(async () => {
    try {
      const [cFields, pKeys] = await Promise.all([
        getUserCustomFields(),
        getPinnedFields(),
      ]);
      setCustomFields(cFields);
      setPinnedFieldKeys(pKeys);
    } catch (e) {
      console.warn('loadCustomAndPinned error:', e);
    }
  }, []);

  useEffect(() => {
    if (isFocused) {
      loadFieldStore();
      loadCustomAndPinned();
      loadVocabulary();
      loadStats();
    }
  }, [isFocused, loadFieldStore, loadCustomAndPinned, loadVocabulary, loadStats]);

  // Tổng hợp tất cả ngành (mặc định + người dùng tạo), sắp xếp ngành được ghim lên đầu
  const allFields = useMemo(() => {
    const combined = [...FIELDS, ...customFields];
    const pinnedSet = new Set(pinnedFieldKeys);
    return combined.sort((a, b) => {
      const aPinned = pinnedSet.has(a.key);
      const bPinned = pinnedSet.has(b.key);
      if (aPinned && !bPinned) return -1;
      if (!aPinned && bPinned) return 1;
      return 0;
    });
  }, [customFields, pinnedFieldKeys]);

  const requestManagerRef = useRef<FieldSuggestionRequestManager>(new FieldSuggestionRequestManager());
  const prevBatchTermsRef = useRef<string[]>([]);
  const activeFieldForBatchRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      requestManagerRef.current.dispose();
    };
  }, []);

  const currentFieldObj = useMemo(() => {
    return getField(field, customFields, appLanguage);
  }, [appLanguage, field, customFields]);

  const loadSuggestions = useCallback(
    async (fieldKey: string, options?: { forceRefresh?: boolean; bypassFocusGate?: boolean }) => {
      const requestLang = getRuntimeAppLanguage();
      const fObj = getField(fieldKey, customFields, requestLang);
      if (activeFieldForBatchRef.current !== fieldKey) {
        activeFieldForBatchRef.current = fieldKey;
        prevBatchTermsRef.current = [];
      }

      await executeFieldSuggestionLoad({
        manager: requestManagerRef.current,
        fieldKey,
        promptText: fObj.prompt || fObj.label,
        lang: requestLang,
        isFocused: isFocused || Boolean(options?.bypassFocusGate),
        forceRefresh: Boolean(options?.forceRefresh),
        recentBatchTerms: prevBatchTermsRef.current,
        extraSavedKeys: addedTermsRef.current,
        getDomainVocabulary: () => getAllVocabulary('domain'),
        ensureOnlineFn: (feature) => ensureOnline(feature),
        suggestTermsFn: (fKey, exclude, count, customPrompt, lang, signal) =>
          suggestTerms(fKey, exclude, count, customPrompt, lang, { signal }),
        featureLabel: t('field.suggestFeature'),
        onStartLoading: (preserveExisting) => {
          setErrorMessage(null);
          setNoNewAfterFilter(false);
          setShowingCached(false);
          if (!preserveExisting) {
            setSuggestions([]);
          }
          setLoading(true);
        },
        onSuccess: ({ terms, fromCache, noNewAfterFilter: filteredOut, nextRecentBatchTerms }) => {
          setSuggestions(terms);
          setShowingCached(fromCache);
          setNoNewAfterFilter(filteredOut);
          setErrorMessage(null);
          prevBatchTermsRef.current = nextRecentBatchTerms;
        },
        onError: ({ kind, message }) => {
          setShowingCached(false);
          if (kind !== 'offline') {
            setErrorMessage(message);
          }
        },
        onFinishLoading: () => {
          setLoading(false);
        },
      });
    },
    [customFields, isFocused, t]
  );

  // Chỉ tải gợi ý khi tab Field đang được mở (focused); hủy request cũ nếu rời tab hoặc đổi ngành
  useEffect(() => {
    if (!isFocused) {
      requestManagerRef.current.abortActive();
      setLoading(false);
      return;
    }
    if (field && requestManagerRef.current.shouldAutoLoad(field)) {
      loadSuggestions(field);
    }
  }, [isFocused, field, loadSuggestions]);

  const handleSelectField = async (key: string) => {
    if (key === field) return;
    Haptics.selectionAsync();
    await setField(key);
  };

  const handleTogglePin = async (key: string, e: any) => {
    e?.stopPropagation?.();
    Haptics.selectionAsync();
    try {
      await togglePinField(key);
      const updatedKeys = await getPinnedFields();
      setPinnedFieldKeys(updatedKeys);
    } catch (err: any) {
      console.warn('togglePinField error:', err);
    }
  };

  const handleAddTerm = async (term: AITerm) => {
    try {
      const normEn = normalizeTerm(term.original_term);
      const tw = (term.tw_traditional || '').trim();

      const exists = await termExists(term.original_term, 'term', term.tw_traditional, 'domain');
      if (exists) {
        setAddedTerms((prev) => {
          const next = new Set(prev);
          if (normEn) next.add(normEn);
          if (tw) next.add(tw);
          return next;
        });
        if (normEn) addedTermsRef.current.add(normEn);
        if (tw) addedTermsRef.current.add(tw);
        return;
      }

      // Tự động tạo chủ đề Chuyên ngành bên Kho từ theo tên ngành hiện tại
      const topicObj = await ensureFieldTopic(field, currentFieldObj.label);

      await insertVocabulary({
        original_term: term.original_term,
        tw_term: term.tw_traditional,
        tw_traditional: term.tw_traditional,
        pinyin: term.pinyin,
        vi: term.vi,
        category: field,
        context_sentence: t('field.termContextPrefix', { field: currentFieldObj.label }),
        source: 'suggestion',
        scope: 'domain',
        kind: 'term',
        topic: topicObj.key,
      });

      setAddedTerms((prev) => {
        const next = new Set(prev);
        if (normEn) next.add(normEn);
        if (tw) next.add(tw);
        return next;
      });
      if (normEn) addedTermsRef.current.add(normEn);
      if (tw) addedTermsRef.current.add(tw);

      await removeSavedTermFromFieldCache(field, getRuntimeAppLanguage(), term);
      await loadVocabulary();
      await loadStats();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e: any) {
      Alert.alert(t('common.error'), e?.message || t('field.addTermFail'));
    }
  };

  const handleCreateCustomField = async () => {
    const clean = newFieldName.trim();
    if (!clean) return;
    setIsAddingField(true);
    try {
      const created = await addUserCustomField(clean);
      await loadCustomAndPinned();
      await setField(created.key);
      setShowAddFieldModal(false);
      setNewFieldName('');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err: any) {
      Alert.alert(t('common.error'), err?.message || t('field.addFieldFail'));
    } finally {
      setIsAddingField(false);
    }
  };

  const isTermAdded = useCallback(
    (term: AITerm) => {
      const normEn = normalizeTerm(term.original_term);
      const tw = (term.tw_traditional || '').trim();

      if (normEn && addedTerms.has(normEn)) return true;
      if (tw && addedTerms.has(tw)) return true;

      return vocabulary.some((v) => {
        const vNormEn = normalizeTerm(v.original_term);
        const vTw = (v.tw_traditional || v.tw_term || '').trim();
        if (normEn && vNormEn && normEn === vNormEn) return true;
        if (tw && vTw && tw === vTw) return true;
        return false;
      });
    },
    [addedTerms, vocabulary]
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <View style={styles.screenHeader}>
        <Text style={styles.screenTitle}>{t('field.title')}</Text>
        <Pressable
          style={styles.settingsBtn}
          onPress={() => {
            Haptics.selectionAsync();
            setSettingsModalVisible(true);
          }}
          hitSlop={8}
        >
          <Feather name="settings" size={15} color="#475569" />
        </Pressable>
      </View>

      {/* Danh sách ngành nghề cuộn ngang kèm icon sao ghim không màu */}
      <View style={styles.chipsContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScroll}
        >
          {/* Nút Thêm ngành */}
          <Pressable
            style={styles.addSectorChip}
            onPress={() => {
              Haptics.selectionAsync();
              setNewFieldName('');
              setShowAddFieldModal(true);
            }}
          >
            <Feather name="plus" size={13} color="#4F46E5" />
            <Text style={styles.addSectorChipText}>{t('field.addFieldChip')}</Text>
          </Pressable>

          {allFields.map((f) => {
            const active = f.key === field;
            const isPinned = pinnedFieldKeys.includes(f.key);

            return (
              <Pressable
                key={f.key}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => handleSelectField(f.key)}
              >
                {/* Icon sao không màu: đen/xám đơn sắc */}
                <Pressable
                  style={styles.starBtn}
                  onPress={(e) => handleTogglePin(f.key, e)}
                  hitSlop={6}
                >
                  <FontAwesome
                    name={isPinned ? 'star' : 'star-o'}
                    size={13}
                    color={active ? '#FFFFFF' : isPinned ? '#0F172A' : '#94A3B8'}
                  />
                </Pressable>
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {getFieldLabel(f.key, appLanguage, customFields)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Phần gợi ý từ vựng */}
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleCol}>
          <Text style={styles.sectionSuperTitle}>{t('field.suggestedTitle')}</Text>
          <Text style={styles.sectionFieldLabel} numberOfLines={1} ellipsizeMode="tail">
            {currentFieldObj.label}
          </Text>
        </View>
        <Pressable
          style={styles.refreshBtn}
          onPress={() => {
            if (loading) {
              requestManagerRef.current.abortActive();
              setLoading(false);
            } else {
              loadSuggestions(field, { forceRefresh: true, bypassFocusGate: true });
            }
          }}
          hitSlop={6}
        >
          {loading ? (
            <Feather name="x" size={12} color="#6366F1" />
          ) : (
            <Feather name="refresh-cw" size={12} color="#6366F1" />
          )}
          <Text style={styles.refreshText}>{loading ? t('field.cancelBtn') : t('field.refreshBtn')}</Text>
        </Pressable>
      </View>

      {loading && suggestions.length > 0 ? (
        <View style={styles.cachedNoticeBar}>
          <ActivityIndicator size="small" color="#6366F1" />
          <Text style={styles.cachedNoticeText}>{t('field.loadingTerms')} · {t('field.cachedBanner')}</Text>
        </View>
      ) : null}

      {showingCached && !loading && suggestions.length > 0 ? (
        <View style={styles.cachedNoticeBar}>
          <Feather name="database" size={12} color="#475569" />
          <Text style={styles.cachedNoticeText}>{t('field.cachedBanner')}</Text>
        </View>
      ) : null}

      {errorMessage && !loading && suggestions.length > 0 ? (
        <View style={styles.inlineErrorBanner}>
          <Text style={styles.inlineErrorText}>{errorMessage}</Text>
          <Pressable
            style={styles.inlineRetryBtn}
            onPress={() => loadSuggestions(field, { forceRefresh: true, bypassFocusGate: true })}
          >
            <Text style={styles.inlineRetryText}>{t('field.retryBtn')}</Text>
          </Pressable>
        </View>
      ) : null}

      {loading && suggestions.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator color="#6366F1" size="large" />
          <Text style={styles.loadingText}>{t('field.loadingTerms')}</Text>
        </View>
      ) : errorMessage && suggestions.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.errorStateText}>{errorMessage}</Text>
          <Pressable
            style={styles.retryCenterBtn}
            onPress={() => loadSuggestions(field, { forceRefresh: true, bypassFocusGate: true })}
          >
            <Feather name="refresh-cw" size={14} color="#FFFFFF" />
            <Text style={styles.retryCenterBtnText}>{t('field.retryBtn')}</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={suggestions}
          keyExtractor={(item, idx) => item.original_term + idx}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => {
            const added = isTermAdded(item);
            return (
              <View style={styles.card}>
                <View style={styles.cardInfo}>
                  <Text style={styles.termEn}>{item.original_term}</Text>
                  <Text style={styles.termTw}>{item.tw_traditional}</Text>
                  <Text style={styles.termPinyin}>{item.pinyin}</Text>
                  {item.vi ? (
                    <Text style={styles.termVi}>
                      {appLanguage === 'en' ? t('common.viGlossInline', { vi: item.vi }) : item.vi}
                    </Text>
                  ) : null}
                </View>

                <Pressable
                  style={[styles.addBtn, added && styles.addBtnDisabled]}
                  onPress={() => handleAddTerm(item)}
                  disabled={added}
                >
                  <Feather
                    name={added ? 'check' : 'plus'}
                    size={14}
                    color={added ? '#059669' : '#FFFFFF'}
                  />
                  <Text style={[styles.addBtnText, added && styles.addBtnTextDisabled]}>
                    {added ? t('field.savedBtn') : t('field.saveBtn')}
                  </Text>
                </Pressable>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.emptyText}>
                {noNewAfterFilter ? t('field.noNewAfterFilter') : t('field.emptySuggestions')}
              </Text>
            </View>
          }
        />
      )}

      {/* Modal Thêm chuyên ngành mới */}
      <Modal
        visible={showAddFieldModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAddFieldModal(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable style={styles.modalBackdrop} onPress={() => setShowAddFieldModal(false)} />
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t('field.addModalTitle')}</Text>
              <Pressable onPress={() => setShowAddFieldModal(false)} hitSlop={8}>
                <Feather name="x" size={16} color="#475569" />
              </Pressable>
            </View>

            <TextInput
              style={styles.modalInput}
              placeholder={t('field.addModalPlaceholder')}
              placeholderTextColor="#94A3B8"
              value={newFieldName}
              onChangeText={setNewFieldName}
              autoFocus
            />

            <View style={styles.modalBtnRow}>
              <Pressable
                style={styles.modalCancelBtn}
                onPress={() => setShowAddFieldModal(false)}
              >
                <Text style={styles.modalCancelBtnText}>{t('common.cancel')}</Text>
              </Pressable>

              <Pressable
                style={[
                  styles.modalConfirmBtn,
                  (!newFieldName.trim() || isAddingField) && styles.btnDisabled,
                ]}
                onPress={handleCreateCustomField}
                disabled={!newFieldName.trim() || isAddingField}
              >
                {isAddingField ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.modalConfirmBtnText}>{t('field.addModalConfirm')}</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <ApiKeySettingsModal
        visible={settingsModalVisible}
        onClose={() => setSettingsModalVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.canvas },
  screenHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
  },
  settingsBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  screenTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: 0.3,
  },
  chipsContainer: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  chipsScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  addSectorChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  addSectorChipText: {
    color: '#4F46E5',
    fontSize: 12,
    fontWeight: '800',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  chipActive: {
    backgroundColor: '#6366F1',
    borderColor: '#6366F1',
  },
  starBtn: {
    padding: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipText: {
    color: '#475569',
    fontSize: 13,
    fontWeight: '700',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 8,
    gap: 8,
  },
  sectionTitleCol: {
    flex: 1,
    marginRight: 8,
  },
  sectionSuperTitle: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sectionFieldLabel: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '800',
    marginTop: 1,
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 0,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  refreshText: {
    color: '#6366F1',
    fontSize: 12,
    fontWeight: '700',
  },
  list: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    paddingTop: 4,
    gap: 10,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardInfo: {
    flex: 1,
    paddingRight: 12,
  },
  termEn: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '700',
  },
  termTw: {
    color: '#0F172A',
    fontSize: 22,
    fontWeight: '800',
    marginTop: 2,
  },
  termPinyin: {
    color: '#6366F1',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 2,
  },
  termVi: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#6366F1',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  addBtnDisabled: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  addBtnTextDisabled: {
    color: '#059669',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  loadingText: {
    color: '#64748B',
    fontSize: 13,
    marginTop: 10,
    fontWeight: '600',
  },
  emptyText: {
    color: '#64748B',
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
  },
  cachedNoticeBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginHorizontal: 16,
    marginBottom: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  cachedNoticeText: {
    color: '#475569',
    fontSize: 11,
    fontWeight: '600',
  },
  cachedHintSub: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 6,
  },
  inlineErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  inlineErrorText: {
    flex: 1,
    color: '#B91C1C',
    fontSize: 12,
    fontWeight: '600',
  },
  inlineRetryBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: '#DC2626',
  },
  inlineRetryText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  errorStateText: {
    color: '#B91C1C',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 14,
  },
  retryCenterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#6366F1',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  retryCenterBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFill,
  },
  modalContainer: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalInput: {
    height: 42,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 12,
    fontSize: 13,
    color: '#0F172A',
    marginBottom: 14,
  },
  modalBtnRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  modalCancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  modalCancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748B',
  },
  modalConfirmBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: '#6366F1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalConfirmBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  btnDisabled: {
    opacity: 0.4,
  },
});
