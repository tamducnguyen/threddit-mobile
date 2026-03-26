import { Feather, Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useAppLanguage, type AppLanguage } from "../i18n";
import { COLORS } from "../theme";

type ChangeLanguageDialogProps = {
  onCancelPress?: () => void;
  onChangeLanguage?: (value: AppLanguage) => void;
  onSavePress?: () => void;
  value: AppLanguage;
};

type LanguageOption = {
  keywords: string[];
  label: string;
  value: AppLanguage;
};

const LANGUAGE_OPTIONS: LanguageOption[] = [
  {
    keywords: ["vietnamese", "viet", "vi", "tieng viet", "tiếng việt"],
    label: "Tiếng Việt",
    value: "vi",
  },
  {
    keywords: ["english", "eng", "en", "tiếng anh", "tieng anh"],
    label: "English",
    value: "en",
  },
];

function normalizeSearchValue(value: string) {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
}

export function ChangeLanguageDialog({
  onCancelPress,
  onChangeLanguage,
  onSavePress,
  value,
}: ChangeLanguageDialogProps) {
  const { t } = useAppLanguage();
  const [searchQuery, setSearchQuery] = useState("");
  const normalizedQuery = normalizeSearchValue(searchQuery);

  const filteredOptions = useMemo(() => {
    if (!normalizedQuery) {
      return LANGUAGE_OPTIONS;
    }

    return LANGUAGE_OPTIONS.filter((option) => {
      const description =
        option.value === "vi"
          ? t("language_option_vi_description")
          : t("language_option_en_description");
      const haystacks = [
        option.label,
        description,
        option.value,
        ...option.keywords,
      ].map(normalizeSearchValue);

      return haystacks.some((item) => item.includes(normalizedQuery));
    });
  }, [normalizedQuery, t]);

  return (
    <View style={styles.container}>
      <View style={styles.iconWrap}>
        <Feather color={COLORS.primary} name="globe" size={22} />
      </View>

      <View style={styles.headerBlock}>
        <Text style={styles.title}>{t("language_dialog_title")}</Text>
        <Text style={styles.description}>{t("language_dialog_description")}</Text>
      </View>

      <View style={styles.searchWrap}>
        <Feather
          color={normalizedQuery ? COLORS.primary : COLORS.subtle}
          name="search"
          size={16}
          style={styles.searchIcon}
        />
        <TextInput
          placeholder={t("language_dialog_search_placeholder")}
          placeholderTextColor={COLORS.faint}
          selectionColor={COLORS.primary}
          style={styles.searchInput}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery ? (
          <Pressable
            hitSlop={8}
            onPress={() => {
              setSearchQuery("");
            }}
            style={({ pressed }) => [
              styles.clearButton,
              pressed && styles.clearButtonPressed,
            ]}
          >
            <Ionicons color={COLORS.subtle} name="close" size={16} />
          </Pressable>
        ) : null}
      </View>

      <View style={styles.optionListShell}>
        <ScrollView
          contentContainerStyle={styles.optionListContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {filteredOptions.length > 0 ? (
            filteredOptions.map((option) => {
              const isActive = option.value === value;
              const description =
                option.value === "vi"
                  ? t("language_option_vi_description")
                  : t("language_option_en_description");

              return (
                <Pressable
                  key={option.value}
                  onPress={() => {
                    onChangeLanguage?.(option.value);
                  }}
                  style={({ pressed }) => [
                    styles.optionButton,
                    isActive && styles.optionButtonActive,
                    pressed && styles.optionButtonPressed,
                  ]}
                >
                  <View style={styles.optionTextWrap}>
                    <Text style={styles.optionLabel}>{option.label}</Text>
                    <Text style={styles.optionDescription}>{description}</Text>
                  </View>
                  <Ionicons
                    color={isActive ? COLORS.primary : COLORS.subtle}
                    name={isActive ? "radio-button-on" : "radio-button-off"}
                    size={20}
                  />
                </Pressable>
              );
            })
          ) : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateText}>{t("language_dialog_empty")}</Text>
            </View>
          )}
        </ScrollView>
      </View>

      <View style={styles.actionRow}>
        <Pressable
          onPress={onCancelPress}
          style={({ pressed }) => [
            styles.secondaryButton,
            pressed && styles.secondaryButtonPressed,
          ]}
        >
          <Text style={styles.secondaryButtonText}>{t("common_cancel")}</Text>
        </Pressable>

        <Pressable
          onPress={onSavePress}
          style={({ pressed }) => [
            styles.primaryButton,
            pressed && styles.primaryButtonPressed,
          ]}
        >
          <Text style={styles.primaryButtonText}>{t("common_apply")}</Text>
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
  searchWrap: {
    height: 48,
    position: "relative",
    justifyContent: "center",
  },
  searchIcon: {
    position: "absolute",
    left: 16,
    zIndex: 1,
  },
  searchInput: {
    height: "100%",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(51,65,85,0.55)",
    backgroundColor: "rgba(15,23,35,0.68)",
    paddingLeft: 42,
    paddingRight: 40,
    color: COLORS.white,
    fontSize: 14,
  },
  clearButton: {
    position: "absolute",
    right: 14,
    width: 22,
    height: 22,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
  },
  clearButtonPressed: {
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  optionListShell: {
    maxHeight: 240,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
    backgroundColor: "rgba(10,18,30,0.35)",
    overflow: "hidden",
  },
  optionListContent: {
    gap: 12,
    padding: 12,
  },
  optionButton: {
    minHeight: 68,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    backgroundColor: "rgba(15,23,35,0.55)",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  optionButtonActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
  },
  optionButtonPressed: {
    opacity: 0.9,
  },
  optionTextWrap: {
    flex: 1,
    gap: 4,
  },
  optionLabel: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "600",
  },
  optionDescription: {
    color: COLORS.muted,
    fontSize: 13,
    lineHeight: 18,
  },
  emptyState: {
    minHeight: 120,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  emptyStateText: {
    color: COLORS.subtle,
    fontSize: 14,
    textAlign: "center",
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

export type { AppLanguage } from "../i18n";
