import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Image } from 'expo-image';
import React, { useEffect, useRef, useState } from 'react';
import {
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
import { EmptyState, LoadingView } from '../../components/StateViews';
import { useAuth } from '../../context/AuthContext';
import { useChat } from '../../context/ChatContext';
import { subscribeToChatMessages } from '../../services/chatService';
import { colors, radii, spacing, typography } from '../../theme/tokens';
import { ChatMessage, RootStackParamList } from '../../types';
import { getOptimizedImageUrl } from '../../utils/cloudinary';
import { formatMessageTime } from '../../utils/formatters';

type Props = NativeStackScreenProps<RootStackParamList, 'ChatConversation'>;

export function ChatConversationScreen({ route, navigation }: Props) {
  const { conversationId } = route.params;
  const { conversations, sendMessage, markConversationRead } = useChat();
  const { user } = useAuth();
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const listRef = useRef<FlatList<ChatMessage>>(null);

  const conversation = conversations.find((c) => c.id === conversationId);

  useEffect(() => {
    markConversationRead(conversationId).catch((error) =>
      console.warn('Could not mark chat as read:', error)
    );
    const unsubscribe = subscribeToChatMessages(
      conversationId,
      50,
      (items) => setMessages(items),
      (error) => console.warn('Chat messages subscription error:', error)
    );
    return () => unsubscribe();
  }, [conversationId, markConversationRead]);

  if (!conversation) {
    return (
      <SafeAreaView style={styles.safe}>
        <LoadingView label="Opening conversation..." />
      </SafeAreaView>
    );
  }

  const handleSend = async () => {
    const clean = draft.trim();
    if (!clean) return;
    setDraft('');
    try {
      await sendMessage(conversation.id, clean);
    } catch (error) {
      console.warn('Could not send message:', error);
    }
    setTimeout(() => {
      listRef.current?.scrollToEnd({ animated: true });
    }, 80);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.headerBar}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={22} color={colors.textPrimary} />
        </TouchableOpacity>

        <View style={styles.peerHeader}>
          <Avatar
            uri={
              conversation.type === 'direct'
                ? conversation.participantProfiles.find(
                    (profile) => profile.uid !== user?.uid
                  )?.photoURL
                : ''
            }
            name={conversation.title}
            size={36}
          />
          <View style={styles.peerMeta}>
            <Text style={styles.peerName} numberOfLines={1}>
              {conversation.title}
            </Text>
            <Text style={styles.peerSub}>
              {conversation.type === 'group'
                ? `${conversation.participantIds.length} members`
                : 'Direct message'}
            </Text>
          </View>
        </View>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.messagesList}
          onContentSizeChange={() =>
            listRef.current?.scrollToEnd({ animated: false })
          }
          renderItem={({ item }) => {
            const isMe = item.senderId === user?.uid;
            return (
              <View
                style={[
                  styles.bubbleWrap,
                  isMe ? styles.bubbleWrapMe : styles.bubbleWrapPeer,
                ]}
              >
                <View
                  style={[
                    styles.bubble,
                    isMe ? styles.bubbleMe : styles.bubblePeer,
                  ]}
                >
                  {item.sharedPost && (
                    <TouchableOpacity
                      style={styles.sharedPostCard}
                      activeOpacity={0.85}
                      onPress={() =>
                        navigation.navigate('PostDetail', {
                          postId: item.sharedPost!.postId,
                        })
                      }
                    >
                      <Image
                        source={{
                          uri: getOptimizedImageUrl(item.sharedPost.imageUrl, {
                            width: 480,
                            crop: 'limit',
                          }),
                        }}
                        style={styles.sharedPostImg}
                        contentFit="cover"
                      />
                      <View style={styles.sharedPostBody}>
                        <Text style={styles.sharedPostAuthor} numberOfLines={1}>
                          Post by {item.sharedPost.authorName}
                        </Text>
                        {Boolean(item.sharedPost.caption) && (
                          <Text
                            style={styles.sharedPostCaption}
                            numberOfLines={2}
                          >
                            {item.sharedPost.caption}
                          </Text>
                        )}
                      </View>
                    </TouchableOpacity>
                  )}

                  <Text
                    style={[
                      styles.msgText,
                      isMe ? styles.msgTextMe : styles.msgTextPeer,
                    ]}
                  >
                    {item.text}
                  </Text>
                </View>

                <Text style={styles.msgTime}>
                  {formatMessageTime(item.createdAt?.toMillis?.() ?? 0)}
                </Text>
              </View>
            );
          }}
          ListEmptyComponent={
            <EmptyState
              icon="chatbubbles-outline"
              title={`Say hi in ${conversation.title}`}
              message="Send a message or share a post."
            />
          }
        />

        <View style={styles.composerBar}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Write a message..."
            placeholderTextColor={colors.textMuted}
            style={styles.composerInput}
            multiline
            maxLength={500}
          />
          <TouchableOpacity
            style={[
              styles.sendBtn,
              !draft.trim() && styles.sendBtnDisabled,
            ]}
            disabled={!draft.trim()}
            onPress={handleSend}
          >
            <Ionicons name="send" size={17} color={colors.textOnPrimary} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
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
    marginRight: spacing.xs,
  },
  peerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  peerMeta: {
    marginLeft: spacing.sm,
    flex: 1,
  },
  peerName: {
    ...typography.cardAuthor,
  },
  peerSub: {
    ...typography.micro,
    color: colors.primaryMuted,
  },
  messagesList: {
    padding: spacing.lg,
    flexGrow: 1,
  },
  bubbleWrap: {
    marginBottom: spacing.md,
    maxWidth: '82%',
  },
  bubbleWrapMe: {
    alignSelf: 'flex-end',
    alignItems: 'flex-end',
  },
  bubbleWrapPeer: {
    alignSelf: 'flex-start',
    alignItems: 'flex-start',
  },
  bubble: {
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  bubbleMe: {
    backgroundColor: colors.primary,
    borderBottomRightRadius: 4,
  },
  bubblePeer: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderBottomLeftRadius: 4,
  },
  msgText: {
    fontSize: 14.5,
    lineHeight: 20,
  },
  msgTextMe: {
    color: colors.textOnPrimary,
  },
  msgTextPeer: {
    color: colors.textPrimary,
  },
  msgTime: {
    ...typography.micro,
    fontSize: 11,
    marginTop: 4,
  },
  sharedPostCard: {
    backgroundColor: colors.background,
    borderRadius: radii.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm,
    width: 220,
  },
  sharedPostImg: {
    width: '100%',
    height: 130,
    backgroundColor: colors.surfaceMuted,
  },
  sharedPostBody: {
    padding: spacing.sm,
  },
  sharedPostAuthor: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.primary,
  },
  sharedPostCaption: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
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
