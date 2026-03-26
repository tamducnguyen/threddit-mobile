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

type MoreOptionPopoverProps = {
  isOwner?: boolean;
  onBlockPress?: () => void;
  onDeletePress?: () => void;
  onEditPress?: () => void;
  onPinPress?: () => void;
  onReportPress?: () => void;
  pinLabel?: string;
  showPinAction?: boolean;
  style?: StyleProp<ViewStyle>;
};

type MoreOptionPopoverGuestProps = Omit<
  MoreOptionPopoverProps,
  "isOwner" | "onDeletePress" | "onEditPress" | "onPinPress" | "pinLabel" | "showPinAction"
>;
type MoreOptionPopoverOwnerProps = Omit<
  MoreOptionPopoverProps,
  "isOwner" | "onBlockPress" | "onReportPress"
>;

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

export function MoreOptionPopover({
  isOwner = false,
  onBlockPress,
  onDeletePress,
  onEditPress,
  onPinPress,
  onReportPress,
  pinLabel,
  showPinAction = false,
  style,
}: MoreOptionPopoverProps) {
  const { t } = useAppLanguage();
  const resolvedPinLabel = pinLabel ?? t("common_pin_post");

  return (
    <View style={[styles.container, style]}>
      {isOwner ? (
        <>
          <MenuItem
            icon={<Feather color="#C7D2FE" name="edit-2" size={15} />}
            label={t("common_edit")}
            onPress={onEditPress}
            separated={showPinAction || Boolean(onDeletePress)}
          />
          {showPinAction ? (
            <MenuItem
              icon={
                <MaterialCommunityIcons
                  color="#C7D2FE"
                  name="pin-outline"
                  size={16}
                />
              }
              label={resolvedPinLabel}
              onPress={onPinPress}
              separated={Boolean(onDeletePress)}
            />
          ) : null}
          <MenuItem
            danger
            icon={
              <MaterialCommunityIcons
                color="#F87171"
                name="trash-can-outline"
                size={16}
              />
            }
            label={t("common_delete_content")}
            onPress={onDeletePress}
          />
        </>
      ) : (
        <>
          <MenuItem
            icon={<Feather color="#C7D2FE" name="alert-triangle" size={16} />}
            label={t("common_report_title")}
            onPress={onReportPress}
            separated
          />
          <MenuItem
            icon={<Ionicons color="#C7D2FE" name="ban-outline" size={16} />}
            label={t("common_block_user")}
            onPress={onBlockPress}
          />
        </>
      )}
    </View>
  );
}

export function MoreOptionPopoverGuest(props: MoreOptionPopoverGuestProps) {
  return <MoreOptionPopover {...props} isOwner={false} />;
}

export function MoreOptionPopoverOwner(props: MoreOptionPopoverOwnerProps) {
  return <MoreOptionPopover {...props} isOwner />;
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
