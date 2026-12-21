import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Image } from 'expo-image';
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
import { PostCard } from '../../components/PostCard';
import { PostOptionsSheet } from '../../components/PostOptionsSheet';
import { ShareSheet } from '../../components/ShareSheet';
import { EmptyState, ErrorState, LoadingView } from '../../components/StateViews';
import { useAuth } from '../../context/AuthContext';
import { useChat } from '../../context/ChatContext';
import { useToast } from '../../context/ToastContext';
import { getUserPosts } from '../../services/postService';
import { getUserCounts, getUserProfile } from '../../services/userService';
import { colors, radii, shadows, spacing, typography } from '../../theme/tokens';
import {
  PostWithAuthor,
  RootStackParamList,
  UserCounts,
  UserProfile,
} from '../../types';
import { getOptimizedImageUrl } from '../../utils/cloudinary';
import { getFriendlyErrorMessage } from '../../utils/errors';
import { formatCompactCount } from '../../utils/formatters';

type Props = NativeStackScreenProps<RootStackParamList, 'UserProfile'>;

export function UserProfileScreen({ route, navigation }: Props) {
  const { userId } = route.params;
  const { user, followingSet, toggleFollow } = useAuth();
  const { openOrCreateConversationForUser } = useChat();
  const { showToast } = useToast();

  const [targetProfile, setTargetProfile] = useState<UserProfile | null>(null);
  const [posts, setPosts] = useState<PostWithAuthor[]>([]);
  const [counts, setCounts] = useState<UserCounts>({
    posts: 0,
    followers: 0,
    following: 0,
  });
  const [viewMode, setViewMode] = useState<'grid' | 'feed'>('grid');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [followBusy, setFollowBusy] = useState(false);

  const [shareTarget, setShareTarget] = useState<PostWithAuthor | null>(null);
  const [optionsTarget, setOptionsTarget] = useState<PostWithAuthor | null>(null);

  const uid = user?.uid ?? '';
  const isFollowing = followingSet.has(userId);
  const isSelf = uid === userId;

  const loadProfileData = useCallback(async () => {
    if (!uid) return;
    setError(null);
    try {
      const [loadedProfile, loadedPosts, loadedCounts] = await Promise.all([
        getUserProfile(userId, true),
        getUserPosts(userId, uid, isFollowing, 40),
        getUserCounts(userId, uid, isFollowing),
      ]);
      setTargetProfile(loadedProfile);
      setPosts(loadedPosts);
      setCounts(loadedCounts);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Unable to load user profile.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isFollowing, uid, userId]);

  useEffect(() => {
    if (!uid) return;
    let active = true;
    Promise.all([
      getUserProfile(userId, true),
      getUserPosts(userId, uid, isFollowing, 40),
      getUserCounts(userId, uid, isFollowing),
    ])
      .then(([loadedProfile, loadedPosts, loadedCounts]) => {
        if (!active) return;
        setTargetProfile(loadedProfile);
        setPosts(loadedPosts);
        setCounts(loadedCounts);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          getFriendlyErrorMessage(err, 'Unable to load user profile.')
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isFollowing, uid, userId]);

  const handleToggleFollow = async () => {
    if (followBusy || isSelf) return;
    setFollowBusy(true);
    try {
      const nowFollowing = await toggleFollow(userId);
      setCounts((prev) => ({
        ...prev,
        followers: Math.max(0, prev.followers + (nowFollowing ? 1 : -1)),
      }));
      showToast(
        nowFollowing
          ? `Following ${targetProfile?.displayName ?? 'creator'}`
          : 'Unfollowed',
        'info'
      );
    } catch (err) {
      showToast(
        getFriendlyErrorMessage(err, 'Could not update follow status.'),
        'error'
      );
    } finally {
      setFollowBusy(false);
    }
  };

  const handleMessage = async () => {
    if (!targetProfile) return;
    try {
      const convId = await openOrCreateConversationForUser(targetProfile);
      navigation.navigate('ChatConversation', { conversationId: convId });
    } catch (error) {
      showToast(
        getFriendlyErrorMessage(error, 'Could not open this conversation.'),
        'error'
      );
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.headerBar}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {targetProfile?.displayName || 'Profile'}
        </Text>
        <View style={styles.backBtn} />
      </View>

      {loading ? (
        <LoadingView label="Loading profile..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadProfileData} />
      ) : !targetProfile ? (
        <EmptyState
          icon="person-outline"
          title="User not found"
          message="This profile could not be loaded."
          actionLabel="Go Back"
          onAction={() => navigation.goBack()}
        />
      ) : (
        <FlatList
          key={viewMode}
          data={posts}
          numColumns={viewMode === 'grid' ? 3 : 1}
          keyExtractor={(item) => item.id}
          columnWrapperStyle={viewMode === 'grid' ? styles.gridRow : undefined}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadProfileData();
              }}
              tintColor={colors.primary}
            />
          }
          ListHeaderComponent={
            <View>
              <View style={styles.profileCard}>
                <Avatar
                  uri={targetProfile.photoURL}
                  name={targetProfile.displayName}
                  size={82}
                  borderColor={colors.primary}
                />
                <Text style={styles.displayName}>
                  {targetProfile.displayName}
                </Text>
                {Boolean(targetProfile.bio) && (
                  <Text style={styles.bio}>{targetProfile.bio}</Text>
                )}

                <View style={styles.statsRow}>
                  <View style={styles.statBox}>
                    <Text style={styles.statNumber}>
                      {formatCompactCount(counts.posts)}
                    </Text>
                    <Text style={styles.statLabel}>Posts</Text>
                  </View>

                  <View style={styles.statDivider} />

                  <TouchableOpacity
                    style={styles.statBox}
                    onPress={() =>
                      navigation.navigate('FollowList', {
                        userId,
                        mode: 'followers',
                        title: `${targetProfile.displayName} • Followers`,
                      })
                    }
                  >
                    <Text style={styles.statNumber}>
                      {formatCompactCount(counts.followers)}
                    </Text>
                    <Text style={styles.statLabel}>Followers</Text>
                  </TouchableOpacity>

                  <View style={styles.statDivider} />

                  <TouchableOpacity
                    style={styles.statBox}
                    onPress={() =>
                      navigation.navigate('FollowList', {
                        userId,
                        mode: 'following',
                        title: `${targetProfile.displayName} • Following`,
                      })
                    }
                  >
                    <Text style={styles.statNumber}>
                      {formatCompactCount(counts.following)}
                    </Text>
                    <Text style={styles.statLabel}>Following</Text>
                  </TouchableOpacity>
                </View>

                {!isSelf && (
                  <View style={styles.actionRow}>
                    <TouchableOpacity
                      style={[
                        styles.followBtn,
                        isFollowing && styles.followingBtn,
                      ]}
                      onPress={handleToggleFollow}
                      disabled={followBusy}
                    >
                      {followBusy ? (
                        <ActivityIndicator
                          size="small"
                          color={
                            isFollowing ? colors.primary : colors.textOnPrimary
                          }
                        />
                      ) : (
                        <Text
                          style={[
                            styles.followText,
                            isFollowing && styles.followingText,
                          ]}
                        >
                          {isFollowing ? 'Following' : 'Follow'}
                        </Text>
                      )}
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.msgBtn}
                      onPress={handleMessage}
                    >
                      <Ionicons
                        name="chatbubble-outline"
                        size={17}
                        color={colors.primary}
                      />
                      <Text style={styles.msgText}>Message</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>

              <View style={styles.modeBar}>
                <TouchableOpacity
                  style={[
                    styles.modeTab,
                    viewMode === 'grid' && styles.modeTabActive,
                  ]}
                  onPress={() => setViewMode('grid')}
                >
                  <Ionicons
                    name="grid-outline"
                    size={18}
                    color={
                      viewMode === 'grid' ? colors.primary : colors.textMuted
                    }
                  />
                  <Text
                    style={[
                      styles.modeText,
                      viewMode === 'grid' && styles.modeTextActive,
                    ]}
                  >
                    Grid
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.modeTab,
                    viewMode === 'feed' && styles.modeTabActive,
                  ]}
                  onPress={() => setViewMode('feed')}
                >
                  <Ionicons
                    name="albums-outline"
                    size={18}
                    color={
                      viewMode === 'feed' ? colors.primary : colors.textMuted
                    }
                  />
                  <Text
                    style={[
                      styles.modeText,
                      viewMode === 'feed' && styles.modeTextActive,
                    ]}
                  >
                    Cards
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          }
          renderItem={({ item }) =>
            viewMode === 'grid' ? (
              <TouchableOpacity
                style={styles.gridTile}
                onPress={() =>
                  navigation.navigate('PostDetail', { postId: item.id })
                }
              >
                <Image
                  source={{
                    uri: getOptimizedImageUrl(item.imageUrl, {
                      width: 360,
                      height: 360,
                      crop: 'fill',
                    }),
                  }}
                  style={styles.gridImage}
                  contentFit="cover"
                />
              </TouchableOpacity>
            ) : (
              <PostCard
                post={item}
                onPressPost={(post) =>
                  navigation.navigate('PostDetail', { postId: post.id })
                }
                onPressAuthor={() => {}}
                onPressShare={(post) => setShareTarget(post)}
                onPressOptions={(post) => setOptionsTarget(post)}
              />
            )
          }
          ListEmptyComponent={
            <EmptyState
              icon="images-outline"
              title="No visible posts"
              message="Posts shared publicly or with followers will appear here."
            />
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
        onOpenProfile={() => {}}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    ...typography.sectionTitle,
    flex: 1,
    textAlign: 'center',
  },
  listContent: {
    padding: spacing.lg,
    flexGrow: 1,
  },
  profileCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    alignItems: 'center',
    marginBottom: spacing.md,
    ...shadows.card,
  },
  displayName: {
    ...typography.screenTitle,
    marginTop: spacing.md,
  },
  bio: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    marginTop: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.divider,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  statLabel: {
    ...typography.micro,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 24,
    backgroundColor: colors.divider,
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    width: '100%',
    marginTop: spacing.lg,
  },
  followBtn: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: radii.md,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  followingBtn: {
    backgroundColor: colors.primaryLight,
  },
  followText: {
    color: colors.textOnPrimary,
    fontSize: 14.5,
    fontWeight: '700',
  },
  followingText: {
    color: colors.primary,
  },
  msgBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingVertical: 11,
  },
  msgText: {
    color: colors.primary,
    fontSize: 14.5,
    fontWeight: '700',
  },
  modeBar: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 4,
    marginBottom: spacing.md,
  },
  modeTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: radii.sm,
  },
  modeTabActive: {
    backgroundColor: colors.primaryLight,
  },
  modeText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.textMuted,
  },
  modeTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  gridRow: {
    gap: 6,
    marginBottom: 6,
  },
  gridTile: {
    flex: 1 / 3,
    aspectRatio: 1,
    borderRadius: radii.sm,
    overflow: 'hidden',
    backgroundColor: colors.surfaceMuted,
  },
  gridImage: {
    width: '100%',
    height: '100%',
  },
});
