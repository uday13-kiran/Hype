import { Ionicons } from '@expo/vector-icons';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { CompositeScreenProps } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Image } from 'expo-image';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '../../components/Avatar';
import { EmptyState, ErrorState, LoadingView } from '../../components/StateViews';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getPublicExplorePosts } from '../../services/postService';
import { searchUsers } from '../../services/userService';
import { colors, radii, shadows, spacing, typography } from '../../theme/tokens';
import {
  MainTabParamList,
  PostWithAuthor,
  RootStackParamList,
  UserProfile,
} from '../../types';
import { getOptimizedImageUrl } from '../../utils/cloudinary';
import { getFriendlyErrorMessage } from '../../utils/errors';
import { formatCompactCount } from '../../utils/formatters';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'ExploreTab'>,
  NativeStackScreenProps<RootStackParamList>
>;

export function ExploreScreen({ navigation }: Props) {
  const { user, followingSet, toggleFollow } = useAuth();
  const { showToast } = useToast();

  const uid = user?.uid ?? '';
  const [queryText, setQueryText] = useState('');
  const [searchScope, setSearchScope] = useState<'users' | 'posts'>('users');

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [posts, setPosts] = useState<PostWithAuthor[]>([]);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [followBusyMap, setFollowBusyMap] = useState<Record<string, boolean>>({});

  const loadExploreData = useCallback(async () => {
    try {
      const [fetchedUsers, fetchedPosts] = await Promise.all([
        searchUsers('', 20),
        getPublicExplorePosts(30),
      ]);
      setUsers(fetchedUsers.filter((u) => u.uid !== uid));
      setPosts(fetchedPosts);
      setError(null);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Unable to load Explore right now.'));
    } finally {
      setLoadingInitial(false);
      setRefreshing(false);
    }
  }, [uid]);

  useEffect(() => {
    let active = true;
    Promise.all([searchUsers('', 20), getPublicExplorePosts(30)])
      .then(([fetchedUsers, fetchedPosts]) => {
        if (!active) return;
        setUsers(fetchedUsers.filter((u) => u.uid !== uid));
        setPosts(fetchedPosts);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          getFriendlyErrorMessage(err, 'Unable to load Explore right now.')
        );
      })
      .finally(() => {
        if (active) setLoadingInitial(false);
      });

    return () => {
      active = false;
    };
  }, [uid]);

  useEffect(() => {
    const trimmed = queryText.trim();
    if (!trimmed) return;

    let active = true;
    const timer = setTimeout(async () => {
      setSearchingUsers(true);
      try {
        const results = await searchUsers(trimmed, 20);
        if (active) {
          setUsers(results.filter((u) => u.uid !== uid));
        }
      } catch {
        // Keep existing results if prefix search transiently fails
      } finally {
        if (active) setSearchingUsers(false);
      }
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [queryText, uid]);

  const handleClearSearch = () => {
    setQueryText('');
    loadExploreData();
  };

  const handleToggleFollow = async (targetUid: string) => {
    if (followBusyMap[targetUid]) return;
    setFollowBusyMap((prev) => ({ ...prev, [targetUid]: true }));
    try {
      const nowFollowing = await toggleFollow(targetUid);
      showToast(nowFollowing ? 'Following creator.' : 'Unfollowed.', 'info');
    } catch (err) {
      showToast(getFriendlyErrorMessage(err, 'Could not update follow status.'), 'error');
    } finally {
      setFollowBusyMap((prev) => ({ ...prev, [targetUid]: false }));
    }
  };

  const filteredPosts = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return posts;
    return posts.filter(
      (p) =>
        p.caption.toLowerCase().includes(q) ||
        (p.author?.displayName ?? '').toLowerCase().includes(q)
    );
  }, [posts, queryText]);

  const openProfile = (targetUid: string) => {
    if (targetUid === user?.uid) {
      navigation.navigate('ProfileTab');
    } else {
      navigation.navigate('UserProfile', { userId: targetUid });
    }
  };

  const isSearching = queryText.trim().length > 0;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Explore</Text>
      </View>

      {/* Search Bar */}
      <View style={styles.searchWrap}>
        <Ionicons name="search-outline" size={19} color={colors.primary} />
        <TextInput
          value={queryText}
          onChangeText={setQueryText}
          placeholder="Search people or captions..."
          placeholderTextColor={colors.textMuted}
          style={styles.searchInput}
          autoCapitalize="none"
          returnKeyType="search"
        />
        {queryText.length > 0 && (
          <TouchableOpacity onPress={handleClearSearch} hitSlop={8}>
            <Ionicons name="close-circle" size={19} color={colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {isSearching && (
        <View style={styles.scopeRow}>
          <TouchableOpacity
            style={[
              styles.scopeChip,
              searchScope === 'users' && styles.scopeChipActive,
            ]}
            onPress={() => setSearchScope('users')}
          >
            <Text
              style={[
                styles.scopeText,
                searchScope === 'users' && styles.scopeTextActive,
              ]}
            >
              People ({users.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.scopeChip,
              searchScope === 'posts' && styles.scopeChipActive,
            ]}
            onPress={() => setSearchScope('posts')}
          >
            <Text
              style={[
                styles.scopeText,
                searchScope === 'posts' && styles.scopeTextActive,
              ]}
            >
              Posts ({filteredPosts.length})
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {loadingInitial ? (
        <LoadingView label="Exploring Hype..." />
      ) : error && posts.length === 0 && users.length === 0 ? (
        <ErrorState message={error} onRetry={loadExploreData} />
      ) : isSearching && searchScope === 'users' ? (
        searchingUsers ? (
          <View style={styles.inlineLoader}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : (
          <FlatList
            data={users}
            keyExtractor={(item) => item.uid}
            contentContainerStyle={styles.listPadding}
            renderItem={({ item }) => {
              const isFollowing = followingSet.has(item.uid);
              const busy = Boolean(followBusyMap[item.uid]);
              return (
                <TouchableOpacity
                  style={styles.userResultCard}
                  onPress={() => openProfile(item.uid)}
                  activeOpacity={0.8}
                >
                  <Avatar uri={item.photoURL} name={item.displayName} size={46} />
                  <View style={styles.userResultInfo}>
                    <Text style={styles.userResultName} numberOfLines={1}>
                      {item.displayName}
                    </Text>
                    <Text style={styles.userResultBio} numberOfLines={1}>
                      {item.bio || 'Hype creator'}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={[
                      styles.followBtn,
                      isFollowing && styles.followingBtn,
                    ]}
                    onPress={() => handleToggleFollow(item.uid)}
                    disabled={busy}
                  >
                    {busy ? (
                      <ActivityIndicator
                        size="small"
                        color={isFollowing ? colors.primary : colors.textOnPrimary}
                      />
                    ) : (
                      <Text
                        style={[
                          styles.followBtnText,
                          isFollowing && styles.followingBtnText,
                        ]}
                      >
                        {isFollowing ? 'Following' : 'Follow'}
                      </Text>
                    )}
                  </TouchableOpacity>
                </TouchableOpacity>
              );
            }}
            ListEmptyComponent={
              <EmptyState
                icon="people-outline"
                title="No creators found"
                message={`No profiles start with "${queryText.trim()}".`}
              />
            }
          />
        )
      ) : (
        <FlatList
          data={filteredPosts}
          keyExtractor={(item) => item.id}
          numColumns={2}
          columnWrapperStyle={styles.gridRow}
          contentContainerStyle={styles.gridContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadExploreData();
              }}
              tintColor={colors.primary}
            />
          }
          ListHeaderComponent={
            !isSearching && users.length > 0 ? (
              <View style={styles.discoverSection}>
                <Text style={styles.sectionHeading}>Creators to Follow</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.creatorsStrip}
                >
                  {users.slice(0, 10).map((creator) => {
                    const isFollowing = followingSet.has(creator.uid);
                    const busy = Boolean(followBusyMap[creator.uid]);
                    return (
                      <TouchableOpacity
                        key={creator.uid}
                        style={styles.creatorCard}
                        onPress={() => openProfile(creator.uid)}
                        activeOpacity={0.85}
                      >
                        <Avatar
                          uri={creator.photoURL}
                          name={creator.displayName}
                          size={54}
                        />
                        <Text style={styles.creatorName} numberOfLines={1}>
                          {creator.displayName}
                        </Text>
                        <TouchableOpacity
                          style={[
                            styles.miniFollowBtn,
                            isFollowing && styles.miniFollowingBtn,
                          ]}
                          onPress={() => handleToggleFollow(creator.uid)}
                          disabled={busy}
                        >
                          <Text
                            style={[
                              styles.miniFollowText,
                              isFollowing && styles.miniFollowingText,
                            ]}
                          >
                            {isFollowing ? 'Following' : 'Follow'}
                          </Text>
                        </TouchableOpacity>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
                <Text style={[styles.sectionHeading, { marginTop: spacing.md }]}>
                  Discover Moments
                </Text>
              </View>
            ) : undefined
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.gridTile}
              onPress={() =>
                navigation.navigate('PostDetail', { postId: item.id })
              }
              activeOpacity={0.88}
            >
              <Image
                source={{
                  uri: getOptimizedImageUrl(item.imageUrl, {
                    width: 480,
                    height: 540,
                    crop: 'fill',
                  }),
                }}
                style={styles.gridImage}
                contentFit="cover"
                transition={180}
              />
              <View style={styles.tileOverlay}>
                <Text style={styles.tileAuthor} numberOfLines={1}>
                  {item.author?.displayName ?? 'Creator'}
                </Text>
                <View style={styles.tileStat}>
                  <Ionicons name="heart" size={12} color="#FFFFFF" />
                  <Text style={styles.tileStatText}>
                    {formatCompactCount(item.likesCount)}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <EmptyState
              icon="images-outline"
              title="No matching posts"
              message="Try a different keyword or pull down to refresh."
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
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
  },
  title: {
    ...typography.screenTitle,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    paddingHorizontal: spacing.md,
    height: 44,
    gap: spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 14.5,
    color: colors.textPrimary,
  },
  scopeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  scopeChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  scopeChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  scopeText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  scopeTextActive: {
    color: colors.textOnPrimary,
  },
  inlineLoader: {
    paddingVertical: spacing.xxl,
    alignItems: 'center',
  },
  listPadding: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
    flexGrow: 1,
  },
  userResultCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
    ...shadows.card,
  },
  userResultInfo: {
    flex: 1,
    marginLeft: spacing.md,
    marginRight: spacing.sm,
  },
  userResultName: {
    ...typography.cardAuthor,
  },
  userResultBio: {
    ...typography.caption,
    marginTop: 2,
  },
  followBtn: {
    backgroundColor: colors.primary,
    borderRadius: radii.pill,
    paddingHorizontal: 16,
    paddingVertical: 8,
    minWidth: 88,
    alignItems: 'center',
  },
  followingBtn: {
    backgroundColor: colors.primaryLight,
  },
  followBtnText: {
    color: colors.textOnPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  followingBtnText: {
    color: colors.primary,
  },
  discoverSection: {
    marginBottom: spacing.md,
  },
  sectionHeading: {
    ...typography.sectionTitle,
    fontSize: 16,
    marginBottom: spacing.sm,
  },
  creatorsStrip: {
    gap: spacing.sm,
    paddingRight: spacing.sm,
  },
  creatorCard: {
    width: 126,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    alignItems: 'center',
    ...shadows.card,
  },
  creatorName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
  },
  miniFollowBtn: {
    width: '100%',
    backgroundColor: colors.primary,
    borderRadius: radii.pill,
    paddingVertical: 6,
    alignItems: 'center',
  },
  miniFollowingBtn: {
    backgroundColor: colors.primaryLight,
  },
  miniFollowText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textOnPrimary,
  },
  miniFollowingText: {
    color: colors.primary,
  },
  gridContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
    flexGrow: 1,
  },
  gridRow: {
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  gridTile: {
    flex: 1,
    borderRadius: radii.lg,
    overflow: 'hidden',
    backgroundColor: colors.surfaceMuted,
    aspectRatio: 0.85,
    position: 'relative',
  },
  gridImage: {
    width: '100%',
    height: '100%',
  },
  tileOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    backgroundColor: 'rgba(18, 28, 22, 0.52)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tileAuthor: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '600',
    flex: 1,
    marginRight: 6,
  },
  tileStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  tileStatText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '700',
  },
});
