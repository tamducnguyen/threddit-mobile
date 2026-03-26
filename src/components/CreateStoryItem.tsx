import type { StyleProp, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAppLanguage } from "../i18n";
import { COLORS } from "../theme";

type CreateStoryItemProps = {
  label?: string;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
};

export function CreateStoryItem({
  label,
  onPress,
  style,
}: CreateStoryItemProps) {
  const { t } = useAppLanguage();
  const resolvedLabel = label ?? t("common_create");

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, style, pressed && styles.cardPressed]}
    >
      <View style={styles.addButton}>
        <View style={styles.addButtonGlow} />
        <Ionicons color={COLORS.white} name="add" size={16} />
      </View>

      <Text style={styles.label}>{resolvedLabel}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 110,
    aspectRatio: 9 / 16,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    overflow: "hidden",
    borderRadius: 24,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: "#2D3748",
    backgroundColor: "rgba(27, 35, 49, 0.3)",
    padding: 2,
  },
  cardPressed: {
    opacity: 0.84,
  },
  addButton: {
    width: 32,
    height: 32,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primary,
  },
  addButtonGlow: {
    position: "absolute",
    inset: 0,
    borderRadius: 999,
    shadowColor: COLORS.black,
    shadowOpacity: 0.16,
    shadowRadius: 15,
    shadowOffset: {
      width: 0,
      height: 10,
    },
    elevation: 6,
  },
  label: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "700",
    lineHeight: 15,
    letterSpacing: -0.5,
    textTransform: "uppercase",
  },
});
