import React, { useEffect, useRef, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DefaultTheme, createNavigationContainerRef } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View, StyleSheet, Platform, LogBox, ActivityIndicator } from 'react-native';
import * as Notifications from 'expo-notifications';
import { Feather } from '@expo/vector-icons';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { initDatabase } from './src/database/schema';
import { ensureGeminiKeysInitialized } from './src/services/api';
import { useFieldStore } from './src/store/fieldStore';
import { useLocaleStore } from './src/store/localeStore';
import { useTranslation } from './src/i18n';
import { requestNotificationPermission, syncAllSmartNotifications } from './src/services/notifications';
import { initNetworkListener } from './src/services/network';
import { OfflineNotice } from './src/components/OfflineNotice';
import { createNotificationResponseRouter, RootTabName } from './src/utils/notificationRouting';
import { runAppBootstrap } from './src/utils/appBootstrap';
import { COLORS } from './src/theme/tokens';
import { HomeScreen } from './src/screens/HomeScreen';
import { ConversationScreen } from './src/screens/ConversationScreen';
import { QuestScreen } from './src/screens/QuestScreen';
import { FieldScreen } from './src/screens/FieldScreen';
import { VocabScreen } from './src/screens/VocabScreen';
import { AiChatScreen } from './src/screens/AiChatScreen';

// Ẩn các cảnh báo môi trường thử nghiệm Expo Go không ảnh hưởng tính năng
LogBox.ignoreLogs([
  'expo-notifications:',
  '`expo-notifications` functionality is not fully supported in Expo Go',
  'SafeAreaView has been deprecated',
  'Method readAsStringAsync imported from "expo-file-system" is deprecated',
]);

type RootTabParamList = Record<RootTabName, undefined>;

const navigationRef = createNavigationContainerRef<RootTabParamList>();

const Tab = createBottomTabNavigator<RootTabParamList>();

// Theme sáng, tươi tắn, phong cách hoạt hình (Cartoon Pastel)
const NAV_THEME = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: COLORS.canvas,
    card: COLORS.surface,
    border: COLORS.borderSubtle,
    primary: COLORS.primary,
    text: COLORS.textPrimary,
  },
};

export default function App() {
  const [isReady, setIsReady] = useState(false);
  const { t } = useTranslation();
  const notificationRouterRef = useRef(
    createNotificationResponseRouter({
      isReady: () => navigationRef.isReady(),
      navigate: (target) => navigationRef.navigate(target),
    })
  );

  useEffect(() => {
    function setup() {
      return runAppBootstrap({
        initDatabase,
        hydrateLocale: () => useLocaleStore.getState().hydrate(),
        markLocaleDbFailure: (err) => useLocaleStore.getState().markDbInitFailure(err),
        initGeminiKeys: ensureGeminiKeysInitialized,
        loadFieldStore: () => useFieldStore.getState().load(),
        requestNotificationPermission,
        syncNotifications: syncAllSmartNotifications,
        handleInitialNotification: async () => {
          const lastResponse = await Notifications.getLastNotificationResponseAsync();
          notificationRouterRef.current.handleResponse(lastResponse);
        },
        onReady: () => setIsReady(true),
        onError: (stage, err) => console.error(`Setup error (${stage}):`, err),
      });
    }
    setup();

    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      notificationRouterRef.current.handleResponse(response);
    });

    const unsubNetwork = initNetworkListener();

    return () => {
      sub.remove();
      unsubNetwork();
    };
  }, []);

  if (!isReady) {
    return (
      <View style={styles.loadingContainer}>
        <StatusBar style="dark" />
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <OfflineNotice />
      <NavigationContainer
        ref={navigationRef}
        theme={NAV_THEME}
        onReady={() => notificationRouterRef.current.flushPendingRoute()}
      >
        <Tab.Navigator
          screenOptions={{
            headerShown: false,
            tabBarStyle: {
              backgroundColor: '#FFFFFF',
              borderTopColor: '#F1F5F9',
              borderTopWidth: 2,
              height: Platform.OS === 'ios' ? 86 : 66,
              paddingBottom: Platform.OS === 'ios' ? 24 : 8,
              paddingTop: 6,
              shadowColor: '#0F172A',
              shadowOffset: { width: 0, height: -4 },
              shadowOpacity: 0.05,
              shadowRadius: 12,
              elevation: 8,
            },
            tabBarActiveTintColor: COLORS.primary,
            tabBarInactiveTintColor: COLORS.textPlaceholder,
            tabBarLabelStyle: {
              fontSize: 11,
              fontWeight: '700',
              marginTop: 2,
            },
          }}
        >
          <Tab.Screen
            name="Conversation"
            component={ConversationScreen}
            options={{
              tabBarLabel: t('tabs.conversation'),
              tabBarIcon: ({ color, focused }) => (
                <View style={[styles.tabIconWrap, focused && styles.tabIconWrapActive]}>
                  <Feather name="message-circle" size={19} color={color} />
                </View>
              ),
            }}
          />

          <Tab.Screen
            name="AiChat"
            component={AiChatScreen}
            options={{
              tabBarLabel: t('tabs.aiChat'),
              tabBarIcon: ({ color, focused }) => (
                <View style={[styles.tabIconWrap, focused && styles.tabIconWrapActive]}>
                  <Feather name="message-square" size={19} color={color} />
                </View>
              ),
            }}
          />

          <Tab.Screen
            name="Home"
            component={HomeScreen}
            options={{
              tabBarLabel: t('tabs.home'),
              tabBarIcon: ({ color, focused }) => (
                <View style={[styles.tabIconWrap, focused && styles.tabIconWrapActive]}>
                  <Feather name="mic" size={19} color={color} />
                </View>
              ),
            }}
          />

          <Tab.Screen
            name="Vocab"
            component={VocabScreen}
            options={{
              tabBarLabel: t('tabs.vocab'),
              tabBarIcon: ({ color, focused }) => (
                <View style={[styles.tabIconWrap, focused && styles.tabIconWrapActive]}>
                  <Feather name="book-open" size={19} color={color} />
                </View>
              ),
            }}
          />

          <Tab.Screen
            name="Quests"
            component={QuestScreen}
            options={{
              tabBarLabel: t('tabs.quests'),
              tabBarIcon: ({ color, focused }) => (
                <View style={[styles.tabIconWrap, focused && styles.tabIconWrapActive]}>
                  <Feather name="award" size={19} color={color} />
                </View>
              ),
            }}
          />

          <Tab.Screen
            name="Field"
            component={FieldScreen}
            options={{
              tabBarLabel: t('tabs.field'),
              tabBarIcon: ({ color, focused }) => (
                <View style={[styles.tabIconWrap, focused && styles.tabIconWrapActive]}>
                  <Feather name="briefcase" size={19} color={color} />
                </View>
              ),
            }}
          />
        </Tab.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: COLORS.canvas,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabIconWrapActive: {
    backgroundColor: '#EEF2FF',
  },
});
