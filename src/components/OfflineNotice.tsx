import React, { useEffect, useState, useRef } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useNetworkStore } from '../services/network';
import { COLORS, computeOfflineNoticePadding } from '../theme/tokens';
import { useTranslation } from '../i18n';

export function OfflineNotice() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { isConnected, isInternetReachable, hasCheckedOnce } = useNetworkStore();
  const isOffline = hasCheckedOnce && (!isConnected || !isInternetReachable);
  const [showRestored, setShowRestored] = useState(false);
  const prevOfflineRef = useRef(false);

  useEffect(() => {
    const wasOffline = prevOfflineRef.current;
    prevOfflineRef.current = isOffline;

    // Nếu chuyển từ offline sang online thì hiện thông báo đã kết nối lại trong 2.5s
    if (wasOffline && !isOffline) {
      setShowRestored(true);
      const timer = setTimeout(() => {
        setShowRestored(false);
      }, 2500);
      return () => clearTimeout(timer);
    }
    if (isOffline) {
      setShowRestored(false);
    }
  }, [isOffline]);

  if (!isOffline && !showRestored) {
    return null;
  }

  const safePadding = computeOfflineNoticePadding(insets.top, insets.left, insets.right);

  return (
    <View
      style={[
        styles.container,
        safePadding,
        showRestored ? styles.restoredContainer : styles.offlineContainer,
      ]}
    >
      <Feather
        name={showRestored ? 'wifi' : 'wifi-off'}
        size={13}
        color={showRestored ? COLORS.successDark : COLORS.dangerDark}
      />
      <Text style={[styles.text, showRestored ? styles.restoredText : styles.offlineText]}>
        {showRestored
          ? t('components.offlineRestored')
          : t('components.offlineBanner')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderBottomWidth: 1,
  },
  offlineContainer: {
    backgroundColor: COLORS.dangerSoft,
    borderBottomColor: COLORS.dangerBorder,
  },
  restoredContainer: {
    backgroundColor: COLORS.successSoft,
    borderBottomColor: COLORS.successBorder,
  },
  text: {
    fontSize: 12,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'center',
  },
  offlineText: {
    color: COLORS.dangerInkOnSoft,
  },
  restoredText: {
    color: COLORS.successInkOnSoft,
  },
});
