import { MaterialCommunityIcons } from "@expo/vector-icons";
import React, { useEffect } from "react";
import { StyleSheet } from "react-native";
import Animated, {
    Easing,
    FadeInUp,
    useAnimatedStyle,
    useSharedValue,
    withRepeat,
    withSequence,
    withTiming,
} from "react-native-reanimated";

const HAND_SIZE = 66;

/**
 * Cross-platform “greeting” hero for auth screens (Reanimated — same on iOS and Android).
 * Soft pulse + float + waving hand (Lottie-free).
 */
export function AuthHeroAnimated() {
  const pulse = useSharedValue(1);
  const float = useSharedValue(0);
  const sway = useSharedValue(0);
  const wave = useSharedValue(0);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(1.08, { duration: 1400, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      true,
    );
    float.value = withRepeat(
      withSequence(
        withTiming(-6, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
        withTiming(6, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      true,
    );
    sway.value = withRepeat(
      withSequence(
        withTiming(9, { duration: 2600, easing: Easing.inOut(Easing.ease) }),
        withTiming(-9, { duration: 2600, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      true,
    );

    // Waving hand: rotate back-and-forth repeatedly.
    wave.value = withRepeat(
      withSequence(
        withTiming(16, { duration: 520, easing: Easing.inOut(Easing.ease) }),
        withTiming(-12, { duration: 420, easing: Easing.inOut(Easing.ease) }),
        withTiming(16, { duration: 520, easing: Easing.inOut(Easing.ease) }),
        withTiming(-6, { duration: 360, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      true,
    );
  }, []);

  const bubbleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }, { translateY: float.value }],
  }));

  const tiltStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${sway.value}deg` }],
  }));

  const waveStyle = useAnimatedStyle(() => ({
    transform: [
      { rotate: `${wave.value}deg` },
      { translateX: wave.value * 0.25 },
    ],
  }));

  return (
    <Animated.View entering={FadeInUp.duration(900)} style={styles.wrap}>
      <Animated.View style={[styles.circle, bubbleStyle]}>
        <Animated.View style={[styles.handTilt, tiltStyle]}>
          <Animated.View style={[styles.handWave, waveStyle]}>
            <MaterialCommunityIcons
              name="hand-wave"
              size={HAND_SIZE}
              color="#FFFFFF"
            />
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: 200,
    height: 150,
    marginTop: -10,
    alignItems: "center",
    justifyContent: "center",
  },
  circle: {
    width: HAND_SIZE + 20,
    height: HAND_SIZE + 20,
    alignItems: "center",
    justifyContent: "center",
  },
  handTilt: {
    alignItems: "center",
    justifyContent: "center",
  },
  handWave: {
    alignItems: "center",
    justifyContent: "center",
  },
});
