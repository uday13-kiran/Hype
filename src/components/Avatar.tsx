import { Image } from 'expo-image';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors } from '../theme/tokens';
import { getOptimizedImageUrl } from '../utils/cloudinary';
import { getInitials } from '../utils/formatters';

interface AvatarProps {
  uri?: string | null;
  name?: string | null;
  size?: number;
  showOnlineDot?: boolean;
  isOnline?: boolean;
  borderColor?: string;
}

export function Avatar({
  uri,
  name,
  size = 42,
  showOnlineDot = false,
  isOnline = false,
  borderColor = colors.border,
}: AvatarProps) {
  const [failed, setFailed] = useState(false);

  const optimizedUrl = uri
    ? getOptimizedImageUrl(uri, {
        width: size * 2,
        height: size * 2,
        crop: 'fill',
        gravity: 'face',
      })
    : '';

  const showImage = Boolean(optimizedUrl) && !failed;
  const radius = size / 2;
  const fontSize = Math.max(12, Math.round(size * 0.36));
  const dotSize = Math.max(10, Math.round(size * 0.26));

  return (
    <View style={{ width: size, height: size }}>
      {showImage ? (
        <Image
          source={{ uri: optimizedUrl }}
          style={[
            styles.image,
            {
              width: size,
              height: size,
              borderRadius: radius,
              borderColor,
            },
          ]}
          contentFit="cover"
          transition={180}
          onError={() => setFailed(true)}
        />
      ) : (
        <View
          style={[
            styles.fallback,
            {
              width: size,
              height: size,
              borderRadius: radius,
              borderColor,
            },
          ]}
        >
          <Text style={[styles.initials, { fontSize }]}>{getInitials(name)}</Text>
        </View>
      )}
      {showOnlineDot && (
        <View
          style={[
            styles.onlineDot,
            {
              width: dotSize,
              height: dotSize,
              borderRadius: dotSize / 2,
              backgroundColor: isOnline ? '#23A55A' : colors.textMuted,
            },
          ]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  image: {
    borderWidth: 1,
    backgroundColor: colors.surfaceMuted,
  },
  fallback: {
    borderWidth: 1,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    color: colors.primary,
    fontWeight: '700',
  },
  onlineDot: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    borderWidth: 2,
    borderColor: colors.surface,
  },
});
