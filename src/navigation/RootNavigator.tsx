import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';

import { LoadingView, SetupRequiredScreen } from '../components/StateViews';
import { firebaseConfigured } from '../config/firebase';
import { useAuth } from '../context/AuthContext';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { RegisterScreen } from '../screens/auth/RegisterScreen';
import { ChatConversationScreen } from '../screens/chat/ChatConversationScreen';
import { ChatListScreen } from '../screens/chat/ChatListScreen';
import { PostDetailScreen } from '../screens/post/PostDetailScreen';
import { EditProfileScreen } from '../screens/profile/EditProfileScreen';
import { FollowListScreen } from '../screens/profile/FollowListScreen';
import { UserProfileScreen } from '../screens/profile/UserProfileScreen';
import { colors } from '../theme/tokens';
import { AuthStackParamList, RootStackParamList } from '../types';
import { MainTabNavigator } from './MainTabNavigator';

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const RootStack = createNativeStackNavigator<RootStackParamList>();

const HypeNavigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: colors.background,
    card: colors.surface,
    text: colors.textPrimary,
    border: colors.border,
    primary: colors.primary,
  },
};

export function RootNavigator() {
  const { user, initializing } = useAuth();

  if (!firebaseConfigured) {
    return <SetupRequiredScreen />;
  }

  if (initializing) {
    return <LoadingView label="Loading Hype..." />;
  }

  return (
    <NavigationContainer theme={HypeNavigationTheme}>
      {user ? (
        <RootStack.Navigator
          screenOptions={{
            headerShown: false,
            animation: 'slide_from_right',
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <RootStack.Screen name="MainTabs" component={MainTabNavigator} />
          <RootStack.Screen name="PostDetail" component={PostDetailScreen} />
          <RootStack.Screen name="UserProfile" component={UserProfileScreen} />
          <RootStack.Screen
            name="EditProfile"
            component={EditProfileScreen}
            options={{ animation: 'slide_from_bottom' }}
          />
          <RootStack.Screen name="FollowList" component={FollowListScreen} />
          <RootStack.Screen name="ChatList" component={ChatListScreen} />
          <RootStack.Screen
            name="ChatConversation"
            component={ChatConversationScreen}
          />
        </RootStack.Navigator>
      ) : (
        <AuthStack.Navigator
          screenOptions={{
            headerShown: false,
            animation: 'fade',
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <AuthStack.Screen name="Login" component={LoginScreen} />
          <AuthStack.Screen name="Register" component={RegisterScreen} />
        </AuthStack.Navigator>
      )}
    </NavigationContainer>
  );
}
