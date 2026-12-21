import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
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

import { Avatar } from '../../components/Avatar';
import { isCloudinaryConfigured } from '../../config/env';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  prepareAndValidateImage,
  uploadImageToCloudinary,
} from '../../services/cloudinaryService';
import { updateUserProfile } from '../../services/userService';
import { colors, radii, shadows, spacing, typography } from '../../theme/tokens';
import { RootStackParamList } from '../../types';
import { getFriendlyErrorMessage } from '../../utils/errors';

type Props = NativeStackScreenProps<RootStackParamList, 'EditProfile'>;

export function EditProfileScreen({ navigation }: Props) {
  const { user, profile, setProfileState } = useAuth();
  const { showToast } = useToast();

  const [displayName, setDisplayName] = useState(
    profile?.displayName || user?.displayName || ''
  );
  const [bio, setBio] = useState(profile?.bio || '');
  const [photoUri, setPhotoUri] = useState(profile?.photoURL || '');
  const [newLocalPhotoUri, setNewLocalPhotoUri] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handlePickAvatar = async () => {
    setErrorMsg(null);
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setErrorMsg('Photo library access is needed to change your profile picture.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.9,
    });

    if (!result.canceled && result.assets[0]) {
      try {
        const prepared = await prepareAndValidateImage(result.assets[0].uri, {
          maxWidth: 640,
          compress: 0.85,
          originalFileSize: result.assets[0].fileSize,
        });
        setNewLocalPhotoUri(prepared.uri);
        setPhotoUri(prepared.uri);
      } catch (err) {
        setErrorMsg(getFriendlyErrorMessage(err, 'Could not process selected photo.'));
      }
    }
  };

  const handleSave = async () => {
    if (!user?.uid) return;
    const cleanName = displayName.trim();
    if (!cleanName || cleanName.length < 2) {
      setErrorMsg('Display name must be at least 2 characters.');
      return;
    }

    setErrorMsg(null);
    setSaving(true);

    try {
      let finalPhotoUrl = profile?.photoURL || '';
      if (newLocalPhotoUri) {
        if (!isCloudinaryConfigured()) {
          throw new Error(
            'Cloudinary keys are missing in .env; cannot upload new profile image.'
          );
        }
        const uploaded = await uploadImageToCloudinary(newLocalPhotoUri, {
          onProgress: setUploadProgress,
          fileName: `avatar_${user.uid}_${Date.now()}.jpg`,
        });
        finalPhotoUrl = uploaded.secureUrl;
      }

      const updated = await updateUserProfile(user.uid, {
        displayName: cleanName,
        bio,
        photoURL: finalPhotoUrl,
      });

      setProfileState(updated);
      showToast('Profile updated!', 'success');
      navigation.goBack();
    } catch (error) {
      setErrorMsg(getFriendlyErrorMessage(error, 'Failed to update profile.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.headerBar}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          disabled={saving}
          style={styles.headerSideBtn}
        >
          <Text style={styles.cancelText}>Cancel</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Edit Profile</Text>
        <TouchableOpacity
          onPress={handleSave}
          disabled={saving}
          style={[styles.headerSideBtn, styles.savePill]}
        >
          {saving ? (
            <ActivityIndicator size="small" color={colors.textOnPrimary} />
          ) : (
            <Text style={styles.saveText}>Save</Text>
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
          {errorMsg && (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={18} color={colors.error} />
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          )}

          <View style={styles.avatarCard}>
            <Avatar
              uri={photoUri}
              name={displayName}
              size={96}
              borderColor={colors.primary}
            />
            <TouchableOpacity
              style={styles.changePhotoBtn}
              onPress={handlePickAvatar}
              disabled={saving}
            >
              <Ionicons name="camera-outline" size={16} color={colors.primary} />
              <Text style={styles.changePhotoText}>Change Profile Photo</Text>
            </TouchableOpacity>

            {saving && newLocalPhotoUri && (
              <Text style={styles.progressText}>
                Uploading avatar: {Math.round(uploadProgress * 100)}%
              </Text>
            )}
          </View>

          <View style={styles.formCard}>
            <Text style={styles.label}>Display Name</Text>
            <TextInput
              value={displayName}
              onChangeText={setDisplayName}
              placeholder="Your name"
              placeholderTextColor={colors.textMuted}
              maxLength={50}
              style={styles.input}
              editable={!saving}
            />

            <View style={styles.bioLabelRow}>
              <Text style={styles.label}>Bio</Text>
              <Text style={styles.charCount}>{bio.length}/200</Text>
            </View>
            <TextInput
              value={bio}
              onChangeText={setBio}
              placeholder="Tell people a little about yourself..."
              placeholderTextColor={colors.textMuted}
              maxLength={200}
              multiline
              style={[styles.input, styles.bioInput]}
              editable={!saving}
            />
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
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerSideBtn: {
    minWidth: 68,
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  headerTitle: {
    ...typography.sectionTitle,
  },
  savePill: {
    backgroundColor: colors.primary,
    borderRadius: radii.pill,
    paddingVertical: 7,
    paddingHorizontal: 14,
  },
  saveText: {
    color: colors.textOnPrimary,
    fontWeight: '700',
    fontSize: 14,
  },
  scroll: {
    padding: spacing.lg,
  },
  errorBox: {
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
  avatarCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    alignItems: 'center',
    marginBottom: spacing.md,
    ...shadows.card,
  },
  changePhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primaryLight,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: 9,
    marginTop: spacing.md,
  },
  changePhotoText: {
    color: colors.primary,
    fontWeight: '700',
    fontSize: 13.5,
  },
  progressText: {
    ...typography.micro,
    color: colors.primary,
    marginTop: spacing.sm,
  },
  formCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    ...shadows.card,
  },
  label: {
    ...typography.caption,
    fontWeight: '700',
    marginBottom: spacing.xs,
    marginTop: spacing.sm,
  },
  bioLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.md,
  },
  charCount: {
    ...typography.micro,
  },
  input: {
    backgroundColor: colors.background,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.textPrimary,
  },
  bioInput: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
});
