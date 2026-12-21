import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { deletePost, updatePost } from '../services/postService';
import { colors, radii, spacing, typography } from '../theme/tokens';
import { PostVisibility, PostWithAuthor } from '../types';
import { getFriendlyErrorMessage } from '../utils/errors';

interface PostOptionsSheetProps {
  visible: boolean;
  post: PostWithAuthor | null;
  onClose: () => void;
  onOpenShare: (post: PostWithAuthor) => void;
  onOpenProfile: (userId: string) => void;
  onPostDeleted?: (postId: string) => void;
}

const VISIBILITY_OPTIONS: {
  value: PostVisibility;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { value: 'public', label: 'Public', icon: 'globe-outline' },
  { value: 'followers', label: 'Followers', icon: 'people-outline' },
  { value: 'private', label: 'Only Me', icon: 'lock-closed-outline' },
];

export function PostOptionsSheet({
  visible,
  post,
  onClose,
  onOpenShare,
  onOpenProfile,
  onPostDeleted,
}: PostOptionsSheetProps) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [editing, setEditing] = useState(false);
  const [caption, setCaption] = useState('');
  const [visibility, setVisibility] = useState<PostVisibility>('public');
  const [busy, setBusy] = useState(false);

  if (!post) return null;

  const isOwner = user?.uid === post.userId;

  const handleClose = () => {
    setEditing(false);
    onClose();
  };

  const openEditor = () => {
    setCaption(post.caption);
    setVisibility(post.visibility);
    setEditing(true);
  };

  const handleSaveEdit = async () => {
    setBusy(true);
    try {
      await updatePost(post.id, { caption, visibility });
      showToast('Post updated.', 'success');
      setEditing(false);
      onClose();
    } catch (error) {
      showToast(getFriendlyErrorMessage(error, 'Failed to update post.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = () => {
    Alert.alert(
      'Delete Post?',
      'This will permanently remove your post from Hype.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              await deletePost(post.id);
              showToast('Post deleted.', 'success');
              handleClose();
              onPostDeleted?.(post.id);
            } catch (error) {
              showToast(
                getFriendlyErrorMessage(error, 'Failed to delete post.'),
                'error'
              );
            } finally {
              setBusy(false);
            }
          },
        },
      ]
    );
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <View style={styles.backdrop}>
        <Pressable style={styles.dismissArea} onPress={handleClose} />
        <View style={styles.sheet}>
          <View style={styles.handle} />

          {editing ? (
            <View>
              <Text style={styles.title}>Edit Post</Text>
              <TextInput
                value={caption}
                onChangeText={setCaption}
                placeholder="Write a caption..."
                placeholderTextColor={colors.textMuted}
                multiline
                maxLength={500}
                style={styles.captionInput}
              />

              <Text style={styles.label}>Visibility</Text>
              <View style={styles.visRow}>
                {VISIBILITY_OPTIONS.map((opt) => {
                  const active = visibility === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      style={[styles.visChip, active && styles.visChipActive]}
                      onPress={() => setVisibility(opt.value)}
                    >
                      <Ionicons
                        name={opt.icon}
                        size={15}
                        color={active ? colors.textOnPrimary : colors.textPrimary}
                      />
                      <Text
                        style={[
                          styles.visLabel,
                          active && styles.visLabelActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.editActions}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setEditing(false)}
                  disabled={busy}
                >
                  <Text style={styles.cancelText}>Back</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.saveBtn}
                  onPress={handleSaveEdit}
                  disabled={busy}
                >
                  {busy ? (
                    <ActivityIndicator color={colors.textOnPrimary} size="small" />
                  ) : (
                    <Text style={styles.saveText}>Save Changes</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View>
              <TouchableOpacity
                style={styles.optionRow}
                onPress={() => {
                  handleClose();
                  onOpenShare(post);
                }}
              >
                <Ionicons name="arrow-redo-outline" size={21} color={colors.textPrimary} />
                <Text style={styles.optionText}>Share to Demo Chat</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.optionRow}
                onPress={() => {
                  handleClose();
                  onOpenProfile(post.userId);
                }}
              >
                <Ionicons name="person-outline" size={21} color={colors.textPrimary} />
                <Text style={styles.optionText}>View Creator Profile</Text>
              </TouchableOpacity>

              {isOwner && (
                <>
                  <TouchableOpacity
                    style={styles.optionRow}
                    onPress={openEditor}
                  >
                    <Ionicons name="create-outline" size={21} color={colors.primary} />
                    <Text style={[styles.optionText, { color: colors.primary }]}>
                      Edit Caption & Visibility
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.optionRow}
                    onPress={confirmDelete}
                    disabled={busy}
                  >
                    {busy ? (
                      <ActivityIndicator size="small" color={colors.error} />
                    ) : (
                      <Ionicons name="trash-outline" size={21} color={colors.error} />
                    )}
                    <Text style={[styles.optionText, { color: colors.error }]}>
                      Delete Post
                    </Text>
                  </TouchableOpacity>
                </>
              )}

              <TouchableOpacity style={styles.closeFooter} onPress={handleClose}>
                <Text style={styles.closeFooterText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  handle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.borderStrong,
    alignSelf: 'center',
    marginBottom: spacing.md,
  },
  title: {
    ...typography.sectionTitle,
    marginBottom: spacing.md,
  },
  label: {
    ...typography.caption,
    fontWeight: '700',
    marginBottom: spacing.sm,
  },
  captionInput: {
    backgroundColor: colors.background,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    minHeight: 90,
    textAlignVertical: 'top',
    fontSize: 15,
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  visRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  visChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: radii.pill,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  visChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  visLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  visLabelActive: {
    color: colors.textOnPrimary,
  },
  editActions: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: radii.md,
    backgroundColor: colors.background,
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  saveBtn: {
    flex: 2,
    paddingVertical: 13,
    borderRadius: radii.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
  },
  saveText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textOnPrimary,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  optionText: {
    fontSize: 15.5,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  closeFooter: {
    marginTop: spacing.md,
    backgroundColor: colors.background,
    borderRadius: radii.md,
    paddingVertical: 13,
    alignItems: 'center',
  },
  closeFooterText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textSecondary,
  },
});
