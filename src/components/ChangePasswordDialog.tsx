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

type ChangePasswordDialogProps = {
  confirmedNewPassword: string;
  currentPassword: string;
  isSubmitting?: boolean;
  newPassword: string;
  onCancelPress?: () => void;
  onChangeConfirmedNewPassword?: (value: string) => void;
  onChangeCurrentPassword?: (value: string) => void;
  onChangeNewPassword?: (value: string) => void;
  onSavePress?: () => void;
};

type PasswordFieldProps = {
  label: string;
  onChangeText?: (value: string) => void;
  placeholder: string;
  value: string;
};

function PasswordField({
  label,
  onChangeText,
  placeholder,
  value,
}: PasswordFieldProps) {
  return (
    <View style={styles.fieldBlock}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        autoCapitalize="none"
        autoCorrect={false}
        placeholder={placeholder}
        placeholderTextColor={COLORS.faint}
        secureTextEntry
        selectionColor={COLORS.primary}
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
      />
    </View>
  );
}

export function ChangePasswordDialog({
  confirmedNewPassword,
  currentPassword,
  isSubmitting = false,
  newPassword,
  onCancelPress,
  onChangeConfirmedNewPassword,
  onChangeCurrentPassword,
  onChangeNewPassword,
  onSavePress,
}: ChangePasswordDialogProps) {
  const { t } = useAppLanguage();

  return (
    <View style={styles.container}>
      <View style={styles.iconWrap}>
        <Feather color={COLORS.primary} name="key" size={22} />
      </View>

      <View style={styles.headerBlock}>
        <Text style={styles.title}>{t("password_dialog_title")}</Text>
        <Text style={styles.description}>{t("password_dialog_description")}</Text>
      </View>

      <View style={styles.formBlock}>
        <PasswordField
          label={t("password_dialog_current_label")}
          placeholder={t("password_dialog_current_placeholder")}
          value={currentPassword}
          onChangeText={onChangeCurrentPassword}
        />
        <PasswordField
          label={t("password_dialog_new_label")}
          placeholder={t("password_dialog_new_placeholder")}
          value={newPassword}
          onChangeText={onChangeNewPassword}
        />
        <PasswordField
          label={t("password_dialog_confirm_label")}
          placeholder={t("password_dialog_confirm_placeholder")}
          value={confirmedNewPassword}
          onChangeText={onChangeConfirmedNewPassword}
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
  formBlock: {
    gap: 14,
  },
  fieldBlock: {
    gap: 8,
  },
  fieldLabel: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "600",
  },
  input: {
    height: 52,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(51,65,85,0.55)",
    backgroundColor: "rgba(15,23,35,0.68)",
    paddingHorizontal: 16,
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "600",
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
