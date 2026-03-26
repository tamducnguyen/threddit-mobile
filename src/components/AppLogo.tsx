import type { StyleProp, TextStyle } from "react-native";
import { StyleSheet, Text } from "react-native";
import { COLORS, LOGO_FONT } from "../theme";

export function AppLogo({ style }: { style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.logoText, style]}>Threddit</Text>;
}

const styles = StyleSheet.create({
  logoText: {
    color: COLORS.primary,
    fontFamily: LOGO_FONT,
    fontSize: 60,
    letterSpacing: 1.5,
    textShadowColor: "rgba(59, 130, 246, 0.35)",
    textShadowRadius: 10,
  },
});
