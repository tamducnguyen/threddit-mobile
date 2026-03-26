import { Feather, Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import type { ReactNode } from "react";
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

type ProfileHeaderPopoverProps = {
  onBlockedListPress?: () => void;
  onChangePasswordPress?: () => void;
  onChangeUsernamePress?: () => void;
  onLogoutPress?: () => void;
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

export function ProfileHeaderPopover({
  onBlockedListPress,
  onChangePasswordPress,
  onChangeUsernamePress,
  onLogoutPress,
  style,
}: ProfileHeaderPopoverProps) {
  const { t } = useAppLanguage();

  return (
    <View style={[styles.container, style]}>
      <MenuItem
        icon={<Feather color="#C7D2FE" name="at-sign" size={15} />}
        label={t("profile_header_change_username")}
        onPress={onChangeUsernamePress}
        separated
      />
      <MenuItem
        icon={<Feather color="#C7D2FE" name="key" size={15} />}
        label={t("profile_header_change_password")}
        onPress={onChangePasswordPress}
        separated
      />
      <MenuItem
        icon={
          <MaterialCommunityIcons color="#C7D2FE" name="cancel" size={16} />
        }
        label={t("profile_header_blocked_list")}
        onPress={onBlockedListPress}
        separated
      />
      <MenuItem
        danger
        icon={<Ionicons color="#F87171" name="log-out-outline" size={18} />}
        label={t("profile_header_logout")}
        onPress={onLogoutPress}
      />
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
  menuItem: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "transparent",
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
    width: 18,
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
    color: "#F87171",
  },
});
