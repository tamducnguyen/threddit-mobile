import { Pressable, StyleSheet, Text } from "react-native";
import { useAppLanguage } from "../i18n";
import { COLORS } from "../theme";

type ResendCodeLinkProps = {
  onPress: () => void;
  secondsLeft: number;
};

export function ResendCodeLink({
  secondsLeft,
  onPress,
}: ResendCodeLinkProps) {
  const { t } = useAppLanguage();
  const isReady = secondsLeft === 0;

  return (
    <Pressable
      disabled={!isReady}
      onPress={onPress}
      style={({ pressed }) => [
        styles.link,
        !isReady && styles.linkDisabled,
        pressed && isReady && styles.linkPressed,
      ]}
    >
      <Text style={[styles.text, isReady && styles.textReady]}>
        {isReady
          ? t("verification_resend_code")
          : t("verification_resend_code_countdown", {
              seconds: secondsLeft,
            })}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: {
    alignItems: "center",
    justifyContent: "center",
  },
  linkPressed: {
    opacity: 0.72,
  },
  linkDisabled: {
    opacity: 1,
  },
  text: {
    color: COLORS.subtle,
    fontSize: 14,
    fontWeight: "500",
  },
  textReady: {
    color: COLORS.primary,
    fontWeight: "700",
  },
});
