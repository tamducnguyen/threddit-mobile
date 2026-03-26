import type { ReactNode } from "react";
import { Feather, Ionicons } from "@expo/vector-icons";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useAppLanguage } from "../i18n";
import { COLORS } from "../theme";

type NotificationHeaderPopoverProps = {
  isUnreadMode?: boolean;
  onDeleteAllPress?: () => void;
  onMarkAllAsReadPress?: () => void;
  onShowUnreadPress?: () => void;
  style?: StyleProp<ViewStyle>;
};

type MenuItemProps = {
  icon: ReactNode;
  label: string;
  onPress?: () => void;
  separated?: boolean;
};

function MenuItem({
  icon,
  label,
  onPress,
  separated = false,
}: MenuItemProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.menuItem,
        separated && styles.menuItemSeparated,
        pressed && styles.menuItemPressed,
      ]}
    >
      <View style={styles.menuIconWrap}>{icon}</View>
      <Text style={styles.menuLabel}>{label}</Text>
    </Pressable>
  );
}

export function NotificationHeaderPopover({
  isUnreadMode = false,
  onDeleteAllPress,
  onMarkAllAsReadPress,
  onShowUnreadPress,
  style,
}: NotificationHeaderPopoverProps) {
  const { t } = useAppLanguage();

  return (
    <View style={[styles.container, style]}>
      <MenuItem
        icon={<Ionicons color="#C7D2FE" name="checkmark" size={18} />}
        label={t("notification_header_mark_all_read")}
        onPress={onMarkAllAsReadPress}
        separated
      />
      <MenuItem
        icon={<Ionicons color={COLORS.primary} name="notifications" size={18} />}
        label={
          isUnreadMode
            ? t("notification_header_all")
            : t("notification_header_unread")
        }
        onPress={onShowUnreadPress}
        separated
      />
      <MenuItem
        icon={<Feather color="#F87171" name="trash-2" size={15} />}
        label={t("notification_header_delete_all")}
        onPress={onDeleteAllPress}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 232,
    overflow: "hidden",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
    backgroundColor: "rgba(18, 24, 38, 0.95)",
    shadowColor: COLORS.black,
    shadowOffset: {
      width: 4,
      height: 4,
    },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 18,
  },
  menuItem: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  menuItemSeparated: {
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.05)",
    paddingBottom: 13,
  },
  menuItemPressed: {
    backgroundColor: "rgba(255,255,255,0.04)",
  },
  menuIconWrap: {
    width: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  menuLabel: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "500",
    lineHeight: 20,
  },
});
