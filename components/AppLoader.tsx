import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Easing, Platform } from 'react-native';
import { Blinkit } from '../constants/theme';

interface AppLoaderProps {
  message?: string;
}

export function AppLoader({ message = 'Loading...' }: AppLoaderProps) {
  const spin = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0.4)).current;
  const dot1 = useRef(new Animated.Value(0)).current;
  const dot2 = useRef(new Animated.Value(0)).current;
  const dot3 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const spinAnim = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 1000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    spinAnim.start();
    return () => spinAnim.stop();
  }, [spin]);

  useEffect(() => {
    const pulseAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 600,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.4,
          duration: 600,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    pulseAnim.start();
    return () => pulseAnim.stop();
  }, [pulse]);

  useEffect(() => {
    const animateDot = (dot: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(dot, {
            toValue: 1,
            duration: 300,
            useNativeDriver: true,
          }),
          Animated.timing(dot, {
            toValue: 0,
            duration: 300,
            useNativeDriver: true,
          }),
        ])
      );
    const loop1 = animateDot(dot1, 0);
    const loop2 = animateDot(dot2, 150);
    const loop3 = animateDot(dot3, 300);
    loop1.start();
    loop2.start();
    loop3.start();
    return () => {
      loop1.stop();
      loop2.stop();
      loop3.stop();
    };
  }, [dot1, dot2, dot3]);

  const spinInterpolate = spin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const dotScale1 = dot1.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.2] });
  const dotScale2 = dot2.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.2] });
  const dotScale3 = dot3.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.2] });

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Animated.View
          style={[
            styles.ring,
            {
              opacity: pulse,
              transform: [{ rotate: spinInterpolate }],
            },
          ]} />
        <View style={styles.dots}>
          <Animated.View style={[styles.dot, { transform: [{ scale: dotScale1 }] }]} />
          <Animated.View style={[styles.dot, { transform: [{ scale: dotScale2 }] }]} />
          <Animated.View style={[styles.dot, { transform: [{ scale: dotScale3 }] }]} />
        </View>
      </View>
      {message ? <Text style={styles.message}>{message}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Blinkit.background,
    padding: 24,
  },
  content: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  ring: {
    position: 'absolute',
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 3,
    borderColor: 'transparent',
    borderTopColor: Blinkit.primaryDark,
    borderRightColor: Blinkit.primaryDark + '80',
  },
  dots: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 64,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Blinkit.primaryDark,
    ...Platform.select({
      ios: { shadowColor: Blinkit.primaryDark, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.5, shadowRadius: 4 },
      android: {},
    }),
  },
  message: {
    fontSize: 15,
    fontWeight: '600',
    color: Blinkit.textMuted,
  },
});
