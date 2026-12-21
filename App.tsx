import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider } from './src/context/AuthContext';
import { ChatProvider } from './src/context/ChatContext';
import { NotificationsProvider } from './src/context/NotificationsContext';
import { ToastProvider } from './src/context/ToastContext';
import { RootNavigator } from './src/navigation/RootNavigator';

export default function App() {
  return (
    <SafeAreaProvider>
      <ToastProvider>
        <AuthProvider>
          <NotificationsProvider>
            <ChatProvider>
              <StatusBar style="dark" />
              <RootNavigator />
            </ChatProvider>
          </NotificationsProvider>
        </AuthProvider>
      </ToastProvider>
    </SafeAreaProvider>
  );
}
