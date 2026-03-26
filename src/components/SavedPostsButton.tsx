import { Feather } from "@expo/vector-icons";
import {
  Pressable,
  StyleSheet,
  Text,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useAppLanguage } from "../i18n";
import { COLORS } from "../theme";

type SavedPostsButtonProps = {
  active?: boolean;
  iconName?: keyof typeof Feather.glyphMap;
  label?: string;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
};

export function SavedPostsButton({
  active = false,
  iconName = "bookmark",
  label,
  onPress,
  style,
}: SavedPostsButtonProps) {
  const { t } = useAppLanguage();
  const resolvedLabel = label ?? t("profile_saved_button");

  return (
    <Pressable
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        active && styles.buttonActive,
        style,
        pressed && styles.buttonPressed,
      ]}
    >
      <Feather
        color={active ? COLORS.white : COLORS.primary}
        name={iconName}
        size={12}
      />
      <Text style={[styles.label, active && styles.labelActive]}>
        {resolvedLabel}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 28,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: "#161E2C",
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.18)",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  buttonActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  buttonPressed: {
    opacity: 0.78,
  },
  label: {
    color: "#F1F5F9",
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 16,
  },
  labelActive: {
    color: COLORS.white,
  },
});
