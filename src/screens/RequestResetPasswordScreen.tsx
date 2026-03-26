import { Ionicons } from "@expo/vector-icons";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import {
  AppLogo,
  GlowBackdrop,
  InputField,
  PrimaryButton,
} from "../components";
import { useAppLanguage } from "../i18n";
import { COLORS, TITLE_FONT } from "../theme";

type RequestResetPasswordScreenProps = {
  email: string;
  isSubmitting?: boolean;
  onBack: () => void;
  onSubmit: () => void;
  setEmail: (value: string) => void;
};

export function RequestResetPasswordScreen({
  email,
  isSubmitting = false,
  onBack,
  onSubmit,
  setEmail,
}: RequestResetPasswordScreenProps) {
  const { t } = useAppLanguage();
  const { height } = useWindowDimensions();
  const isCompactLayout = height < 780;
  const isShortLayout = height < 700;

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
          <View style={styles.headerSection}>
            <View style={[styles.logoWrap, isCompactLayout && styles.logoWrapCompact]}>
              <AppLogo style={[styles.logo, isCompactLayout && styles.logoCompact]} />
            </View>

            <View style={[styles.titleBlock, isCompactLayout && styles.titleBlockCompact]}>
              <Text style={[styles.title, isCompactLayout && styles.titleCompact]}>
                {t("request_reset_title")}
              </Text>
              <Text style={[styles.subtitle, isCompactLayout && styles.subtitleCompact]}>
                {t("request_reset_subtitle")}
              </Text>
            </View>
          </View>

          <View style={[styles.formSection, isCompactLayout && styles.formSectionCompact]}>
            <InputField
              label={t("auth_email")}
              placeholder={t("auth_email")}
              value={email}
              onChangeText={setEmail}
            />
            <PrimaryButton
              disabled={!email.trim() || isSubmitting}
              label={
                isSubmitting
                  ? t("request_reset_sending_code")
                  : t("request_reset_send_code")
              }
              onPress={onSubmit}
            />
          </View>

          <Pressable
            disabled={isSubmitting}
            onPress={onBack}
            style={({ pressed }) => [
              styles.footerLink,
              isCompactLayout && styles.footerLinkCompact,
              pressed && !isSubmitting && styles.footerLinkPressed,
            ]}
          >
            <Ionicons color={COLORS.subtle} name="arrow-back-outline" size={15} />
            <Text style={[styles.footerText, isSubmitting && styles.footerTextDisabled]}>
              {t("common_back_to_login")}
            </Text>
          </Pressable>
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
    paddingTop: 32,
    paddingBottom: 32,
  },
  contentCompact: {
    paddingTop: 40,
    paddingBottom: 32,
  },
  contentShort: {
    paddingTop: 24,
    paddingBottom: 24,
  },
  headerSection: {
    alignItems: "center",
  },
  logo: {
    fontSize: 60,
  },
  logoCompact: {
    fontSize: 46,
  },
  logoWrap: {
    alignItems: "center",
    paddingBottom: 64,
    paddingTop: 60,
  },
  logoWrapCompact: {
    paddingBottom: 36,
  },
  titleBlock: {
    alignItems: "center",
    gap: 10,
  },
  titleBlockCompact: {
    gap: 8,
  },
  title: {
    color: COLORS.white,
    fontFamily: TITLE_FONT,
    fontSize: 40,
  },
  titleCompact: {
    fontSize: 34,
  },
  subtitle: {
    color: COLORS.subtle,
    fontSize: 16,
    textAlign: "center",
  },
  subtitleCompact: {
    fontSize: 15,
  },
  formSection: {
    gap: 18,
    paddingTop: 36,
  },
  formSectionCompact: {
    gap: 14,
    paddingTop: 24,
  },
  footerLink: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: "auto",
    paddingTop: 32,
  },
  footerLinkCompact: {
    paddingTop: 20,
  },
  footerLinkPressed: {
    opacity: 0.72,
  },
  footerText: {
    color: COLORS.subtle,
    fontSize: 16,
    fontWeight: "500",
  },
  footerTextDisabled: {
    opacity: 0.6,
  },
});
