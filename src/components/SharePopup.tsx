import { useState } from "react";
import { Feather, Ionicons } from "@expo/vector-icons";
import EmojiSelector, { Categories } from "react-native-emoji-selector";
import type { StyleProp, ViewStyle } from "react-native";
import { Image, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useAppLanguage } from "../i18n";
import { COLORS } from "../theme";

type SharePopupUser = {
  avatarUrl: string;
  displayName: string;
};

type SharePopupProps = {
  isSubmitting?: boolean;
  message: string;
  onChangeMessage: (value: string) => void;
  onEmojiPress?: () => void;
  onSharePress?: () => void;
  shareLabel?: string;
  style?: StyleProp<ViewStyle>;
  user: SharePopupUser;
};

function getInitials(value: string) {
  const words = value.split(/[_\s-]+/).filter(Boolean);

  return words
    .slice(0, 2)
    .map((item) => item[0]?.toUpperCase() ?? "")
    .join("");
}

export function SharePopup({
  isSubmitting = false,
  message,
  onChangeMessage,
  onEmojiPress,
  onSharePress,
  shareLabel,
  style,
  user,
}: SharePopupProps) {
  const { t } = useAppLanguage();
  const initials = getInitials(user.displayName);
  const [isEmojiPickerVisible, setIsEmojiPickerVisible] = useState(false);
  const resolvedShareLabel = shareLabel ?? t("share_popup_share_now");

  const handleEmojiToggle = () => {
    setIsEmojiPickerVisible((currentValue) => !currentValue);
    onEmojiPress?.();
  };

  const handleEmojiSelect = (emoji: string) => {
    onChangeMessage(`${message}${emoji}`);
  };

  return (
    <View style={[styles.sheet, style]}>
      <View style={styles.handleRow}>
        <View style={styles.handle} />
      </View>

      <View style={styles.userRow}>
        <View style={styles.avatarRing}>
          {user.avatarUrl ? (
            <Image source={{ uri: user.avatarUrl }} style={styles.avatarImage} />
          ) : (
            <View style={styles.avatarFallback}>
              <Text style={styles.avatarFallbackText}>{initials}</Text>
            </View>
          )}
        </View>

        <Text style={styles.displayName}>{user.displayName}</Text>
      </View>

      <View style={styles.textareaShell}>
        <TextInput
          multiline
          placeholder={t("share_popup_placeholder")}
          placeholderTextColor={COLORS.subtle}
          selectionColor={COLORS.primary}
          style={styles.textarea}
          textAlignVertical="top"
          value={message}
          onChangeText={onChangeMessage}
          onFocus={() => setIsEmojiPickerVisible(false)}
        />
      </View>

      {isEmojiPickerVisible ? (
        <View style={styles.emojiPicker}>
          <EmojiSelector
            category={Categories.emotion}
            columns={8}
            onEmojiSelected={handleEmojiSelect}
            placeholder={t("common_search_emoji")}
            showHistory={false}
            showSearchBar={false}
            showSectionTitles={false}
            showTabs
            theme={COLORS.primary}
          />
        </View>
      ) : null}

      <View style={styles.actionRow}>
        <Pressable
          disabled={isSubmitting}
          onPress={onSharePress}
          style={({ pressed }) => [
            styles.shareButton,
            isSubmitting && styles.disabledButton,
            pressed && !isSubmitting && styles.primaryPressed,
          ]}
        >
          <Feather color={COLORS.white} name="send" size={18} />
          <Text style={styles.shareButtonText}>
            {isSubmitting ? t("share_popup_submitting") : resolvedShareLabel}
          </Text>
        </Pressable>

        <Pressable
          disabled={isSubmitting}
          onPress={handleEmojiToggle}
          style={({ pressed }) => [
            styles.secondaryButton,
            isSubmitting && styles.disabledButton,
            pressed && !isSubmitting && styles.secondaryPressed,
          ]}
        >
          <Ionicons color={COLORS.white} name="happy-outline" size={20} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    gap: 24,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.10)",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: COLORS.panelAlt,
    paddingHorizontal: 24,
    paddingTop: 9,
    paddingBottom: 48,
    shadowColor: COLORS.black,
    shadowOpacity: 0.25,
    shadowRadius: 24,
    shadowOffset: {
      width: 0,
      height: -8,
    },
    elevation: 20,
  },
  handleRow: {
    alignItems: "center",
    justifyContent: "center",
  },
  handle: {
    width: 48,
    height: 6,
    borderRadius: 999,
    backgroundColor: "rgba(100, 116, 139, 0.3)",
  },
  userRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  avatarRing: {
    width: 48,
    height: 48,
    padding: 4,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: "rgba(59, 130, 246, 0.5)",
  },
  avatarImage: {
    width: "100%",
    height: "100%",
    borderRadius: 999,
  },
  avatarFallback: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    backgroundColor: COLORS.panel,
  },
  avatarFallbackText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "700",
  },
  displayName: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: "700",
    lineHeight: 28,
  },
  textareaShell: {
    minHeight: 118,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",
    backgroundColor: "rgba(255,255,255,0.05)",
    paddingHorizontal: 17,
    paddingTop: 17,
    paddingBottom: 16,
  },
  textarea: {
    minHeight: 84,
    color: COLORS.text,
    fontSize: 14,
    lineHeight: 20,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  emojiPicker: {
    height: 260,
    overflow: "hidden",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",
    backgroundColor: "rgba(255,255,255,0.05)",
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  shareButton: {
    flex: 1,
    minHeight: 56,
    borderRadius: 24,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
  },
  shareButtonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: "700",
  },
  secondaryButton: {
    width: 56,
    height: 56,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",
  },
  disabledButton: {
    opacity: 0.68,
  },
  primaryPressed: {
    opacity: 0.86,
  },
  secondaryPressed: {
    backgroundColor: "rgba(255,255,255,0.12)",
  },
});
