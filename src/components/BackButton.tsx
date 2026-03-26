import { Ionicons } from "@expo/vector-icons";
import {
  Pressable,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { COLORS } from "../theme";

type BackButtonProps = {
  color?: string;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
};

export function BackButton({
  color = COLORS.white,
  onPress,
  style,
}: BackButtonProps) {
  return (
    <Pressable
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        style,
        pressed && styles.buttonPressed,
      ]}
    >
      <Ionicons color={color} name="chevron-back" size={30} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
  },
  buttonPressed: {
    opacity: 0.72,
  },
});
