import { Ionicons } from "@expo/vector-icons";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { COLORS } from "../theme";

type FriendshipPopoverTone = "danger" | "neutral" | "primary";

type ProfileFriendshipPopoverProps = {
  actionLabel: string;
  disabled?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  tone?: FriendshipPopoverTone;
};

function getIconName(tone: FriendshipPopoverTone) {
  switch (tone) {
    case "danger":
      return "person-remove-outline";
    case "primary":
      return "person-add-outline";
    default:
      return "checkmark-circle-outline";
  }
}

export function ProfileFriendshipPopover({
  actionLabel,
  disabled = false,
  onPress,
  style,
  tone = "neutral",
}: ProfileFriendshipPopoverProps) {
  return (
    <View style={[styles.container, style]}>
      <Pressable
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          styles.actionButton,
          tone === "primary" && styles.actionButtonPrimary,
          tone === "danger" && styles.actionButtonDanger,
          disabled && styles.actionButtonDisabled,
          pressed && !disabled && styles.actionButtonPressed,
        ]}
      >
        <Ionicons
          color={
            tone === "primary"
              ? COLORS.white
              : tone === "danger"
                ? "#F87171"
                : "#C7D2FE"
          }
          name={getIconName(tone)}
          size={18}
        />
        <Text
          style={[
            styles.actionLabel,
            tone === "primary" && styles.actionLabelPrimary,
            tone === "danger" && styles.actionLabelDanger,
          ]}
        >
          {actionLabel}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 192,
    overflow: "hidden",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",
    backgroundColor: "rgba(18, 24, 38, 0.95)",
    shadowColor: COLORS.black,
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.6,
    shadowRadius: 32,
    elevation: 20,
  },
  actionButton: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  actionButtonDanger: {
    backgroundColor: "transparent",
  },
  actionButtonDisabled: {
    opacity: 0.72,
  },
  actionButtonPressed: {
    backgroundColor: "rgba(255,255,255,0.04)",
  },
  actionButtonPrimary: {
    backgroundColor: COLORS.primary,
  },
  actionLabel: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
  },
  actionLabelDanger: {
    color: "#F87171",
  },
  actionLabelPrimary: {
    color: COLORS.white,
  },
});
