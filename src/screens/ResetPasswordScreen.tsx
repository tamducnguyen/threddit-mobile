import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import {
  AppLogo,
  GlowBackdrop,
  InputField,
  ResendCodeLink,
  VerificationCodeField,
} from "../components";
import { useAppLanguage } from "../i18n";
import { COLORS, TITLE_FONT } from "../theme";

const RESEND_TIMEOUT_SECONDS = 5 * 60 - 1;
const RESEND_COOLDOWN_SECONDS = 60;

type ResetPasswordScreenProps = {
  email: string;
  isResending?: boolean;
  isSubmitting?: boolean;
  onBack: () => void;
  onResend: () => Promise<boolean> | boolean;
  onSubmit: (payload: {
    confirmedNewPassword: string;
    newPassword: string;
    verificationCode: string;
  }) => void;
};

export function ResetPasswordScreen({
  email,
  isResending = false,
  isSubmitting = false,
  onBack,
  onResend,
  onSubmit,
}: ResetPasswordScreenProps) {
  const { t } = useAppLanguage();
  const [verificationCode, setVerificationCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(RESEND_TIMEOUT_SECONDS);
  const [resendSecondsLeft, setResendSecondsLeft] = useState(
    RESEND_COOLDOWN_SECONDS,
  );
  const { height } = useWindowDimensions();
  const isCompactLayout = height < 780;
  const isShortLayout = height < 700;

  void email;

  useEffect(() => {
    const interval = setInterval(() => {
      setSecondsLeft((current) => (current > 0 ? current - 1 : 0));
      setResendSecondsLeft((current) => (current > 0 ? current - 1 : 0));
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const handleResendCode = async () => {
    if (resendSecondsLeft > 0 || isResending) {
      return;
    }

    const didResend = await onResend();

    if (didResend === false) {
      return;
    }

    setVerificationCode("");
    setSecondsLeft(RESEND_TIMEOUT_SECONDS);
    setResendSecondsLeft(RESEND_COOLDOWN_SECONDS);
  };

  const handleSubmit = () => {
    if (verificationCode.length !== 6 || !newPassword || !confirmPassword || isSubmitting) {
      return;
    }

    onSubmit({
      confirmedNewPassword: confirmPassword,
      newPassword,
      verificationCode,
    });
  };

  const formatCountdown = (value: number) => {
    const minutes = Math.floor(value / 60);
    const seconds = value % 60;

    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  };

  const isSubmitDisabled =
    verificationCode.length !== 6 || !newPassword || !confirmPassword || isSubmitting;

  return (
    <View style={styles.screen}>
      <GlowBackdrop />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.flexFill}
      >
        <ScrollView
          bounces={false}
          contentContainerStyle={[
            styles.content,
            isCompactLayout && styles.contentCompact,
            isShortLayout && styles.contentShort,
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.headerBlock, isCompactLayout && styles.headerBlockCompact]}>
            <AppLogo style={[styles.logo, isCompactLayout && styles.logoCompact]} />
          </View>

          <View style={[styles.heroBlock, isCompactLayout && styles.heroBlockCompact]}>
            <Text style={[styles.title, isCompactLayout && styles.titleCompact]}>
              {t("reset_password_title")}
            </Text>
            <Text style={[styles.subtitle, isCompactLayout && styles.subtitleCompact]}>
              {t("reset_password_subtitle")}
            </Text>
          </View>

          <VerificationCodeField
            code={verificationCode}
            compact={isCompactLayout}
            expiryCountdown={formatCountdown(secondsLeft)}
            headerAction={
              <ResendCodeLink
                onPress={handleResendCode}
                secondsLeft={resendSecondsLeft}
              />
            }
            onChangeCode={setVerificationCode}
          />

          <View style={[styles.passwordSection, isCompactLayout && styles.passwordSectionCompact]}>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>{t("password_dialog_new_label")}</Text>
              <InputField
                icon="eye-outline"
                placeholder={t("password_dialog_new_placeholder")}
                secureTextEntry
                value={newPassword}
                onChangeText={setNewPassword}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>{t("auth_confirm_password")}</Text>
              <InputField
                icon="eye-outline"
                placeholder={t("password_dialog_confirm_placeholder")}
                secureTextEntry
                value={confirmPassword}
                onChangeText={setConfirmPassword}
              />
            </View>
          </View>

          <View style={[styles.footerActions, isCompactLayout && styles.footerActionsCompact]}>
            <Pressable
              disabled={isSubmitDisabled}
              onPress={handleSubmit}
              style={({ pressed }) => [
                styles.confirmButton,
                isSubmitDisabled && styles.confirmButtonDisabled,
                pressed && !isSubmitDisabled && styles.confirmButtonPressed,
              ]}
            >
              <Text style={styles.confirmButtonText}>
                {isSubmitting ? t("reset_password_confirming") : t("common_confirm")}
              </Text>
            </Pressable>

            <Pressable
              disabled={isSubmitting || isResending}
              onPress={onBack}
              style={({ pressed }) => [
                styles.backLink,
                pressed && !isSubmitting && !isResending && styles.backLinkPressed,
              ]}
            >
              <Ionicons color={COLORS.subtle} name="arrow-back-outline" size={15} />
              <Text
                style={[
                  styles.backLinkText,
                  (isSubmitting || isResending) && styles.backLinkTextDisabled,
                ]}
              >
                {t("common_back_to_login")}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  flexFill: {
    flex: 1,
  },
  screen: {
    flex: 1,
    backgroundColor: COLORS.screen,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 33,
    paddingTop: 20,
    paddingBottom: 40,
  },
  contentCompact: {
    paddingTop: 28,
    paddingBottom: 28,
  },
  contentShort: {
    paddingTop: 20,
    paddingBottom: 24,
  },
  headerBlock: {
    alignItems: "center",
    paddingBottom: 48,
  },
  headerBlockCompact: {
    paddingTop: 20,
    paddingBottom: 32,
  },
  logo: {
    fontSize: 48,
    letterSpacing: 1.2,
  },
  logoCompact: {
    fontSize: 42,
    lineHeight: 44,
  },
  heroBlock: {
    alignItems: "center",
    gap: 11,
    paddingBottom: 32,
  },
  heroBlockCompact: {
    gap: 8,
    paddingBottom: 24,
  },
  title: {
    color: COLORS.white,
    fontFamily: TITLE_FONT,
    fontSize: 30,
    textAlign: "center",
  },
  titleCompact: {
    fontSize: 26,
    lineHeight: 32,
  },
  subtitle: {
    color: COLORS.muted,
    fontSize: 14,
    lineHeight: 22,
    textAlign: "center",
  },
  subtitleCompact: {
    maxWidth: 288,
  },
  passwordSection: {
    gap: 24,
    paddingBottom: 40,
  },
  passwordSectionCompact: {
    gap: 18,
    paddingBottom: 28,
  },
  fieldGroup: {
    gap: 8,
  },
  fieldLabel: {
    color: COLORS.subtle,
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
  footerActions: {
    marginTop: "auto",
    gap: 24,
    paddingTop: 20,
  },
  footerActionsCompact: {
    gap: 18,
    paddingTop: 8,
  },
  confirmButton: {
    minHeight: 56,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primary,
    shadowColor: COLORS.primary,
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 10,
  },
  confirmButtonDisabled: {
    opacity: 0.6,
  },
  confirmButtonPressed: {
    transform: [{ scale: 0.985 }],
  },
  confirmButtonText: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: "700",
  },
  backLink: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  backLinkPressed: {
    opacity: 0.72,
  },
  backLinkText: {
    color: COLORS.subtle,
    fontSize: 14,
    fontWeight: "500",
  },
  backLinkTextDisabled: {
    opacity: 0.6,
  },
});
