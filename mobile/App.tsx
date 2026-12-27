import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
  createNavigationContainerRef,
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useAuthStore } from './src/store/authStore';
import { useTheme, useThemeStore } from './src/store/themeStore';
import { mobileNotificationService } from './src/services/notificationService';
import { RootStackParamList } from './src/types';
import { ToastProvider } from './src/components/common/ToastProvider';
import { LoginScreen } from './src/screens/LoginScreen';
import { RegisterScreen } from './src/screens/RegisterScreen';
import { DashboardScreen } from './src/screens/DashboardScreen';
import { DocumentEditorScreen } from './src/screens/DocumentEditorScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();
const navigationRef = createNavigationContainerRef<RootStackParamList>();

function AppNavigator() {
  const { user, isInitialized, initializeAuth } = useAuthStore();
  const initializeTheme = useThemeStore((s) => s.initializeTheme);
  const { colors, isDark } = useTheme();

  useEffect(() => {
    void initializeTheme();
    void initializeAuth();
  }, [initializeAuth, initializeTheme]);

  useEffect(() => {
    if (!user) return;
    void mobileNotificationService.registerForPushNotifications();

    const sub = mobileNotificationService.addNotificationResponseListener((payload) => {
      if (
        payload.documentId &&
        payload.type !== 'access_removed' &&
        payload.type !== 'doc_deleted' &&
        navigationRef.isReady()
      ) {
        navigationRef.navigate('DocumentEditor', { id: payload.documentId });
      }
    });

    return () => {
      sub.remove();
    };
  }, [user]);

  if (!isInitialized) {
    return (
      <View style={[styles.splash, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const navTheme = isDark
    ? {
        ...DarkTheme,
        colors: {
          ...DarkTheme.colors,
          background: colors.background,
          card: colors.surface,
          text: colors.text,
          border: colors.border,
          primary: colors.primary,
        },
      }
    : {
        ...DefaultTheme,
        colors: {
          ...DefaultTheme.colors,
          background: colors.background,
          card: colors.surface,
          text: colors.text,
          border: colors.border,
          primary: colors.primary,
        },
      };

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <NavigationContainer ref={navigationRef} theme={navTheme}>
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          {user ? (
            <>
              <Stack.Screen name="Dashboard" component={DashboardScreen} />
              <Stack.Screen name="DocumentEditor" component={DocumentEditorScreen} />
              <Stack.Screen name="Profile" component={ProfileScreen} />
            </>
          ) : (
            <>
              <Stack.Screen name="Login" component={LoginScreen} />
              <Stack.Screen name="Register" component={RegisterScreen} />
            </>
          )}
        </Stack.Navigator>
      </NavigationContainer>
    </>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ToastProvider>
        <AppNavigator />
      </ToastProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
