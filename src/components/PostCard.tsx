import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import React, { useEffect, useState } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  subscribeToPostLikeStatus,
  toggleLikePost,
} from '../services/postService';
import { colors, radii, shadows, spacing, typography } from '../theme/tokens';
import { PostWithAuthor } from '../types';
import { getOptimizedImageUrl } from '../utils/cloudinary';
import { getFriendlyErrorMessage } from '../utils/errors';
import { formatCompactCount, formatRelativeTime } from '../utils/formatters';
import { Avatar } from './Avatar';

interface PostCardProps {
  post: PostWithAuthor;
  onPressPost: (post: PostWithAuthor) => void;
  onPressAuthor: (userId: string) => void;
  onPressShare: (post: PostWithAuthor) => void;
  onPressOptions: (post: PostWithAuthor) => void;
}

export function PostCard({
  post,
  onPressPost,
  onPressAuthor,
  onPressShare,
  onPressOptions,
}: PostCardProps) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const uid = user?.uid ?? '';
  const [likeRecord, setLikeRecord] = useState<{
    key: string;
    liked: boolean;
  }>({ key: '', liked: false });
  const [likeBusy, setLikeBusy] = useState(false);
  const [heartScale] = useState(() => new Animated.Value(1));

  const currentKey = `${post.id}:${uid}`;
  const isLiked = likeRecord.key === currentKey ? likeRecord.liked : false;

  useEffect(() => {
    if (!uid || !post.id) {
      return;
    }

    const key = `${post.id}:${uid}`;
    const unsubscribe = subscribeToPostLikeStatus(post.id, uid, (liked) => {
      setLikeRecord({ key, liked });
    });
    return () => {
      unsubscribe();
    };
  }, [post.id, uid]);

  const handleToggleLike = async () => {
    if (!uid || likeBusy) return;

    Animated.sequence([
      Animated.spring(heartScale, {
        toValue: 1.24,
        useNativeDriver: true,
        speed: 35,
      }),
      Animated.spring(heartScale, {
        toValue: 1,
        useNativeDriver: true,
        speed: 30,
      }),
    ]).start();

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

    const optimisticNext = !isLiked;
    setLikeRecord({ key: currentKey, liked: optimisticNext });
    setLikeBusy(true);

    try {
      const serverLiked = await toggleLikePost(post.id, post.userId, uid);
      setLikeRecord({ key: currentKey, liked: serverLiked });
    } catch (error) {
      setLikeRecord({ key: currentKey, liked: !optimisticNext });
      showToast(
        getFriendlyErrorMessage(error, 'Could not update like right now.'),
        'error'
      );
    } finally {
      setLikeBusy(false);
    }
  };

  const authorName = post.author?.displayName || 'Hype Creator';
  const visibilityIcon =
    post.visibility === 'public'
      ? 'globe-outline'
      : post.visibility === 'followers'
        ? 'people-outline'
        : 'lock-closed-outline';

  const optimizedPhoto = getOptimizedImageUrl(post.imageUrl, {
    width: 960,
    crop: 'limit',
  });

  return (
    <View style={styles.card}>
      {/* Header Row */}
      <View style={styles.headerRow}>
        <TouchableOpacity
          style={styles.authorPressable}
          activeOpacity={0.75}
          onPress={() => onPressAuthor(post.userId)}
        >
          <Avatar uri={post.author?.photoURL} name={authorName} size={42} />
          <View style={styles.authorMeta}>
            <Text style={styles.authorName} numberOfLines={1}>
              {authorName}
            </Text>
            <View style={styles.timestampRow}>
              <Text style={styles.timestampText}>
                {formatRelativeTime(post.createdAt)}
              </Text>
              <Text style={styles.dotSeparator}>•</Text>
              <Ionicons
                name={visibilityIcon}
                size={12.5}
                color={colors.textSecondary}
              />
            </View>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.moreButton}
          hitSlop={10}
          onPress={() => onPressOptions(post)}
          accessibilityLabel="Post options"
        >
          <Ionicons
            name="ellipsis-horizontal"
            size={20}
            color={colors.textSecondary}
          />
        </TouchableOpacity>
      </View>

      {/* Caption above image (matching reference UI) */}
      {Boolean(post.caption) && (
        <Pressable onPress={() => onPressPost(post)}>
          <Text style={styles.caption}>{post.caption}</Text>
        </Pressable>
      )}

      {/* Rounded Image */}
      <Pressable
        style={styles.imageContainer}
        onPress={() => onPressPost(post)}
        accessibilityRole="imagebutton"
        accessibilityLabel={`View post by ${authorName}`}
      >
        <Image
          source={{ uri: optimizedPhoto }}
          style={styles.postImage}
          contentFit="cover"
          transition={220}
        />
      </Pressable>

      {/* Footer Actions with clean vertical dividers */}
      <View style={styles.footerRow}>
        <TouchableOpacity
          style={styles.actionButton}
          activeOpacity={0.7}
          onPress={handleToggleLike}
          disabled={likeBusy}
          accessibilityLabel={isLiked ? 'Unlike post' : 'Like post'}
        >
          <Animated.View style={{ transform: [{ scale: heartScale }] }}>
            <Ionicons
              name={isLiked ? 'heart' : 'heart-outline'}
              size={20}
              color={isLiked ? colors.accentCoral : colors.textPrimary}
            />
          </Animated.View>
          <Text
            style={[
              styles.actionText,
              isLiked && { color: colors.accentCoral, fontWeight: '700' },
            ]}
          >
            {formatCompactCount(post.likesCount)}
          </Text>
        </TouchableOpacity>

        <View style={styles.verticalDivider} />

        <TouchableOpacity
          style={styles.actionButton}
          activeOpacity={0.7}
          onPress={() => onPressPost(post)}
          accessibilityLabel="View comments"
        >
          <Ionicons
            name="chatbubble-outline"
            size={18.5}
            color={colors.textPrimary}
          />
          <Text style={styles.actionText}>
            {formatCompactCount(post.commentsCount)}
          </Text>
        </TouchableOpacity>

        <View style={styles.verticalDivider} />

        <TouchableOpacity
          style={styles.actionButton}
          activeOpacity={0.7}
          onPress={() => onPressShare(post)}
          accessibilityLabel="Share post"
        >
          <Ionicons
            name="arrow-redo-outline"
            size={19}
            color={colors.textPrimary}
          />
          <Text style={styles.actionText}>Share</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
    marginBottom: spacing.lg,
    ...shadows.card,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  authorPressable: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: spacing.sm,
  },
  authorMeta: {
    marginLeft: spacing.md,
    flex: 1,
  },
  authorName: {
    ...typography.cardAuthor,
  },
  timestampRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  timestampText: {
    ...typography.caption,
    fontSize: 12.5,
  },
  dotSeparator: {
    color: colors.textMuted,
    marginHorizontal: 5,
    fontSize: 12,
  },
  moreButton: {
    padding: spacing.xs,
    borderRadius: radii.pill,
  },
  caption: {
    ...typography.body,
    marginTop: spacing.md,
    marginBottom: spacing.md,
  },
  imageContainer: {
    borderRadius: radii.md,
    overflow: 'hidden',
    backgroundColor: colors.surfaceMuted,
  },
  postImage: {
    width: '100%',
    aspectRatio: 16 / 10,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
    marginTop: spacing.xs,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.xs,
  },
  actionText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  verticalDivider: {
    width: 1,
    height: 18,
    backgroundColor: colors.divider,
  },
});
