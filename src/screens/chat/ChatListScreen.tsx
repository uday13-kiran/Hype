import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '../../components/Avatar';
import { useChat } from '../../context/ChatContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { searchUsers } from '../../services/userService';
import { colors, radii, spacing, typography } from '../../theme/tokens';
import { RootStackParamList, UserProfile } from '../../types';
import { getFriendlyErrorMessage } from '../../utils/errors';
import { formatRelativeTime } from '../../utils/formatters';

type Props = NativeStackScreenProps<RootStackParamList, 'ChatList'>;

export function ChatListScreen({ navigation }: Props) {
  const {
    conversations,
    suggestedUsers,
    markConversationRead,
    createGroup,
    openOrCreateConversationForUser,
  } = useChat();
  const { user } = useAuth();
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [newChatVisible, setNewChatVisible] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [availableUsers, setAvailableUsers] = useState<UserProfile[]>([]);
  const [userSearchError, setUserSearchError] = useState<string | null>(null);
  const [openingUserId, setOpeningUserId] = useState<string | null>(null);
  const [groupModalVisible, setGroupModalVisible] = useState(false);
  const [groupTitle, setGroupTitle] = useState('');
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [creatingGroup, setCreatingGroup] = useState(false);

  useEffect(() => {
    if (!newChatVisible || !user?.uid) return;

    let active = true;
    const timer = setTimeout(() => {
      searchUsers(userSearch, 25)
        .then((users) => {
          if (!active) return;
          setAvailableUsers(users.filter((item) => item.uid !== user.uid));
          setUserSearchError(null);
        })
        .catch((error: unknown) => {
          if (!active) return;
          setUserSearchError(
            getFriendlyErrorMessage(error, 'Could not load users.')
          );
        });
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [newChatVisible, user?.uid, userSearch]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.participantProfiles.some((profile) =>
          profile.displayName.toLowerCase().includes(q)
        )
    );
  }, [conversations, search]);

  const toggleMember = (uid: string) => {
    setSelectedMemberIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const handleCreateGroup = async () => {
    if (!groupTitle.trim() || selectedMemberIds.length === 0 || creatingGroup) return;
    setCreatingGroup(true);
    try {
      const chatId = await createGroup(groupTitle, selectedMemberIds);
      setGroupModalVisible(false);
      setGroupTitle('');
      setSelectedMemberIds([]);
      navigation.navigate('ChatConversation', { conversationId: chatId });
    } catch (error) {
      showToast(getFriendlyErrorMessage(error, 'Could not create group.'), 'error');
    } finally {
      setCreatingGroup(false);
    }
  };

  const handleOpenUserChat = async (target: UserProfile) => {
    if (openingUserId) return;
    setOpeningUserId(target.uid);
    try {
      const chatId = await openOrCreateConversationForUser(target);
      setNewChatVisible(false);
      setUserSearch('');
      navigation.navigate('ChatConversation', { conversationId: chatId });
    } catch (error) {
      showToast(
        getFriendlyErrorMessage(error, 'Could not open this conversation.'),
        'error'
      );
    } finally {
      setOpeningUserId(null);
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
        <Text style={styles.headerTitle}>Messages</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.groupBtn}
            onPress={() => setNewChatVisible(true)}
            accessibilityLabel="Start a new chat"
          >
            <Ionicons name="create-outline" size={21} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.groupBtn}
            onPress={() => setGroupModalVisible(true)}
            accessibilityLabel="Create group chat"
          >
            <Ionicons name="people-outline" size={21} color={colors.primary} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.searchWrap}>
        <Ionicons name="search-outline" size={18} color={colors.textMuted} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search conversations..."
          placeholderTextColor={colors.textMuted}
          style={styles.searchInput}
        />
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => {
          const peer =
            item.type === 'direct'
              ? item.participantProfiles.find((profile) => profile.uid !== user?.uid)
              : null;
          const displayName =
            item.type === 'group'
              ? item.title
              : peer?.displayName ?? item.title;
          const preview = item.lastMessage || 'Start a conversation';

          return (
            <TouchableOpacity
              style={styles.chatRow}
              activeOpacity={0.8}
              onPress={() => {
                markConversationRead(item.id);
                navigation.navigate('ChatConversation', {
                  conversationId: item.id,
                });
              }}
            >
              <Avatar
                uri={item.type === 'direct' ? peer?.photoURL : ''}
                name={displayName}
                size={50}
              />

              <View style={styles.chatMeta}>
                <View style={styles.chatTopRow}>
                  <Text style={styles.peerName} numberOfLines={1}>
                    {displayName}
                  </Text>
                  {item.lastMessageAt && (
                    <Text style={styles.timeText}>
                      {formatRelativeTime(item.lastMessageAt)}
                    </Text>
                  )}
                </View>

                <View style={styles.chatBottomRow}>
                  <Text
                    style={[
                      styles.previewText,
                      item.unreadCount > 0 && styles.previewUnread,
                    ]}
                    numberOfLines={1}
                  >
                    {preview}
                  </Text>
                  {item.unreadCount > 0 && (
                    <View style={styles.unreadBadge}>
                      <Text style={styles.unreadBadgeText}>
                        {item.unreadCount}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            </TouchableOpacity>
          );
        }}
      />

      <Modal
        visible={newChatVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setNewChatVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.groupSheet}>
            <View style={styles.pickerHeader}>
              <Text style={styles.groupTitle}>New Message</Text>
              <TouchableOpacity
                onPress={() => setNewChatVisible(false)}
                accessibilityLabel="Close new message"
              >
                <Ionicons name="close" size={22} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            <View style={styles.searchWrap}>
              <Ionicons name="search-outline" size={18} color={colors.textMuted} />
              <TextInput
                value={userSearch}
                onChangeText={setUserSearch}
                placeholder="Search people..."
                placeholderTextColor={colors.textMuted}
                style={styles.searchInput}
                autoCapitalize="none"
              />
            </View>
            {userSearchError ? (
              <Text style={styles.searchError}>{userSearchError}</Text>
            ) : null}
            <FlatList
              data={availableUsers}
              keyExtractor={(item) => item.uid}
              style={styles.memberList}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.memberRow}
                  onPress={() => handleOpenUserChat(item)}
                  disabled={openingUserId !== null}
                >
                  <Avatar uri={item.photoURL} name={item.displayName} size={42} />
                  <View style={styles.memberDetails}>
                    <Text style={styles.memberName}>{item.displayName}</Text>
                    <Text style={styles.userSubtitle}>
                      {item.bio || item.email}
                    </Text>
                  </View>
                  {openingUserId === item.uid ? (
                    <Text style={styles.openingText}>Opening...</Text>
                  ) : (
                    <Ionicons
                      name="chatbubble-outline"
                      size={19}
                      color={colors.primary}
                    />
                  )}
                </TouchableOpacity>
              )}
              ListEmptyComponent={
                <Text style={styles.emptyUsers}>
                  {userSearch ? 'No people found.' : 'No other users yet.'}
                </Text>
              }
            />
          </View>
        </View>
      </Modal>

      <Modal
        visible={groupModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setGroupModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.groupSheet}>
            <Text style={styles.groupTitle}>Create Group Chat</Text>
            <TextInput
              value={groupTitle}
              onChangeText={setGroupTitle}
              placeholder="Group name"
              placeholderTextColor={colors.textMuted}
              style={styles.groupNameInput}
              maxLength={80}
            />
            <Text style={styles.memberLabel}>
              Members ({selectedMemberIds.length} selected)
            </Text>
            <FlatList
              data={suggestedUsers}
              keyExtractor={(item) => item.uid}
              style={styles.memberList}
              renderItem={({ item }) => {
                const selected = selectedMemberIds.includes(item.uid);
                return (
                  <TouchableOpacity
                    style={[styles.memberRow, selected && styles.memberRowSelected]}
                    onPress={() => toggleMember(item.uid)}
                  >
                    <Avatar uri={item.photoURL} name={item.displayName} size={40} />
                    <Text style={styles.memberName}>{item.displayName}</Text>
                    <Ionicons
                      name={selected ? 'checkbox' : 'square-outline'}
                      size={22}
                      color={selected ? colors.primary : colors.textMuted}
                    />
                  </TouchableOpacity>
                );
              }}
            />
            <View style={styles.groupActions}>
              <TouchableOpacity
                style={styles.cancelGroupBtn}
                onPress={() => setGroupModalVisible(false)}
              >
                <Text style={styles.cancelGroupText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.createGroupBtn,
                  (!groupTitle.trim() || selectedMemberIds.length === 0) &&
                    styles.createGroupBtnDisabled,
                ]}
                disabled={
                  !groupTitle.trim() ||
                  selectedMemberIds.length === 0 ||
                  creatingGroup
                }
                onPress={handleCreateGroup}
              >
                <Text style={styles.createGroupText}>
                  {creatingGroup ? 'Creating...' : 'Create'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  groupBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  demoTag: {
    backgroundColor: colors.primaryLight,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  demoTagText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.primary,
  },
  noticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primaryLight,
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
  },
  noticeText: {
    flex: 1,
    fontSize: 12.5,
    color: colors.primary,
    fontWeight: '600',
    lineHeight: 17,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    marginHorizontal: spacing.lg,
    marginVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    height: 42,
  },
  searchInput: {
    flex: 1,
    fontSize: 14.5,
    color: colors.textPrimary,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  chatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  chatMeta: {
    flex: 1,
    marginLeft: spacing.md,
  },
  chatTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  peerName: {
    ...typography.cardAuthor,
    flex: 1,
    marginRight: spacing.sm,
  },
  timeText: {
    ...typography.micro,
  },
  chatBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  previewText: {
    ...typography.caption,
    flex: 1,
    marginRight: spacing.sm,
  },
  previewUnread: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  unreadBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  unreadBadgeText: {
    color: colors.textOnPrimary,
    fontSize: 11,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: colors.overlay,
  },
  groupSheet: {
    maxHeight: '82%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    padding: spacing.lg,
  },
  groupTitle: {
    ...typography.sectionTitle,
    marginBottom: spacing.md,
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  groupNameInput: {
    height: 44,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.md,
    color: colors.textPrimary,
  },
  memberLabel: {
    ...typography.caption,
    fontWeight: '700',
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  memberList: {
    maxHeight: 280,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radii.md,
    padding: spacing.sm,
    marginBottom: spacing.xs,
  },
  memberRowSelected: {
    backgroundColor: colors.primaryLight,
  },
  memberName: {
    ...typography.bodyMedium,
  },
  memberDetails: {
    flex: 1,
    marginLeft: spacing.md,
  },
  userSubtitle: {
    ...typography.micro,
    marginTop: 1,
  },
  openingText: {
    ...typography.micro,
    color: colors.primary,
  },
  searchError: {
    ...typography.caption,
    color: colors.error,
    marginBottom: spacing.sm,
  },
  emptyUsers: {
    ...typography.caption,
    textAlign: 'center',
    paddingVertical: spacing.xl,
  },
  groupActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  cancelGroupBtn: {
    flex: 1,
    height: 44,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelGroupText: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  createGroupBtn: {
    flex: 1,
    height: 44,
    borderRadius: radii.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createGroupBtnDisabled: {
    backgroundColor: colors.borderStrong,
  },
  createGroupText: {
    color: colors.textOnPrimary,
    fontWeight: '700',
  },
});
