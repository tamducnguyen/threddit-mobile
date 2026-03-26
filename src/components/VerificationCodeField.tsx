import { type ReactNode, useRef } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useAppLanguage } from "../i18n";
import { COLORS } from "../theme";

const CODE_LENGTH = 6;

type VerificationCodeFieldProps = {
  code: string;
  compact?: boolean;
  expiryCountdown: string;
  headerAction?: ReactNode;
  onChangeCode: (value: string) => void;
};

export function VerificationCodeField({
  code,
  compact,
  expiryCountdown,
  headerAction,
  onChangeCode,
}: VerificationCodeFieldProps) {
  const { t } = useAppLanguage();
  const codeInputRef = useRef<TextInput>(null);

  const handleCodeChange = (value: string) => {
    onChangeCode(value.replace(/[^0-9]/g, "").slice(0, CODE_LENGTH));
  };

  return (
    <View style={[styles.section, compact && styles.sectionCompact]}>
      <View style={styles.headerRow}>
        <Text style={styles.fieldLabel}>{t("verification_code_label")}</Text>
        {headerAction ? <View style={styles.headerAction}>{headerAction}</View> : null}
      </View>

      <Pressable onPress={() => codeInputRef.current?.focus()} style={styles.codeRow}>
        {Array.from({ length: CODE_LENGTH }, (_, index) => {
          const hasValue = Boolean(code[index]);
          const isActive =
            code.length === index ||
            (code.length === CODE_LENGTH && index === CODE_LENGTH - 1);

          return (
            <View
              key={index}
              style={[
                styles.codeCell,
                isActive && styles.codeCellActive,
                hasValue && styles.codeCellFilled,
              ]}
            >
              <Text style={[styles.codeDot, hasValue ? styles.codeDotFilled : styles.codeDotIdle]}>
                •
              </Text>
            </View>
          );
        })}
      </Pressable>

      <TextInput
        autoFocus
        keyboardType="number-pad"
        maxLength={CODE_LENGTH}
        ref={codeInputRef}
        selectionColor={COLORS.primary}
        style={styles.hiddenInput}
        textContentType="oneTimeCode"
        value={code}
        onChangeText={handleCodeChange}
      />

      <View style={styles.expiryRow}>
        <Text style={styles.expiryText}>{t("verification_code_expiry")}</Text>
        <Text style={styles.expiryTime}>{expiryCountdown}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    paddingBottom: 32,
  },
  sectionCompact: {
    paddingBottom: 20,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingBottom: 12,
  },
  fieldLabel: {
    color: COLORS.subtle,
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
  headerAction: {
    flexShrink: 1,
  },
  codeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  codeCell: {
    width: 48,
    height: 56,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(51, 65, 85, 0.3)",
    backgroundColor: "rgba(18, 24, 38, 0.5)",
    alignItems: "center",
    justifyContent: "center",
  },
  codeCellActive: {
    borderColor: "rgba(59, 130, 246, 0.48)",
  },
  codeCellFilled: {
    backgroundColor: "rgba(18, 24, 38, 0.68)",
  },
  codeDot: {
    fontSize: 24,
    fontWeight: "700",
  },
  codeDotIdle: {
    color: "#6B7280",
  },
  codeDotFilled: {
    color: COLORS.text,
  },
  hiddenInput: {
    position: "absolute",
    opacity: 0,
    width: 1,
    height: 1,
  },
  expiryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 12,
  },
  expiryText: {
    color: COLORS.muted,
    fontSize: 12,
  },
  expiryTime: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "600",
  },
});
