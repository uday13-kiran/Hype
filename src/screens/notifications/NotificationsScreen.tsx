import { Ionicons } from '@expo/vector-icons';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { CompositeScreenProps } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Image } from 'expo-image';
import React from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '../../components/Avatar';
import { EmptyState, ErrorState, LoadingView } from '../../components/StateViews';
import { useNotifications } from '../../context/NotificationsContext';
import { colors, radii, spacing, typography } from '../../theme/tokens';
import {
  MainTabParamList,
  NotificationItem,
  RootStackParamList,
} from '../../types';
import { getOptimizedImageUrl } from '../../utils/cloudinary';
import { formatRelativeTime } from '../../utils/formatters';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'NotificationsTab'>,
  NativeStackScreenProps<RootStackParamList>
>;

export function NotificationsScreen({ navigation }: Props) {
  const {
    notifications,
    unreadCount,
    loading,
    error,
    markAsRead,
    markAllAsRead,
    retry,
  } = useNotifications();

  const handleOpenNotification = (item: NotificationItem) => {
    if (!item.isRead) {
      markAsRead(item.id).catch(() => {});
    }

    if (item.type === 'follow') {
      navigation.navigate('UserProfile', { userId: item.senderId });
    } else if (item.postId) {
      navigation.navigate('PostDetail', { postId: item.postId });
    }
  };

  const renderBadgeIcon = (item: NotificationItem) => {
    if (item.type === 'like') {
      return (
        <View style={[styles.typeBadge, { backgroundColor: colors.accentCoral }]}>
          <Ionicons name="heart" size={11} color="#FFFFFF" />
        </View>
      );
    }
    if (item.type === 'comment') {
      return (
        <View style={[styles.typeBadge, { backgroundColor: colors.primary }]}>
          <Ionicons name="chatbubble" size={10} color="#FFFFFF" />
        </View>
      );
    }
    return (
      <View style={[styles.typeBadge, { backgroundColor: colors.primaryMuted }]}>
        <Ionicons name="person-add" size={10} color="#FFFFFF" />
      </View>
    );
  };

  const getDescription = (item: NotificationItem) => {
    const senderName = item.sender?.displayName ?? 'Someone';
    if (item.type === 'like') return `${senderName} liked your post`;
    if (item.type === 'comment') return `${senderName} commented on your post`;
    return `${senderName} started following you`;
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Notifications</Text>
          {unreadCount > 0 && (
            <Text style={styles.subtitle}>{unreadCount} unread updates</Text>
          )}
        </View>

        {unreadCount > 0 && (
          <TouchableOpacity
            style={styles.markAllBtn}
            onPress={() => markAllAsRead().catch(() => {})}
          >
            <Text style={styles.markAllText}>Mark all read</Text>
          </TouchableOpacity>
        )}
      </View>

      {loading && notifications.length === 0 ? (
        <LoadingView label="Loading notifications..." />
      ) : error && notifications.length === 0 ? (
        <ErrorState message={error} onRetry={retry} />
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.card, !item.isRead && styles.cardUnread]}
              activeOpacity={0.8}
              onPress={() => handleOpenNotification(item)}
            >
              <View style={styles.avatarWrap}>
                <Avatar
                  uri={item.sender?.photoURL}
                  name={item.sender?.displayName}
                  size={44}
                />
                {renderBadgeIcon(item)}
              </View>

              <View style={styles.textCol}>
                <Text style={styles.messageText} numberOfLines={2}>
                  {getDescription(item)}
                </Text>
                <Text style={styles.timeText}>
                  {formatRelativeTime(item.createdAt)}
                </Text>
              </View>

              {item.post?.imageUrl ? (
                <Image
                  source={{
                    uri: getOptimizedImageUrl(item.post.imageUrl, {
                      width: 140,
                      height: 140,
                      crop: 'fill',
                    }),
                  }}
                  style={styles.thumb}
                  contentFit="cover"
                />
              ) : (
                !item.isRead && <View style={styles.unreadDot} />
              )}
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <EmptyState
              icon="notifications-outline"
              title="All caught up"
              message="Likes, comments, and new followers will appear here in real time."
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: spacing.md,
  },
  title: {
    ...typography.screenTitle,
  },
  subtitle: {
    ...typography.micro,
    color: colors.primary,
    marginTop: 2,
  },
  markAllBtn: {
    backgroundColor: colors.primaryLight,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
  },
  markAllText: {
    color: colors.primary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
    flexGrow: 1,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  cardUnread: {
    backgroundColor: colors.primaryLight,
    borderColor: '#C5DBD0',
  },
  avatarWrap: {
    position: 'relative',
  },
  typeBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.surface,
  },
  textCol: {
    flex: 1,
    marginLeft: spacing.md,
    marginRight: spacing.sm,
  },
  messageText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
    lineHeight: 19,
  },
  timeText: {
    ...typography.micro,
    marginTop: 3,
  },
  thumb: {
    width: 46,
    height: 46,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceMuted,
  },
  unreadDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: colors.primary,
  },
});
