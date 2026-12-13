import React from 'react';
import {
  Modal,
  View,
  Text,
  Pressable,
  StyleSheet,
  ScrollView,
  Linking,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTranslation } from '../i18n';

export const GEMINI_API_TERMS_URL = 'https://ai.google.dev/gemini-api/terms';

interface CloudAudioDisclosureModalProps {
  visible: boolean;
  onAccept: () => void;
  onCancel: () => void;
}

export function CloudAudioDisclosureModal({
  visible,
  onAccept,
  onCancel,
}: CloudAudioDisclosureModalProps) {
  const { t } = useTranslation();

  const handleOpenTerms = () => {
    Linking.openURL(GEMINI_API_TERMS_URL).catch(() => {});
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={styles.iconBox}>
              <Feather name="shield" size={20} color="#6366F1" />
            </View>
            <Text style={styles.title}>{t('settings.cloudAudioDisclosureModalTitle')}</Text>
          </View>

          <ScrollView style={styles.bodyScroll} showsVerticalScrollIndicator={false}>
            <Text style={styles.body}>{t('settings.cloudAudioPrivacyBody')}</Text>
            <View style={styles.warningBox}>
              <Feather name="alert-triangle" size={15} color="#B45309" />
              <Text style={styles.warningText}>{t('settings.cloudAudioPrivacyNote')}</Text>
            </View>
            <Pressable
              accessibilityRole="link"
              style={styles.linkBtn}
              onPress={handleOpenTerms}
            >
              <Feather name="external-link" size={14} color="#4F46E5" />
              <Text style={styles.linkText}>{t('settings.cloudAudioPrivacyLink')}</Text>
            </Pressable>
          </ScrollView>

          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              style={styles.cancelBtn}
              onPress={onCancel}
            >
              <Text style={styles.cancelText}>{t('settings.cloudAudioDisclosureCancel')}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              style={styles.acceptBtn}
              onPress={onAccept}
            >
              <Text style={styles.acceptText}>{t('settings.cloudAudioDisclosureAccept')}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    maxHeight: '85%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  bodyScroll: {
    maxHeight: 340,
  },
  body: {
    fontSize: 13.5,
    lineHeight: 20,
    color: '#334155',
    marginBottom: 12,
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#FFFBEB',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#FDE68A',
    marginBottom: 12,
  },
  warningText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
    color: '#92400E',
    fontWeight: '600',
  },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
  },
  linkText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#4F46E5',
    textDecorationLine: 'underline',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 14,
  },
  cancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
  },
  cancelText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#475569',
  },
  acceptBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: '#6366F1',
  },
  acceptText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
