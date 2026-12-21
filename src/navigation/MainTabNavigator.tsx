import { Ionicons } from '@expo/vector-icons';
import {
  BottomTabBarProps,
  createBottomTabNavigator,
} from '@react-navigation/bottom-tabs';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useNotifications } from '../context/NotificationsContext';
import { CreatePostScreen } from '../screens/create/CreatePostScreen';
import { ExploreScreen } from '../screens/explore/ExploreScreen';
import { HomeScreen } from '../screens/home/HomeScreen';
import { NotificationsScreen } from '../screens/notifications/NotificationsScreen';
import { ProfileScreen } from '../screens/profile/ProfileScreen';
import { colors, radii, shadows, spacing } from '../theme/tokens';
import { MainTabParamList } from '../types';

const Tab = createBottomTabNavigator<MainTabParamList>();

function HypeBottomTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { unreadCount } = useNotifications();

  return (
    <View
      style={[
        styles.tabBarContainer,
        { paddingBottom: Math.max(insets.bottom, spacing.sm) },
      ]}
    >
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const isFocused = state.index === index;

        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!isFocused && !event.defaultPrevented) {
            navigation.navigate(route.name);
          }
        };

        if (route.name === 'CreateTab') {
          return (
            <TouchableOpacity
              key={route.key}
              style={styles.createSlot}
              activeOpacity={0.85}
              onPress={onPress}
              accessibilityRole="button"
              accessibilityLabel="Create post"
            >
              <View style={styles.createButton}>
                <Ionicons name="add" size={28} color={colors.textOnPrimary} />
              </View>
            </TouchableOpacity>
          );
        }

        let iconName: keyof typeof Ionicons.glyphMap = 'home-outline';
        let label = 'Home';

        if (route.name === 'HomeTab') {
          iconName = isFocused ? 'home' : 'home-outline';
          label = 'Home';
        } else if (route.name === 'ExploreTab') {
          iconName = isFocused ? 'compass' : 'compass-outline';
          label = 'Explore';
        } else if (route.name === 'NotificationsTab') {
          iconName = isFocused ? 'notifications' : 'notifications-outline';
          label = 'Notifications';
        } else if (route.name === 'ProfileTab') {
          iconName = isFocused ? 'person' : 'person-outline';
          label = 'Profile';
        }

        return (
          <TouchableOpacity
            key={route.key}
            accessibilityRole="button"
            accessibilityState={isFocused ? { selected: true } : {}}
            accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
            onPress={onPress}
            style={styles.tabItem}
            activeOpacity={0.75}
          >
            <View style={styles.iconWrap}>
              <Ionicons
                name={iconName}
                size={23}
                color={isFocused ? colors.primary : colors.textPrimary}
              />
              {route.name === 'NotificationsTab' && unreadCount > 0 && (
                <View style={styles.unreadDot} />
              )}
            </View>
            <Text
              style={[
                styles.tabLabel,
                isFocused && styles.tabLabelFocused,
              ]}
              numberOfLines={1}
            >
              {label}
            </Text>
            <View
              style={[
                styles.activeBar,
                isFocused ? styles.activeBarVisible : styles.activeBarHidden,
              ]}
            />
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export function MainTabNavigator() {
  return (
    <Tab.Navigator
      tabBar={(props) => <HypeBottomTabBar {...props} />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tab.Screen name="HomeTab" component={HomeScreen} />
      <Tab.Screen name="ExploreTab" component={ExploreScreen} />
      <Tab.Screen name="CreateTab" component={CreatePostScreen} />
      <Tab.Screen name="NotificationsTab" component={NotificationsScreen} />
      <Tab.Screen name="ProfileTab" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  tabBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.xs,
    ...shadows.tabBar,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
  },
  iconWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    height: 26,
    width: 28,
  },
  unreadDot: {
    position: 'absolute',
    top: 1,
    right: 1,
    width: 8.5,
    height: 8.5,
    borderRadius: 4.5,
    backgroundColor: colors.accentCoral,
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: colors.textSecondary,
    marginTop: 2,
  },
  tabLabelFocused: {
    color: colors.primary,
    fontWeight: '700',
  },
  activeBar: {
    marginTop: 4,
    width: 24,
    height: 2.5,
    borderRadius: radii.pill,
  },
  activeBarVisible: {
    backgroundColor: colors.primary,
  },
  activeBarHidden: {
    backgroundColor: 'transparent',
  },
  createSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -6,
    ...shadows.floating,
  },
});
