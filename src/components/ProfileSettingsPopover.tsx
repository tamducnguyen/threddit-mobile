import { Feather, Ionicons } from "@expo/vector-icons";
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

type ProfileSettingsPopoverProps = {
  onChangeLanguagePress?: () => void;
  onChangeThemePress?: () => void;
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

export function ProfileSettingsPopover({
  onChangeLanguagePress,
  onChangeThemePress,
  style,
}: ProfileSettingsPopoverProps) {
  const { t } = useAppLanguage();

  return (
    <View style={[styles.container, style]}>
      <MenuItem
        icon={<Feather color="#C7D2FE" name="globe" size={15} />}
        label={t("profile_settings_change_language")}
        onPress={onChangeLanguagePress}
        separated
      />
      <MenuItem
        icon={
          <Ionicons color="#C7D2FE" name="color-palette-outline" size={16} />
        }
        label={t("profile_settings_change_theme")}
        onPress={onChangeThemePress}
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
});
