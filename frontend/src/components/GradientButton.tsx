import React, { useRef } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
  TextStyle,
  GestureResponderEvent,
} from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { FONTS } from "../theme";

type Props = {
  onPress?: (e: GestureResponderEvent) => void;
  title: string;
  variant?: "primary" | "ghost" | "outline";
  colors?: [string, string];
  style?: ViewStyle;
  textStyle?: TextStyle;
  testID?: string;
  disabled?: boolean;
  icon?: React.ReactNode;
};

export default function GradientButton({
  onPress,
  title,
  variant = "primary",
  colors = ["#1D9E75", "#00C9B1"],
  style,
  textStyle,
  testID,
  disabled,
  icon,
}: Props) {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const onIn = () => {
    scale.value = withSpring(0.96, { damping: 15, stiffness: 200 });
  };
  const onOut = () => {
    scale.value = withSpring(1, { damping: 15, stiffness: 200 });
  };

  const content = (
    <View style={styles.row}>
      {icon}
      <Text style={[styles.text, textStyle]}>{title}</Text>
    </View>
  );

  return (
    <Animated.View style={[animatedStyle, style, disabled && { opacity: 0.5 }]}>
      <Pressable
        testID={testID}
        onPress={onPress}
        onPressIn={onIn}
        onPressOut={onOut}
        disabled={disabled}
        style={styles.pressable}
      >
        {variant === "primary" ? (
          <LinearGradient
            colors={colors}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.button}
          >
            {content}
          </LinearGradient>
        ) : variant === "outline" ? (
          <View style={[styles.button, styles.outline]}>{content}</View>
        ) : (
          <View style={[styles.button, styles.ghost]}>{content}</View>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pressable: { borderRadius: 16 },
  button: {
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  outline: {
    borderWidth: 2,
    borderColor: "#334155",
    backgroundColor: "transparent",
  },
  ghost: { backgroundColor: "transparent" },
  text: {
    color: "#FFFFFF",
    fontSize: 17,
    fontFamily: FONTS.bold,
    letterSpacing: 0.3,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
});
