import { Ionicons } from '@expo/vector-icons';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { CompositeScreenProps } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '../../components/Avatar';
import { HypeLogo } from '../../components/HypeLogo';
import { PostCard } from '../../components/PostCard';
import { PostOptionsSheet } from '../../components/PostOptionsSheet';
import { ShareSheet } from '../../components/ShareSheet';
import { EmptyState, ErrorState, LoadingView } from '../../components/StateViews';
import { useAuth } from '../../context/AuthContext';
import { useChat } from '../../context/ChatContext';
import {
  FeedCursor,
  fetchMoreFeedPosts,
  subscribeToFeed,
} from '../../services/postService';
import { colors, radii, spacing } from '../../theme/tokens';
import {
  FeedTab,
  MainTabParamList,
  PostWithAuthor,
  RootStackParamList,
} from '../../types';
import { getFriendlyErrorMessage } from '../../utils/errors';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'HomeTab'>,
  NativeStackScreenProps<RootStackParamList>
>;

const PAGE_SIZE = 15;

const FEED_TABS: { key: FeedTab; label: string }[] = [
  { key: 'forYou', label: 'For You' },
  { key: 'following', label: 'Following' },
  { key: 'trending', label: 'Trending' },
];

export function HomeScreen({ navigation }: Props) {
  const { user, profile, followingIds } = useAuth();
  const { totalUnreadCount } = useChat();

  const uid = user?.uid ?? '';
  const [activeTab, setActiveTab] = useState<FeedTab>('forYou');
  const [reloadKey, setReloadKey] = useState(0);
  const feedKey = `${activeTab}:${reloadKey}:${uid}:${followingIds.join(',')}`;

  const [feedState, setFeedState] = useState<{
    key: string;
    posts: PostWithAuthor[];
    lastCursor: FeedCursor;
    hasMore: boolean;
    error: string | null;
  }>({
    key: '',
    posts: [],
    lastCursor: null,
    hasMore: false,
    error: null,
  });
  const [extraPosts, setExtraPosts] = useState<{
    key: string;
    posts: PostWithAuthor[];
    lastCursor: FeedCursor;
    hasMore: boolean;
  }>({
    key: '',
    posts: [],
    lastCursor: null,
    hasMore: false,
  });
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const [shareTarget, setShareTarget] = useState<PostWithAuthor | null>(null);
  const [optionsTarget, setOptionsTarget] = useState<PostWithAuthor | null>(null);

  useEffect(() => {
    if (!uid) return;

    const currentKey = `${activeTab}:${reloadKey}:${uid}:${followingIds.join(',')}`;
    const unsubscribe = subscribeToFeed(
      activeTab,
      followingIds,
      PAGE_SIZE,
      (posts, cursor, moreAvailable) => {
        setFeedState({
          key: currentKey,
          posts,
          lastCursor: cursor,
          hasMore: moreAvailable,
          error: null,
        });
        setRefreshing(false);
      },
      (err) => {
        setFeedState((prev) => ({
          key: currentKey,
          posts: prev.key === currentKey ? prev.posts : [],
          lastCursor: null,
          hasMore: false,
          error: getFriendlyErrorMessage(err, 'Could not load feed.'),
        }));
        setRefreshing(false);
      }
    );

    return () => {
      unsubscribe();
    };
  }, [activeTab, followingIds, reloadKey, uid]);

  const loading = Boolean(uid) && feedState.key !== feedKey;
  const error = feedState.key === feedKey ? feedState.error : null;
  const activeExtra = extraPosts.key === feedKey ? extraPosts : null;
  const lastCursor = activeExtra ? activeExtra.lastCursor : feedState.lastCursor;
  const hasMore = activeExtra ? activeExtra.hasMore : feedState.hasMore;

  const combinedPosts = React.useMemo(() => {
    const basePosts = feedState.key === feedKey ? feedState.posts : [];
    const paginated = activeExtra ? activeExtra.posts : [];
    if (paginated.length === 0) return basePosts;
    const seen = new Set(basePosts.map((p) => p.id));
    const dedupedExtra = paginated.filter((p) => !seen.has(p.id));
    return [...basePosts, ...dedupedExtra];
  }, [activeExtra, feedKey, feedState.key, feedState.posts]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    setReloadKey((k) => k + 1);
  }, []);

  const handleLoadMore = useCallback(async () => {
    if (
      activeTab === 'following' ||
      !hasMore ||
      loadingMore ||
      loading ||
      !lastCursor
    ) {
      return;
    }

    setLoadingMore(true);
    try {
      const next = await fetchMoreFeedPosts(activeTab, lastCursor, PAGE_SIZE);
      setExtraPosts((prev) => ({
        key: feedKey,
        posts: prev.key === feedKey ? [...prev.posts, ...next.posts] : next.posts,
        lastCursor: next.lastCursor,
        hasMore: next.hasMore,
      }));
    } catch {
      // Silently ignore end-reached transient error; user can scroll again
    } finally {
      setLoadingMore(false);
    }
  }, [activeTab, feedKey, hasMore, lastCursor, loading, loadingMore]);

  const openProfile = (targetUserId: string) => {
    if (targetUserId === user?.uid) {
      navigation.navigate('ProfileTab');
    } else {
      navigation.navigate('UserProfile', { userId: targetUserId });
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Top Brand Header matching reference layout */}
      <View style={styles.topHeader}>
        <TouchableOpacity
          style={styles.headerIconBtn}
          onPress={() => navigation.navigate('ProfileTab')}
          activeOpacity={0.8}
          accessibilityLabel="Open my profile"
        >
          <Avatar
            uri={profile?.photoURL}
            name={profile?.displayName || user?.displayName}
            size={38}
            borderColor={colors.primary}
          />
        </TouchableOpacity>

        <HypeLogo width={116} height={38} />

        <TouchableOpacity
          style={styles.headerIconBtn}
          onPress={() => navigation.navigate('ChatList')}
          accessibilityLabel="Open chats"
        >
          <Ionicons
            name="chatbubble-ellipses-outline"
            size={23}
            color={colors.primary}
          />
          {totalUnreadCount > 0 && <View style={styles.chatBadgeDot} />}
        </TouchableOpacity>
      </View>

      {/* Filter Pill Strip + Search Icon */}
      <View style={styles.filterBar}>
        <View style={styles.pillsRow}>
          {FEED_TABS.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[styles.pill, active && styles.pillActive]}
                onPress={() => setActiveTab(tab.key)}
                activeOpacity={0.8}
              >
                <Text style={[styles.pillText, active && styles.pillTextActive]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <TouchableOpacity
          style={styles.searchBtn}
          onPress={() => navigation.navigate('ExploreTab')}
          hitSlop={8}
          accessibilityLabel="Search users and posts"
        >
          <Ionicons name="search-outline" size={23} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Feed Content */}
      {loading && combinedPosts.length === 0 ? (
        <LoadingView label="Loading feed..." />
      ) : error && combinedPosts.length === 0 ? (
        <ErrorState message={error} onRetry={handleRefresh} />
      ) : (
        <FlatList
          data={combinedPosts}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.4}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          renderItem={({ item }) => (
            <PostCard
              post={item}
              onPressPost={(post) =>
                navigation.navigate('PostDetail', { postId: post.id })
              }
              onPressAuthor={openProfile}
              onPressShare={(post) => setShareTarget(post)}
              onPressOptions={(post) => setOptionsTarget(post)}
            />
          )}
          ListEmptyComponent={
            activeTab === 'following' ? (
              <EmptyState
                icon="people-outline"
                title="Your Following feed is quiet"
                message="Follow creators in Explore to see their latest posts right here."
                actionLabel="Discover Creators"
                onAction={() => navigation.navigate('ExploreTab')}
              />
            ) : (
              <EmptyState
                icon="camera-outline"
                title="No posts yet"
                message="Be the first to share a photo moment on Hype."
                actionLabel="Create a Post"
                onAction={() => navigation.navigate('CreateTab')}
              />
            )
          }
          ListFooterComponent={
            loadingMore ? (
              <View style={styles.footerLoader}>
                <ActivityIndicator size="small" color={colors.primary} />
              </View>
            ) : (
              <View style={{ height: spacing.md }} />
            )
          }
        />
      )}

      <ShareSheet
        visible={Boolean(shareTarget)}
        post={shareTarget}
        onClose={() => setShareTarget(null)}
      />

      <PostOptionsSheet
        visible={Boolean(optionsTarget)}
        post={optionsTarget}
        onClose={() => setOptionsTarget(null)}
        onOpenShare={(post) => setShareTarget(post)}
        onOpenProfile={openProfile}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
  },
  headerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  chatBadgeDot: {
    position: 'absolute',
    top: 7,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.accentCoral,
    borderWidth: 1.5,
    borderColor: colors.background,
  },
  filterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  pillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flex: 1,
  },
  pill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: radii.pill,
  },
  pillActive: {
    backgroundColor: colors.primary,
  },
  pillText: {
    fontSize: 14.5,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  pillTextActive: {
    color: colors.textOnPrimary,
    fontWeight: '700',
  },
  searchBtn: {
    padding: spacing.xs,
    marginLeft: spacing.sm,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    flexGrow: 1,
  },
  footerLoader: {
    paddingVertical: spacing.lg,
    alignItems: 'center',
  },
});
