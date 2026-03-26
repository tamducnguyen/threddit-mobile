import { Feather } from "@expo/vector-icons";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useAppLanguage } from "../i18n";
import { COLORS } from "../theme";

type ChangeUsernameDialogProps = {
  isSubmitting?: boolean;
  onCancelPress?: () => void;
  onChangeUsername?: (value: string) => void;
  onSavePress?: () => void;
  username: string;
};

export function ChangeUsernameDialog({
  isSubmitting = false,
  onCancelPress,
  onChangeUsername,
  onSavePress,
  username,
}: ChangeUsernameDialogProps) {
  const { t } = useAppLanguage();

  return (
    <View style={styles.container}>
      <View style={styles.iconWrap}>
        <Feather color={COLORS.primary} name="at-sign" size={22} />
      </View>

      <View style={styles.headerBlock}>
        <Text style={styles.title}>{t("username_dialog_title")}</Text>
        <Text style={styles.description}>{t("username_dialog_description")}</Text>
      </View>

      <View style={styles.inputShell}>
        <Text style={styles.inputPrefix}>@</Text>
        <TextInput
          autoCapitalize="none"
          autoCorrect={false}
          editable={!isSubmitting}
          placeholder={t("username_dialog_placeholder")}
          placeholderTextColor={COLORS.faint}
          selectionColor={COLORS.primary}
          style={styles.input}
          value={username}
          onChangeText={onChangeUsername}
        />
      </View>

      <View style={styles.actionRow}>
        <Pressable
          disabled={isSubmitting}
          onPress={onCancelPress}
          style={({ pressed }) => [
            styles.secondaryButton,
            pressed && !isSubmitting && styles.secondaryButtonPressed,
          ]}
        >
          <Text style={styles.secondaryButtonText}>{t("common_cancel")}</Text>
        </Pressable>

        <Pressable
          disabled={isSubmitting}
          onPress={onSavePress}
          style={({ pressed }) => [
            styles.primaryButton,
            pressed && !isSubmitting && styles.primaryButtonPressed,
          ]}
        >
          <Text style={styles.primaryButtonText}>
            {isSubmitting ? t("common_saving") : t("common_save")}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 20,
    width: "100%",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    backgroundColor: COLORS.panelAlt,
    paddingHorizontal: 20,
    paddingVertical: 24,
    shadowColor: COLORS.black,
    shadowOffset: {
      width: 0,
      height: 10,
    },
    shadowOpacity: 0.32,
    shadowRadius: 28,
    elevation: 20,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primarySoft,
  },
  headerBlock: {
    gap: 8,
  },
  title: {
    color: COLORS.white,
    fontSize: 20,
    fontWeight: "700",
    lineHeight: 28,
  },
  description: {
    color: COLORS.muted,
    fontSize: 14,
    lineHeight: 20,
  },
  inputShell: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(51,65,85,0.55)",
    backgroundColor: "rgba(15,23,35,0.68)",
    paddingHorizontal: 16,
  },
  inputPrefix: {
    color: COLORS.subtle,
    fontSize: 16,
    fontWeight: "600",
  },
  input: {
    flex: 1,
    color: COLORS.white,
    fontSize: 16,
    fontWeight: "600",
    paddingVertical: 0,
  },
  actionRow: {
    flexDirection: "row",
    gap: 12,
  },
  secondaryButton: {
    flex: 1,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",
    backgroundColor: "rgba(255,255,255,0.04)",
  },
  secondaryButtonPressed: {
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  secondaryButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "600",
  },
  primaryButton: {
    flex: 1,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    backgroundColor: COLORS.primary,
  },
  primaryButtonPressed: {
    opacity: 0.88,
  },
  primaryButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "700",
  },
});
