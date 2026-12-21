import { Ionicons } from '@expo/vector-icons';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { CompositeScreenProps } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  getMissingCloudinaryEnvKeys,
  isCloudinaryConfigured,
} from '../../config/env';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  PreparedImage,
  prepareAndValidateImage,
  uploadImageToCloudinary,
} from '../../services/cloudinaryService';
import { createPost } from '../../services/postService';
import { colors, radii, shadows, spacing, typography } from '../../theme/tokens';
import {
  MainTabParamList,
  PostVisibility,
  RootStackParamList,
} from '../../types';
import { getFriendlyErrorMessage } from '../../utils/errors';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'CreateTab'>,
  NativeStackScreenProps<RootStackParamList>
>;

const VISIBILITY_OPTIONS: {
  value: PostVisibility;
  label: string;
  desc: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  {
    value: 'public',
    label: 'Public',
    desc: 'Visible in For You & Explore',
    icon: 'globe-outline',
  },
  {
    value: 'followers',
    label: 'Followers',
    desc: 'Only people who follow you',
    icon: 'people-outline',
  },
  {
    value: 'private',
    label: 'Only Me',
    desc: 'Saved only on your profile',
    icon: 'lock-closed-outline',
  },
];

export function CreatePostScreen({ navigation }: Props) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [selectedImage, setSelectedImage] = useState<PreparedImage | null>(null);
  const [preparingImage, setPreparingImage] = useState(false);
  const [caption, setCaption] = useState('');
  const [visibility, setVisibility] = useState<PostVisibility>('public');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const cloudinaryReady = isCloudinaryConfigured();

  const processAsset = async (asset: ImagePicker.ImagePickerAsset) => {
    setErrorMsg(null);
    setPreparingImage(true);
    try {
      const prepared = await prepareAndValidateImage(asset.uri, {
        maxWidth: 1440,
        compress: 0.82,
        originalFileSize: asset.fileSize,
      });
      setSelectedImage(prepared);
    } catch (error) {
      setErrorMsg(getFriendlyErrorMessage(error, 'Could not process image.'));
    } finally {
      setPreparingImage(false);
    }
  };

  const handlePickFromLibrary = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setErrorMsg('Photo library permission is required to choose an image.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.9,
    });

    if (!result.canceled && result.assets[0]) {
      await processAsset(result.assets[0]);
    }
  };

  const handleTakePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      setErrorMsg('Camera permission is required to take a photo.');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.9,
    });

    if (!result.canceled && result.assets[0]) {
      await processAsset(result.assets[0]);
    }
  };

  const handlePublish = async () => {
    if (!user?.uid) return;
    if (!selectedImage) {
      setErrorMsg('Please select a photo before publishing.');
      return;
    }
    if (!cloudinaryReady) {
      const missing = getMissingCloudinaryEnvKeys().join(', ');
      setErrorMsg(`Configure Cloudinary in .env first (${missing}).`);
      return;
    }

    setErrorMsg(null);
    setUploading(true);
    setUploadProgress(0.05);

    try {
      const uploaded = await uploadImageToCloudinary(selectedImage.uri, {
        onProgress: (ratio) => setUploadProgress(ratio),
        fileName: `post_${user.uid}_${Date.now()}.jpg`,
      });

      await createPost({
        userId: user.uid,
        caption,
        imageUrl: uploaded.secureUrl,
        visibility,
      });

      setSelectedImage(null);
      setCaption('');
      setVisibility('public');
      setUploadProgress(0);
      showToast('Post published to Hype!', 'success');
      navigation.navigate('HomeTab');
    } catch (error) {
      setErrorMsg(getFriendlyErrorMessage(error, 'Failed to publish post.'));
    } finally {
      setUploading(false);
    }
  };

  const sizeKb = selectedImage ? Math.max(1, Math.round(selectedImage.bytes / 1024)) : 0;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>New Post</Text>
        <TouchableOpacity
          style={[
            styles.publishBtn,
            (!selectedImage || uploading || preparingImage) &&
              styles.publishBtnDisabled,
          ]}
          disabled={!selectedImage || uploading || preparingImage}
          onPress={handlePublish}
          activeOpacity={0.85}
        >
          {uploading ? (
            <ActivityIndicator size="small" color={colors.textOnPrimary} />
          ) : (
            <Text style={styles.publishBtnText}>Publish</Text>
          )}
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          {!cloudinaryReady && (
            <View style={styles.warnBanner}>
              <Ionicons
                name="warning-outline"
                size={18}
                color={colors.accentAmber}
              />
              <Text style={styles.warnText}>
                Cloudinary keys are not set in .env yet. Add{' '}
                {getMissingCloudinaryEnvKeys().join(' & ')} to upload photos.
              </Text>
            </View>
          )}

          {errorMsg && (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle" size={18} color={colors.error} />
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          )}

          {/* Upload Progress Bar */}
          {uploading && (
            <View style={styles.progressCard}>
              <View style={styles.progressHeader}>
                <Text style={styles.progressLabel}>Uploading image...</Text>
                <Text style={styles.progressPct}>
                  {Math.round(uploadProgress * 100)}%
                </Text>
              </View>
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${Math.round(uploadProgress * 100)}%` },
                  ]}
                />
              </View>
            </View>
          )}

          {/* Image Preview or Picker Box */}
          <View style={styles.card}>
            {preparingImage ? (
              <View style={styles.pickerPlaceholder}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={styles.pickerHint}>Optimizing image...</Text>
              </View>
            ) : selectedImage ? (
              <View>
                <Image
                  source={{ uri: selectedImage.uri }}
                  style={styles.previewImage}
                  contentFit="cover"
                />
                <View style={styles.previewMetaRow}>
                  <Text style={styles.previewStats}>
                    {selectedImage.width} × {selectedImage.height} •{' '}
                    {sizeKb > 0 ? `${sizeKb} KB` : 'Ready'}
                  </Text>
                  <View style={styles.previewActions}>
                    <TouchableOpacity
                      style={styles.chipBtn}
                      onPress={handlePickFromLibrary}
                      disabled={uploading}
                    >
                      <Ionicons
                        name="images-outline"
                        size={15}
                        color={colors.primary}
                      />
                      <Text style={styles.chipBtnText}>Change</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.chipBtn, styles.chipBtnDanger]}
                      onPress={() => setSelectedImage(null)}
                      disabled={uploading}
                    >
                      <Ionicons
                        name="close"
                        size={15}
                        color={colors.error}
                      />
                      <Text
                        style={[styles.chipBtnText, { color: colors.error }]}
                      >
                        Remove
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ) : (
              <View style={styles.pickerPlaceholder}>
                <View style={styles.uploadIconCircle}>
                  <Ionicons
                    name="image-outline"
                    size={30}
                    color={colors.primary}
                  />
                </View>
                <Text style={styles.pickerTitle}>Add a photo</Text>
                <Text style={styles.pickerHint}>
                  Optimized automatically before uploading via Cloudinary free tier.
                </Text>

                <View style={styles.pickerButtonsRow}>
                  <TouchableOpacity
                    style={styles.pickerBtnPrimary}
                    onPress={handlePickFromLibrary}
                    activeOpacity={0.85}
                  >
                    <Ionicons
                      name="images-outline"
                      size={18}
                      color={colors.textOnPrimary}
                    />
                    <Text style={styles.pickerBtnPrimaryText}>Gallery</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.pickerBtnSecondary}
                    onPress={handleTakePhoto}
                    activeOpacity={0.85}
                  >
                    <Ionicons
                      name="camera-outline"
                      size={18}
                      color={colors.primary}
                    />
                    <Text style={styles.pickerBtnSecondaryText}>Camera</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>

          {/* Caption Box */}
          <View style={styles.card}>
            <View style={styles.labelRow}>
              <Text style={styles.sectionLabel}>Caption</Text>
              <Text style={styles.charCount}>{caption.length}/500</Text>
            </View>
            <TextInput
              value={caption}
              onChangeText={setCaption}
              placeholder="Write something about this moment..."
              placeholderTextColor={colors.textMuted}
              multiline
              maxLength={500}
              style={styles.captionInput}
              editable={!uploading}
            />
          </View>

          {/* Visibility Selector */}
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>Who can see this?</Text>
            <View style={styles.visList}>
              {VISIBILITY_OPTIONS.map((opt) => {
                const active = visibility === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    style={[styles.visRow, active && styles.visRowActive]}
                    onPress={() => setVisibility(opt.value)}
                    disabled={uploading}
                    activeOpacity={0.8}
                  >
                    <View
                      style={[
                        styles.visIconCircle,
                        active && styles.visIconCircleActive,
                      ]}
                    >
                      <Ionicons
                        name={opt.icon}
                        size={18}
                        color={active ? colors.textOnPrimary : colors.primary}
                      />
                    </View>
                    <View style={styles.visTextWrap}>
                      <Text style={styles.visLabel}>{opt.label}</Text>
                      <Text style={styles.visDesc}>{opt.desc}</Text>
                    </View>
                    <Ionicons
                      name={active ? 'radio-button-on' : 'radio-button-off'}
                      size={20}
                      color={active ? colors.primary : colors.textMuted}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </ScrollView>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  headerTitle: {
    ...typography.screenTitle,
  },
  publishBtn: {
    backgroundColor: colors.primary,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.xl,
    paddingVertical: 9,
    minWidth: 96,
    alignItems: 'center',
  },
  publishBtnDisabled: {
    opacity: 0.45,
  },
  publishBtnText: {
    color: colors.textOnPrimary,
    fontWeight: '700',
    fontSize: 14.5,
  },
  scroll: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  warnBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.accentAmberLight,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  warnText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: colors.accentAmber,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.errorLight,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: colors.error,
  },
  progressCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  progressLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
  },
  progressPct: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.primaryLight,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.primary,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadows.card,
  },
  pickerPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    backgroundColor: colors.background,
  },
  uploadIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  pickerTitle: {
    ...typography.sectionTitle,
    marginBottom: 4,
  },
  pickerHint: {
    ...typography.caption,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  pickerButtonsRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  pickerBtnPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
  },
  pickerBtnPrimaryText: {
    color: colors.textOnPrimary,
    fontWeight: '700',
    fontSize: 14,
  },
  pickerBtnSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primaryLight,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
  },
  pickerBtnSecondaryText: {
    color: colors.primary,
    fontWeight: '700',
    fontSize: 14,
  },
  previewImage: {
    width: '100%',
    aspectRatio: 16 / 11,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceMuted,
  },
  previewMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
  },
  previewStats: {
    ...typography.micro,
  },
  previewActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  chipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryLight,
  },
  chipBtnDanger: {
    backgroundColor: colors.errorLight,
  },
  chipBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.primary,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  sectionLabel: {
    ...typography.sectionTitle,
    fontSize: 15.5,
  },
  charCount: {
    ...typography.micro,
  },
  captionInput: {
    minHeight: 96,
    textAlignVertical: 'top',
    fontSize: 15,
    color: colors.textPrimary,
    backgroundColor: colors.background,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  visList: {
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  visRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  visRowActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  visIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  visIconCircleActive: {
    backgroundColor: colors.primary,
  },
  visTextWrap: {
    flex: 1,
    marginLeft: spacing.md,
  },
  visLabel: {
    fontSize: 14.5,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  visDesc: {
    ...typography.micro,
    marginTop: 1,
  },
});
