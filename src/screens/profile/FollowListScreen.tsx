import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '../../components/Avatar';
import { EmptyState, ErrorState, LoadingView } from '../../components/StateViews';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getFollowUsers } from '../../services/followService';
import { colors, radii, spacing, typography } from '../../theme/tokens';
import { RootStackParamList, UserProfile } from '../../types';
import { getFriendlyErrorMessage } from '../../utils/errors';

type Props = NativeStackScreenProps<RootStackParamList, 'FollowList'>;

export function FollowListScreen({ route, navigation }: Props) {
  const { userId, mode, title } = route.params;
  const { user, followingSet, toggleFollow } = useAuth();
  const { showToast } = useToast();

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyMap, setBusyMap] = useState<Record<string, boolean>>({});

  const loadList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await getFollowUsers(userId, mode, 60);
      setUsers(list);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, `Unable to load ${mode}.`));
    } finally {
      setLoading(false);
    }
  }, [mode, userId]);

  useEffect(() => {
    let active = true;
    getFollowUsers(userId, mode, 60)
      .then((list) => {
        if (!active) return;
        setUsers(list);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(getFriendlyErrorMessage(err, `Unable to load ${mode}.`));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [mode, userId]);

  const handleToggleFollow = async (targetUid: string) => {
    if (busyMap[targetUid]) return;
    setBusyMap((prev) => ({ ...prev, [targetUid]: true }));
    try {
      await toggleFollow(targetUid);
    } catch (err) {
      showToast(getFriendlyErrorMessage(err, 'Could not update follow status.'), 'error');
    } finally {
      setBusyMap((prev) => ({ ...prev, [targetUid]: false }));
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
          {title}
        </Text>
        <View style={styles.backBtn} />
      </View>

      {loading ? (
        <LoadingView label={`Loading ${mode}...`} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadList} />
      ) : (
        <FlatList
          data={users}
          keyExtractor={(item) => item.uid}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => {
            const isSelf = item.uid === user?.uid;
            const isFollowing = followingSet.has(item.uid);
            const busy = Boolean(busyMap[item.uid]);

            return (
              <TouchableOpacity
                style={styles.row}
                onPress={() => {
                  if (isSelf) {
                    navigation.navigate('MainTabs');
                  } else {
                    navigation.navigate('UserProfile', { userId: item.uid });
                  }
                }}
              >
                <Avatar uri={item.photoURL} name={item.displayName} size={46} />
                <View style={styles.info}>
                  <Text style={styles.name}>{item.displayName}</Text>
                  <Text style={styles.bio} numberOfLines={1}>
                    {item.bio || 'Hype creator'}
                  </Text>
                </View>

                {!isSelf && (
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
                          styles.followText,
                          isFollowing && styles.followingText,
                        ]}
                      >
                        {isFollowing ? 'Following' : 'Follow'}
                      </Text>
                    )}
                  </TouchableOpacity>
                )}
              </TouchableOpacity>
            );
          }}
          ListEmptyComponent={
            <EmptyState
              icon="people-outline"
              title={`No ${mode} yet`}
              message={
                mode === 'followers'
                  ? 'Followers will appear here once people follow this profile.'
                  : 'Accounts followed will appear here.'
              }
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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  info: {
    flex: 1,
    marginLeft: spacing.md,
    marginRight: spacing.sm,
  },
  name: {
    ...typography.cardAuthor,
  },
  bio: {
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
  followText: {
    color: colors.textOnPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  followingText: {
    color: colors.primary,
  },
});
