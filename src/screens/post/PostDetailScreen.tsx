import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Image } from 'expo-image';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '../../components/Avatar';
import { PostOptionsSheet } from '../../components/PostOptionsSheet';
import { ShareSheet } from '../../components/ShareSheet';
import { EmptyState, ErrorState, LoadingView } from '../../components/StateViews';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  addComment,
  deleteComment,
  subscribeToComments,
  subscribeToPostById,
  subscribeToPostLikeStatus,
  toggleLikePost,
} from '../../services/postService';
import { colors, radii, shadows, spacing, typography } from '../../theme/tokens';
import { PostComment, PostWithAuthor, RootStackParamList } from '../../types';
import { getOptimizedImageUrl } from '../../utils/cloudinary';
import { getFriendlyErrorMessage } from '../../utils/errors';
import { formatCompactCount, formatRelativeTime } from '../../utils/formatters';

type Props = NativeStackScreenProps<RootStackParamList, 'PostDetail'>;

export function PostDetailScreen({ route, navigation }: Props) {
  const { postId } = route.params;
  const { user } = useAuth();
  const { showToast } = useToast();

  const uid = user?.uid ?? '';
  const [postState, setPostState] = useState<{
    key: string;
    post: PostWithAuthor | null;
    error: string | null;
  }>({ key: '', post: null, error: null });

  const [likeRecord, setLikeRecord] = useState<{
    key: string;
    liked: boolean;
  }>({ key: '', liked: false });
  const [likeBusy, setLikeBusy] = useState(false);

  const [comments, setComments] = useState<PostComment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [sendingComment, setSendingComment] = useState(false);

  const [shareVisible, setShareVisible] = useState(false);
  const [optionsVisible, setOptionsVisible] = useState(false);

  const detailKey = `${postId}:${uid}`;
  const post = postState.key === detailKey ? postState.post : null;
  const loadingPost = postState.key !== detailKey;
  const postError = postState.key === detailKey ? postState.error : null;
  const isLiked = likeRecord.key === detailKey ? likeRecord.liked : false;

  useEffect(() => {
    const currentKey = `${postId}:${uid}`;
    const unsubPost = subscribeToPostById(
      postId,
      (loaded) => {
        setPostState({ key: currentKey, post: loaded, error: null });
      },
      (err) => {
        setPostState({
          key: currentKey,
          post: null,
          error: getFriendlyErrorMessage(err, 'Unable to load post.'),
        });
      }
    );

    const unsubComments = subscribeToComments(
      postId,
      60,
      setComments,
      (err) => console.warn('Comments listener error:', err)
    );

    let unsubLike = () => {};
    if (uid) {
      unsubLike = subscribeToPostLikeStatus(postId, uid, (liked) => {
        setLikeRecord({ key: currentKey, liked });
      });
    }

    return () => {
      unsubPost();
      unsubComments();
      unsubLike();
    };
  }, [postId, uid]);

  const handleToggleLike = async () => {
    if (!uid || !post || likeBusy) return;
    const next = !isLiked;
    setLikeRecord({ key: detailKey, liked: next });
    setLikeBusy(true);
    try {
      const serverLiked = await toggleLikePost(post.id, post.userId, uid);
      setLikeRecord({ key: detailKey, liked: serverLiked });
    } catch (error) {
      setLikeRecord({ key: detailKey, liked: !next });
      showToast(getFriendlyErrorMessage(error, 'Could not update like.'), 'error');
    } finally {
      setLikeBusy(false);
    }
  };

  const handleSendComment = async () => {
    if (!user?.uid || !post || sendingComment) return;
    const clean = commentText.trim();
    if (!clean) return;

    setSendingComment(true);
    try {
      await addComment(post.id, post.userId, user.uid, clean);
      setCommentText('');
    } catch (error) {
      showToast(getFriendlyErrorMessage(error, 'Failed to post comment.'), 'error');
    } finally {
      setSendingComment(false);
    }
  };

  const confirmDeleteComment = (comment: PostComment) => {
    if (!post) return;
    Alert.alert('Delete Comment', 'Remove this comment permanently?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteComment(post.id, comment.id);
            showToast('Comment removed.', 'success');
          } catch (error) {
            showToast(
              getFriendlyErrorMessage(error, 'Failed to delete comment.'),
              'error'
            );
          }
        },
      },
    ]);
  };

  const openProfile = (targetUid: string) => {
    if (targetUid === user?.uid) {
      navigation.navigate('MainTabs');
    } else {
      navigation.navigate('UserProfile', { userId: targetUid });
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      {/* Top Bar */}
      <View style={styles.headerBar}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Post</Text>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => post && setOptionsVisible(true)}
          disabled={!post}
        >
          <Ionicons
            name="ellipsis-horizontal"
            size={21}
            color={post ? colors.textPrimary : colors.textMuted}
          />
        </TouchableOpacity>
      </View>

      {loadingPost ? (
        <LoadingView label="Loading post..." />
      ) : postError ? (
        <ErrorState message={postError} onRetry={() => navigation.goBack()} />
      ) : !post ? (
        <EmptyState
          icon="document-text-outline"
          title="Post unavailable"
          message="This post may have been deleted or made private."
          actionLabel="Go Back"
          onAction={() => navigation.goBack()}
        />
      ) : (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <FlatList
            data={comments}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            ListHeaderComponent={
              <View style={styles.postContainer}>
                <TouchableOpacity
                  style={styles.authorRow}
                  onPress={() => openProfile(post.userId)}
                >
                  <Avatar
                    uri={post.author?.photoURL}
                    name={post.author?.displayName}
                    size={44}
                  />
                  <View style={styles.authorInfo}>
                    <Text style={styles.authorName}>
                      {post.author?.displayName ?? 'Hype Creator'}
                    </Text>
                    <Text style={styles.timeMeta}>
                      {formatRelativeTime(post.createdAt)} • {post.visibility}
                    </Text>
                  </View>
                </TouchableOpacity>

                {Boolean(post.caption) && (
                  <Text style={styles.caption}>{post.caption}</Text>
                )}

                <Image
                  source={{
                    uri: getOptimizedImageUrl(post.imageUrl, {
                      width: 1200,
                      crop: 'limit',
                    }),
                  }}
                  style={styles.fullImage}
                  contentFit="cover"
                  transition={200}
                />

                <View style={styles.actionsBar}>
                  <TouchableOpacity
                    style={styles.actionItem}
                    onPress={handleToggleLike}
                    disabled={likeBusy}
                  >
                    <Ionicons
                      name={isLiked ? 'heart' : 'heart-outline'}
                      size={22}
                      color={isLiked ? colors.accentCoral : colors.textPrimary}
                    />
                    <Text
                      style={[
                        styles.actionLabel,
                        isLiked && { color: colors.accentCoral },
                      ]}
                    >
                      {formatCompactCount(post.likesCount)} likes
                    </Text>
                  </TouchableOpacity>

                  <View style={styles.actionItem}>
                    <Ionicons
                      name="chatbubble-outline"
                      size={20}
                      color={colors.textPrimary}
                    />
                    <Text style={styles.actionLabel}>
                      {formatCompactCount(post.commentsCount)} comments
                    </Text>
                  </View>

                  <TouchableOpacity
                    style={styles.actionItem}
                    onPress={() => setShareVisible(true)}
                  >
                    <Ionicons
                      name="arrow-redo-outline"
                      size={21}
                      color={colors.textPrimary}
                    />
                    <Text style={styles.actionLabel}>Share</Text>
                  </TouchableOpacity>
                </View>

                <Text style={styles.commentsHeading}>Comments</Text>
              </View>
            }
            renderItem={({ item }) => {
              const canDelete =
                user?.uid === item.userId || user?.uid === post.userId;
              return (
                <View style={styles.commentCard}>
                  <TouchableOpacity onPress={() => openProfile(item.userId)}>
                    <Avatar
                      uri={item.author?.photoURL}
                      name={item.author?.displayName}
                      size={34}
                    />
                  </TouchableOpacity>
                  <View style={styles.commentBody}>
                    <View style={styles.commentHeader}>
                      <TouchableOpacity onPress={() => openProfile(item.userId)}>
                        <Text style={styles.commentAuthor}>
                          {item.author?.displayName ?? 'Hype User'}
                        </Text>
                      </TouchableOpacity>
                      <Text style={styles.commentTime}>
                        {formatRelativeTime(item.createdAt)}
                      </Text>
                    </View>
                    <Text style={styles.commentText}>{item.text}</Text>
                  </View>
                  {canDelete && (
                    <TouchableOpacity
                      onPress={() => confirmDeleteComment(item)}
                      hitSlop={8}
                      style={styles.deleteCommentBtn}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={16}
                        color={colors.textMuted}
                      />
                    </TouchableOpacity>
                  )}
                </View>
              );
            }}
            ListEmptyComponent={
              <View style={styles.emptyComments}>
                <Text style={styles.emptyCommentsText}>
                  No comments yet — start the conversation!
                </Text>
              </View>
            }
          />

          {/* Comment Composer */}
          <View style={styles.composerBar}>
            <TextInput
              value={commentText}
              onChangeText={setCommentText}
              placeholder="Write a comment..."
              placeholderTextColor={colors.textMuted}
              style={styles.composerInput}
              maxLength={500}
              multiline
            />
            <TouchableOpacity
              style={[
                styles.sendBtn,
                (!commentText.trim() || sendingComment) && styles.sendBtnDisabled,
              ]}
              onPress={handleSendComment}
              disabled={!commentText.trim() || sendingComment}
            >
              {sendingComment ? (
                <ActivityIndicator size="small" color={colors.textOnPrimary} />
              ) : (
                <Ionicons name="send" size={17} color={colors.textOnPrimary} />
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      )}

      <ShareSheet
        visible={shareVisible}
        post={post}
        onClose={() => setShareVisible(false)}
      />

      <PostOptionsSheet
        visible={optionsVisible}
        post={post}
        onClose={() => setOptionsVisible(false)}
        onOpenShare={() => setShareVisible(true)}
        onOpenProfile={openProfile}
        onPostDeleted={() => navigation.goBack()}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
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
  },
  listContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xl,
  },
  postContainer: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    ...shadows.card,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  authorInfo: {
    marginLeft: spacing.md,
  },
  authorName: {
    ...typography.cardAuthor,
    fontSize: 16,
  },
  timeMeta: {
    ...typography.caption,
    textTransform: 'capitalize',
  },
  caption: {
    ...typography.body,
    marginBottom: spacing.md,
  },
  fullImage: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceMuted,
  },
  actionsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.md,
    marginTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  actionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionLabel: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  commentsHeading: {
    ...typography.sectionTitle,
    fontSize: 16,
    marginTop: spacing.lg,
  },
  commentCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  commentBody: {
    flex: 1,
    marginLeft: spacing.md,
  },
  commentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: 2,
  },
  commentAuthor: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  commentTime: {
    ...typography.micro,
  },
  commentText: {
    ...typography.body,
    fontSize: 14,
  },
  deleteCommentBtn: {
    padding: 4,
    marginLeft: spacing.xs,
  },
  emptyComments: {
    paddingVertical: spacing.xl,
    alignItems: 'center',
  },
  emptyCommentsText: {
    ...typography.caption,
  },
  composerBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  composerInput: {
    flex: 1,
    backgroundColor: colors.background,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    maxHeight: 100,
    fontSize: 14.5,
    color: colors.textPrimary,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    backgroundColor: colors.borderStrong,
  },
});
