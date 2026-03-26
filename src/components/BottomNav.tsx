import { Feather, Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAppLanguage } from "../i18n";
import { COLORS } from "../theme";

type BottomNavProps = {
  active: "home" | "notification" | "profile" | "reel";
  onCreatePress?: () => void;
  onHomePress: () => void;
  onNotificationPress?: () => void;
  onProfilePress: () => void;
  onReelPress?: () => void;
  unreadNotificationCount?: number;
};

type BottomNavItemKey = BottomNavProps["active"];

type NavItemProps = {
  active?: boolean;
  badgeVisible?: boolean;
  icon: React.ReactNode;
  label: string;
  onPress?: () => void;
};

function NavItem({
  active,
  badgeVisible = false,
  icon,
  label,
  onPress,
}: NavItemProps) {
  return (
    <Pressable
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [
        styles.navItem,
        pressed && styles.navItemPressed,
      ]}
    >
      <View style={styles.iconWrap}>
        {icon}
        {badgeVisible ? <View style={styles.notificationDot} /> : null}
      </View>
      <Text style={[styles.navLabel, active && styles.navLabelActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

type NavItemConfig = {
  badgeVisible?: boolean;
  key: BottomNavItemKey;
  label: string;
  onPress?: () => void;
  renderIcon: (isActive: boolean) => React.ReactNode;
};

export function BottomNav({
  active,
  onCreatePress,
  onHomePress,
  onNotificationPress,
  onProfilePress,
  onReelPress,
  unreadNotificationCount = 0,
}: BottomNavProps) {
  const { t } = useAppLanguage();
  const leftNavItems: NavItemConfig[] = [
    {
      key: "home",
      label: t("common_home"),
      onPress: onHomePress,
      renderIcon: (isActive) => (
        <Ionicons
          color={isActive ? COLORS.primary : COLORS.muted}
          name={isActive ? "home" : "home-outline"}
          size={24}
        />
      ),
    },
    {
      key: "reel",
      label: t("reel_title"),
      onPress: onReelPress,
      renderIcon: (isActive) => (
        <MaterialCommunityIcons
          color={isActive ? COLORS.primary : COLORS.muted}
          name={isActive ? "movie-open-play" : "movie-play-outline"}
          size={24}
        />
      ),
    },
  ];
  const rightNavItems: NavItemConfig[] = [
    {
      badgeVisible: unreadNotificationCount > 0 && active !== "notification",
      key: "notification",
      label: t("common_notifications"),
      onPress: onNotificationPress,
      renderIcon: (isActive) => (
        <Ionicons
          color={isActive ? COLORS.primary : COLORS.muted}
          name={isActive ? "notifications" : "notifications-outline"}
          size={24}
        />
      ),
    },
    {
      key: "profile",
      label: t("common_profile"),
      onPress: onProfilePress,
      renderIcon: (isActive) => (
        <Ionicons
          color={isActive ? COLORS.primary : COLORS.muted}
          name={isActive ? "person-circle" : "person-circle-outline"}
          size={24}
        />
      ),
    },
  ];

  const renderNavItem = ({ badgeVisible, key, label, onPress, renderIcon }: NavItemConfig) => {
    const isActive = active === key;

    return (
      <NavItem
        active={isActive}
        badgeVisible={badgeVisible}
        icon={renderIcon(isActive)}
        key={key}
        label={label}
        onPress={onPress}
      />
    );
  };

  return (
    <View style={styles.bottomNav}>
      <View style={styles.bottomNavInner}>
        {leftNavItems.map(renderNavItem)}

        <View style={styles.navFabSlot}>
          <Pressable
            hitSlop={8}
            onPress={onCreatePress}
            style={({ pressed }) => [
              styles.createFab,
              pressed && styles.pressedScale,
            ]}
          >
            <Feather color={COLORS.white} name="plus" size={35} />
          </Pressable>
        </View>

        {rightNavItems.map(renderNavItem)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bottomNav: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 88,
    paddingTop: 9,
    paddingRight: 16,
    paddingBottom: 16,
    paddingLeft: 16,
    backgroundColor: "#1B2331",
    borderTopWidth: 1,
    borderTopColor: "#2D3748",
  },
  bottomNavInner: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  navItem: {
    width: 65,
    alignItems: "center",
    gap: 6,
  },
  navItemPressed: {
    opacity: 0.72,
  },
  iconWrap: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  notificationDot: {
    position: "absolute",
    top: -1,
    right: -2,
    width: 8,
    height: 8,
    borderRadius: 999,
    backgroundColor: "#EF4444",
  },
  navLabel: {
    color: COLORS.muted,
    fontSize: 10,
    lineHeight: 15,
    fontWeight: "700",
    textAlign: "center",
  },
  navLabelActive: {
    color: COLORS.primary,
  },
  navFabSlot: {
    width: 80,
    height: 32,
    alignItems: "center",
  },
  createFab: {
    position: "absolute",
    top: -48,
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 4,
    borderColor: "#1B2331",
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: COLORS.primary,
    shadowOpacity: 0.5,
    shadowRadius: 15,
    elevation: 16,
  },
  pressedScale: {
    transform: [{ scale: 0.98 }],
  },
});
