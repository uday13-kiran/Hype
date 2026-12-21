import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React, { useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { useChat } from '../context/ChatContext';
import { useToast } from '../context/ToastContext';
import { colors, radii, spacing, typography } from '../theme/tokens';
import { PostWithAuthor } from '../types';
import { getOptimizedImageUrl } from '../utils/cloudinary';
import { getFriendlyErrorMessage } from '../utils/errors';
import { Avatar } from './Avatar';

interface ShareSheetProps {
  visible: boolean;
  post: PostWithAuthor | null;
  onClose: () => void;
}

export function ShareSheet({ visible, post, onClose }: ShareSheetProps) {
  const { suggestedUsers, sharePostToUsers } = useChat();
  const { showToast } = useToast();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [note, setNote] = useState('');

  const toggleUser = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleClose = () => {
    setSelectedIds([]);
    setNote('');
    onClose();
  };

  const handleSend = async () => {
    if (!post || selectedIds.length === 0) return;
    try {
      const count = await sharePostToUsers(selectedIds, post, note);
      handleClose();
      showToast(
        `Shared to ${count} ${count === 1 ? 'chat' : 'chats'}`,
        'success'
      );
    } catch (error) {
      showToast(getFriendlyErrorMessage(error, 'Could not share this post.'), 'error');
    }
  };

  if (!post) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <Pressable style={styles.dismissArea} onPress={handleClose} />
        <View style={styles.sheet}>
          <View style={styles.handle} />

          <View style={styles.headerRow}>
            <View>
              <Text style={styles.title}>Share Post</Text>
              <Text style={styles.subtitle}>
                Send this post in a Hype chat
              </Text>
            </View>
            <TouchableOpacity onPress={handleClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>

          {/* Post miniature preview */}
          <View style={styles.postPreview}>
            <Image
              source={{
                uri: getOptimizedImageUrl(post.imageUrl, {
                  width: 240,
                  height: 240,
                  crop: 'fill',
                }),
              }}
              style={styles.previewThumb}
              contentFit="cover"
            />
            <View style={styles.previewTextWrap}>
              <Text style={styles.previewAuthor} numberOfLines={1}>
                {post.author?.displayName ?? 'Hype Creator'}
              </Text>
              <Text style={styles.previewCaption} numberOfLines={2}>
                {post.caption || 'Photo post'}
              </Text>
            </View>
          </View>

          <Text style={styles.sectionLabel}>People</Text>
          <FlatList
            data={suggestedUsers}
            keyExtractor={(item) => item.uid}
            style={styles.userList}
            renderItem={({ item }) => {
              const selected = selectedIds.includes(item.uid);
              return (
                <TouchableOpacity
                  style={[
                    styles.userRow,
                    selected && styles.userRowSelected,
                  ]}
                  activeOpacity={0.75}
                  onPress={() => toggleUser(item.uid)}
                >
                  <Avatar
                    uri={item.photoURL}
                    name={item.displayName}
                    size={42}
                  />
                  <View style={styles.userInfo}>
                    <Text style={styles.userName}>{item.displayName}</Text>
                    <Text style={styles.userSubtitle}>
                      {item.bio || `@${item.displayNameLower.replace(/\s+/g, '')}`}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.checkbox,
                      selected && styles.checkboxSelected,
                    ]}
                  >
                    {selected && (
                      <Ionicons
                        name="checkmark"
                        size={15}
                        color={colors.textOnPrimary}
                      />
                    )}
                  </View>
                </TouchableOpacity>
              );
            }}
          />

          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Write a note (optional)..."
            placeholderTextColor={colors.textMuted}
            style={styles.noteInput}
            maxLength={140}
          />

          <TouchableOpacity
            style={[
              styles.sendBtn,
              selectedIds.length === 0 && styles.sendBtnDisabled,
            ]}
            disabled={selectedIds.length === 0}
            onPress={handleSend}
            activeOpacity={0.85}
          >
            <Ionicons
              name="paper-plane"
              size={17}
              color={colors.textOnPrimary}
            />
            <Text style={styles.sendBtnText}>
              {selectedIds.length === 0
                ? 'Select people to share'
                : `Send to ${selectedIds.length} ${selectedIds.length === 1 ? 'person' : 'people'}`}
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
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
    maxHeight: '82%',
  },
  handle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.borderStrong,
    alignSelf: 'center',
    marginBottom: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  title: {
    ...typography.sectionTitle,
    fontSize: 18,
  },
  subtitle: {
    ...typography.micro,
    color: colors.primaryMuted,
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  postPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderRadius: radii.md,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  previewThumb: {
    width: 52,
    height: 52,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceMuted,
  },
  previewTextWrap: {
    flex: 1,
    marginLeft: spacing.md,
  },
  previewAuthor: {
    ...typography.cardAuthor,
    fontSize: 14,
  },
  previewCaption: {
    ...typography.caption,
    marginTop: 2,
  },
  sectionLabel: {
    ...typography.caption,
    fontWeight: '700',
    marginBottom: spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  userList: {
    maxHeight: 230,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.md,
    marginBottom: spacing.xs,
  },
  userRowSelected: {
    backgroundColor: colors.primaryLight,
  },
  userInfo: {
    flex: 1,
    marginLeft: spacing.md,
  },
  userName: {
    ...typography.bodyMedium,
    fontWeight: '600',
  },
  userSubtitle: {
    ...typography.micro,
    marginTop: 1,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  noteInput: {
    backgroundColor: colors.background,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: 14.5,
    color: colors.textPrimary,
    marginTop: spacing.md,
    marginBottom: spacing.md,
  },
  sendBtn: {
    backgroundColor: colors.primary,
    borderRadius: radii.md,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  sendBtnDisabled: {
    backgroundColor: colors.borderStrong,
  },
  sendBtnText: {
    color: colors.textOnPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
});
