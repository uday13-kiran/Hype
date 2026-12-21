import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { G, Path, Text as SvgText } from 'react-native-svg';

import { colors } from '../theme/tokens';

interface HypeLogoProps {
  width?: number;
  height?: number;
}

/**
 * Custom Hype brand mark inspired by the forest-green tilted wordmark and
 * three radiating accent bursts from the Hype design reference.
 */
export function HypeLogo({ width = 112, height = 38 }: HypeLogoProps) {
  return (
    <View style={styles.container} accessibilityRole="header" accessibilityLabel="Hype">
      <Svg width={width} height={height} viewBox="0 0 132 44">
        <G transform="rotate(-6 56 26)">
          <SvgText
            x="10"
            y="34"
            fill={colors.primary}
            fontSize="31"
            fontWeight="900"
            fontStyle="italic"
            letterSpacing="-1.2"
          >
            Hype
          </SvgText>
        </G>
        {/* Three playful accent rays matching the reference mark */}
        <Path
          d="M95 14 L103 7"
          stroke={colors.primary}
          strokeWidth="3"
          strokeLinecap="round"
        />
        <Path
          d="M99 20 L111 16"
          stroke={colors.primary}
          strokeWidth="3"
          strokeLinecap="round"
        />
        <Path
          d="M99 27 L109 28"
          stroke={colors.primary}
          strokeWidth="3"
          strokeLinecap="round"
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
