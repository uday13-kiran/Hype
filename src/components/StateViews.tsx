import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  getMissingCloudinaryEnvKeys,
  getMissingFirebaseEnvKeys,
} from '../config/env';
import { colors, radii, shadows, spacing, typography } from '../theme/tokens';
import { HypeLogo } from './HypeLogo';

export function LoadingView({ label = 'Loading...' }: { label?: string }) {
  return (
    <View style={styles.centerBox}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={styles.loadingText}>{label}</Text>
    </View>
  );
}

export function EmptyState({
  icon = 'sparkles-outline',
  title,
  message,
  actionLabel,
  onAction,
}: {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.centerBox}>
      <View style={styles.iconCircle}>
        <Ionicons name={icon} size={28} color={colors.primary} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      {actionLabel && onAction && (
        <TouchableOpacity style={styles.actionBtn} onPress={onAction}>
          <Text style={styles.actionText}>{actionLabel}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <View style={styles.centerBox}>
      <View style={[styles.iconCircle, { backgroundColor: colors.errorLight }]}>
        <Ionicons name="cloud-offline-outline" size={28} color={colors.error} />
      </View>
      <Text style={styles.title}>Something went wrong</Text>
      <Text style={styles.message}>{message}</Text>
      {onRetry && (
        <TouchableOpacity style={styles.actionBtn} onPress={onRetry}>
          <Ionicons name="refresh" size={16} color={colors.textOnPrimary} />
          <Text style={styles.actionText}>Try Again</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

/**
 * Shown cleanly when `.env` has not yet been populated with Firebase project keys,
 * avoiding runtime crashes while guiding the developer directly to `.env`.
 */
export function SetupRequiredScreen() {
  const missingFirebase = getMissingFirebaseEnvKeys();
  const missingCloudinary = getMissingCloudinaryEnvKeys();

  return (
    <SafeAreaView style={styles.setupSafe}>
      <ScrollView contentContainerStyle={styles.setupScroll}>
        <HypeLogo width={132} height={44} />
        <Text style={styles.setupTitle}>Connect Firebase & Cloudinary</Text>
        <Text style={styles.setupSubtitle}>
          Hype is ready to run on the 100% free tier. Paste your Firebase Spark and
          Cloudinary unsigned preset keys into the root{' '}
          <Text style={styles.codeInline}>.env</Text> file and restart Expo.
        </Text>

        <View style={styles.setupCard}>
          <Text style={styles.cardHeading}>Missing Firebase Keys (.env)</Text>
          {missingFirebase.map((k) => (
            <View key={k} style={styles.keyRow}>
              <Ionicons name="alert-circle-outline" size={16} color={colors.error} />
              <Text style={styles.keyText}>{k}</Text>
            </View>
          ))}
        </View>

        {missingCloudinary.length > 0 && (
          <View style={styles.setupCard}>
            <Text style={styles.cardHeading}>Missing Cloudinary Keys (.env)</Text>
            {missingCloudinary.map((k) => (
              <View key={k} style={styles.keyRow}>
                <Ionicons
                  name="cloud-upload-outline"
                  size={16}
                  color={colors.accentAmber}
                />
                <Text style={styles.keyText}>{k}</Text>
              </View>
            ))}
          </View>
        )}

        <View style={styles.setupCard}>
          <Text style={styles.cardHeading}>Quick Setup Steps</Text>
          <Text style={styles.stepText}>
            1. Open <Text style={styles.codeInline}>.env</Text> in your project root.
          </Text>
          <Text style={styles.stepText}>
            2. Add your Firebase Web App credentials (Authentication Email/Password +
            Cloud Firestore enabled on Spark Free plan).
          </Text>
          <Text style={styles.stepText}>
            3. Add your Cloudinary Cloud Name and restricted Unsigned Upload Preset.
          </Text>
          <Text style={styles.stepText}>
            4. Deploy <Text style={styles.codeInline}>firebase/firestore.rules</Text> &{' '}
            <Text style={styles.codeInline}>firebase/firestore.indexes.json</Text>.
          </Text>
          <Text style={styles.stepText}>
            5. Run <Text style={styles.codeInline}>npx expo start --clear</Text>.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.xxxl,
  },
  loadingText: {
    ...typography.caption,
    marginTop: spacing.md,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  title: {
    ...typography.sectionTitle,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  message: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    fontSize: 14,
  },
  actionBtn: {
    marginTop: spacing.lg,
    backgroundColor: colors.primary,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.xl,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  actionText: {
    color: colors.textOnPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  setupSafe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  setupScroll: {
    padding: spacing.xl,
    alignItems: 'center',
  },
  setupTitle: {
    ...typography.heroTitle,
    fontSize: 24,
    marginTop: spacing.md,
    textAlign: 'center',
  },
  setupSubtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.sm,
    marginBottom: spacing.xl,
  },
  setupCard: {
    width: '100%',
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadows.card,
  },
  cardHeading: {
    ...typography.cardAuthor,
    marginBottom: spacing.sm,
  },
  keyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 4,
  },
  keyText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  stepText: {
    ...typography.body,
    fontSize: 13.5,
    color: colors.textSecondary,
    marginBottom: 6,
  },
  codeInline: {
    fontWeight: '700',
    color: colors.primary,
  },
});
