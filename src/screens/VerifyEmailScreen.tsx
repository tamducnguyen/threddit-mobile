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
  ResendCodeLink,
  VerificationCodeField,
} from "../components";
import { useAppLanguage } from "../i18n";
import { COLORS, TITLE_FONT } from "../theme";

const RESEND_TIMEOUT_SECONDS = 5 * 60 - 1;
const RESEND_COOLDOWN_SECONDS = 60;

type VerifyEmailScreenProps = {
  code: string;
  email: string;
  isResending?: boolean;
  isSubmitting?: boolean;
  onBack: () => void;
  onResend: () => Promise<boolean> | boolean;
  onSubmit: () => void;
  setCode: (value: string) => void;
};

export function VerifyEmailScreen({
  code,
  email,
  isResending = false,
  isSubmitting = false,
  onBack,
  onResend,
  onSubmit,
  setCode,
}: VerifyEmailScreenProps) {
  const { t } = useAppLanguage();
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

  const handleResend = async () => {
    if (resendSecondsLeft > 0 || isResending) {
      return;
    }

    const didResend = await onResend();

    if (didResend === false) {
      return;
    }

    setCode("");
    setSecondsLeft(RESEND_TIMEOUT_SECONDS);
    setResendSecondsLeft(RESEND_COOLDOWN_SECONDS);
  };

  const formatCountdown = (value: number) => {
    const minutes = Math.floor(value / 60);
    const seconds = value % 60;

    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  };

  const isSubmitDisabled = code.length !== 6 || isSubmitting;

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
              {t("verify_email_title")}
            </Text>
            <Text style={[styles.subtitle, isCompactLayout && styles.subtitleCompact]}>
              {t("verify_email_subtitle")}
            </Text>
          </View>

          <VerificationCodeField
            code={code}
            compact={isCompactLayout}
            expiryCountdown={formatCountdown(secondsLeft)}
            headerAction={
              <ResendCodeLink
                onPress={handleResend}
                secondsLeft={resendSecondsLeft}
              />
            }
            onChangeCode={setCode}
          />

          <View style={[styles.footerActions, isCompactLayout && styles.footerActionsCompact]}>
            <Pressable
              disabled={isSubmitDisabled}
              onPress={onSubmit}
              style={({ pressed }) => [
                styles.confirmButton,
                isSubmitDisabled && styles.confirmButtonDisabled,
                pressed && !isSubmitDisabled && styles.confirmButtonPressed,
              ]}
            >
              <Text style={styles.confirmButtonText}>
                {isSubmitting ? t("verify_email_confirming") : t("common_confirm")}
              </Text>
            </Pressable>

            <Pressable
              disabled={isSubmitting || isResending}
              onPress={onBack}
              style={({ pressed }) => [
                styles.backLink,
                isCompactLayout && styles.backLinkCompact,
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
                {t("common_back_to_signup")}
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
    paddingTop: 40,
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
    paddingTop: 32,
    paddingBottom: 72,
  },
  headerBlockCompact: {
    paddingTop: 20,
    paddingBottom: 44,
  },
  logo: {
    paddingTop: 32,
  },
  logoCompact: {
    fontSize: 42,
  },
  heroBlock: {
    alignItems: "center",
    gap: 14,
    paddingBottom: 30,
  },
  heroBlockCompact: {
    gap: 10,
    paddingBottom: 28,
  },
  title: {
    color: COLORS.white,
    fontFamily: TITLE_FONT,
    fontSize: 30,
    textAlign: "center",
  },
  titleCompact: {
    fontSize: 26,
  },
  subtitle: {
    color: COLORS.muted,
    fontSize: 14,
    textAlign: "center",
  },
  subtitleCompact: {
    maxWidth: 300,
  },
  footerActions: {
    marginTop: "auto",
    gap: 18,
    paddingTop: 32,
  },
  footerActionsCompact: {
    gap: 14,
    paddingTop: 18,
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
    gap: 6,
    paddingTop: 2,
  },
  backLinkCompact: {
    paddingTop: 0,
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
