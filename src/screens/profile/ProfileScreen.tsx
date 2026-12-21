import { Ionicons } from '@expo/vector-icons';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { CompositeScreenProps, useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Image } from 'expo-image';
import React, { useCallback, useState } from 'react';
import {
  Alert,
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
import { EmptyState, LoadingView } from '../../components/StateViews';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getUserPosts } from '../../services/postService';
import { getUserCounts } from '../../services/userService';
import { colors, radii, shadows, spacing, typography } from '../../theme/tokens';
import {
  MainTabParamList,
  PostWithAuthor,
  RootStackParamList,
  UserCounts,
} from '../../types';
import { getOptimizedImageUrl } from '../../utils/cloudinary';
import { getFriendlyErrorMessage } from '../../utils/errors';
import { formatCompactCount } from '../../utils/formatters';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'ProfileTab'>,
  NativeStackScreenProps<RootStackParamList>
>;

export function ProfileScreen({ navigation }: Props) {
  const { user, profile, logout, refreshProfile } = useAuth();
  const { showToast } = useToast();

  const [posts, setPosts] = useState<PostWithAuthor[]>([]);
  const [counts, setCounts] = useState<UserCounts>({
    posts: 0,
    followers: 0,
    following: 0,
  });
  const [viewMode, setViewMode] = useState<'grid' | 'feed'>('grid');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [shareTarget, setShareTarget] = useState<PostWithAuthor | null>(null);
  const [optionsTarget, setOptionsTarget] = useState<PostWithAuthor | null>(null);

  const uid = user?.uid ?? '';
  const loadData = useCallback(async () => {
    if (!uid) return;
    try {
      const [userPosts, userCounts] = await Promise.all([
        getUserPosts(uid, uid, false, 40),
        getUserCounts(uid, uid, false),
        refreshProfile(),
      ]);
      setPosts(userPosts);
      setCounts(userCounts);
    } catch (error) {
      showToast(
        getFriendlyErrorMessage(error, 'Could not load profile details.'),
        'error'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [refreshProfile, showToast, uid]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out of Hype?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          try {
            await logout();
            showToast('Signed out successfully.', 'info');
          } catch (error) {
            showToast(getFriendlyErrorMessage(error, 'Failed to sign out.'), 'error');
          }
        },
      },
    ]);
  };

  if (!user) return null;

  const displayName = profile?.displayName || user.displayName || 'Hype User';

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.topBar}>
        <Text style={styles.screenTitle}>Profile</Text>
        <View style={styles.topActions}>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => navigation.navigate('ChatList')}
            accessibilityLabel="Open chats"
          >
            <Ionicons
              name="chatbubble-ellipses-outline"
              size={21}
              color={colors.primary}
            />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={handleLogout}
            accessibilityLabel="Sign out"
          >
            <Ionicons name="log-out-outline" size={22} color={colors.error} />
          </TouchableOpacity>
        </View>
      </View>

      {loading && posts.length === 0 ? (
        <LoadingView label="Loading your profile..." />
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
                loadData();
              }}
              tintColor={colors.primary}
            />
          }
          ListHeaderComponent={
            <View>
              <View style={styles.profileCard}>
                <Avatar
                  uri={profile?.photoURL}
                  name={displayName}
                  size={84}
                  borderColor={colors.primary}
                />
                <Text style={styles.displayName}>{displayName}</Text>
                <Text style={styles.email}>{profile?.email || user.email}</Text>

                {Boolean(profile?.bio) && (
                  <Text style={styles.bio}>{profile?.bio}</Text>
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
                        userId: user.uid,
                        mode: 'followers',
                        title: 'Followers',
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
                        userId: user.uid,
                        mode: 'following',
                        title: 'Following',
                      })
                    }
                  >
                    <Text style={styles.statNumber}>
                      {formatCompactCount(counts.following)}
                    </Text>
                    <Text style={styles.statLabel}>Following</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.actionRow}>
                  <TouchableOpacity
                    style={styles.editBtn}
                    onPress={() => navigation.navigate('EditProfile')}
                    activeOpacity={0.85}
                  >
                    <Ionicons
                      name="create-outline"
                      size={17}
                      color={colors.textOnPrimary}
                    />
                    <Text style={styles.editBtnText}>Edit Profile</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.newPostBtn}
                    onPress={() => navigation.navigate('CreateTab')}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="add" size={18} color={colors.primary} />
                    <Text style={styles.newPostBtnText}>New Post</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* View Mode Toggle */}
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
                activeOpacity={0.85}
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
                {item.visibility !== 'public' && (
                  <View style={styles.visBadge}>
                    <Ionicons
                      name={
                        item.visibility === 'private'
                          ? 'lock-closed'
                          : 'people'
                      }
                      size={11}
                      color="#FFFFFF"
                    />
                  </View>
                )}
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
              icon="camera-outline"
              title="No posts yet"
              message="Share your first moment to build your Hype grid."
              actionLabel="Create Post"
              onAction={() => navigation.navigate('CreateTab')}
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
        onPostDeleted={(postId) => {
          setPosts((prev) => prev.filter((p) => p.id !== postId));
          setCounts((prev) => ({
            ...prev,
            posts: Math.max(0, prev.posts - 1),
          }));
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
  },
  screenTitle: {
    ...typography.screenTitle,
  },
  topActions: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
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
  email: {
    ...typography.caption,
    marginTop: 2,
  },
  bio: {
    ...typography.body,
    textAlign: 'center',
    marginTop: spacing.sm,
    color: colors.textSecondary,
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
  editBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    borderRadius: radii.md,
    paddingVertical: 11,
  },
  editBtnText: {
    color: colors.textOnPrimary,
    fontWeight: '700',
    fontSize: 14,
  },
  newPostBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: colors.primaryLight,
    borderRadius: radii.md,
    paddingVertical: 11,
  },
  newPostBtnText: {
    color: colors.primary,
    fontWeight: '700',
    fontSize: 14,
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
    position: 'relative',
  },
  gridImage: {
    width: '100%',
    height: '100%',
  },
  visBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(18, 30, 24, 0.62)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
