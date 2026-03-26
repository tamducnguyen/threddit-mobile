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

type NotificationItemPopoverProps = {
  isRead?: boolean;
  onDeletePress?: () => void;
  onMarkAsReadPress?: () => void;
  style?: StyleProp<ViewStyle>;
};

type MenuItemProps = {
  danger?: boolean;
  icon: ReactNode;
  label: string;
  onPress?: () => void;
  separated?: boolean;
};

function MenuItem({
  danger = false,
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
      <Text style={[styles.menuLabel, danger && styles.menuLabelDanger]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function NotificationItemPopover({
  isRead = false,
  onDeletePress,
  onMarkAsReadPress,
  style,
}: NotificationItemPopoverProps) {
  const { t } = useAppLanguage();

  return (
    <View style={[styles.container, style]}>
      {!isRead ? (
        <MenuItem
          icon={<Ionicons color="#C7D2FE" name="checkmark" size={18} />}
          label={t("notification_item_mark_read")}
          onPress={onMarkAsReadPress}
          separated
        />
      ) : null}
      <MenuItem
        danger
        icon={<Feather color="#F87171" name="trash-2" size={15} />}
        label={t("notification_item_delete")}
        onPress={onDeletePress}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 190,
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
  menuLabelDanger: {
    color: COLORS.white,
  },
});
