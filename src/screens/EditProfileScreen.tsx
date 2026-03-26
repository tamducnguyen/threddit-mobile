import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { BackButton, BottomNav } from "../components";
import { useAppLanguage } from "../i18n";
import { COLORS, TITLE_FONT, type Gender } from "../theme";

const DEFAULT_BIRTH_DATE = new Date(2000, 0, 1);

const LOCALIZED_EDUCATION_OPTIONS = [
  "Trung học",
  "Cao đẳng",
  "Cử nhân",
  "Thạc sĩ",
  "Tiến sĩ",
] as const;

const GENDER_OPTIONS: readonly Gender[] = ["Nam", "Nữ", "Khác"];

const EDUCATION_LABEL_BY_VALUE: Record<string, string> = {
  high_school: "Trung học",
  "Trung học": "Trung học",
  college: "Cao đẳng",
  "Cao đẳng": "Cao đẳng",
  bachelor: "Cử nhân",
  "Cử nhân": "Cử nhân",
  master: "Thạc sĩ",
  "Thạc sĩ": "Thạc sĩ",
  doctorate: "Tiến sĩ",
  "Tiến sĩ": "Tiến sĩ",
};

type ImageTarget = "avatar" | "background";

type PickedImageFile = {
  assetUri: string;
  fileSize: number;
  mimeType?: string | null;
};

type EditProfileDraft = {
  avatarUrl?: string;
  avatarUploadFile?: PickedImageFile | null;
  backgroundImageUrl?: string;
  backgroundUploadFile?: PickedImageFile | null;
  birthDate: string;
  displayName: string;
  education: string;
  selectedGender: Gender;
};

type EditProfileScreenProps = EditProfileDraft & {
  isSaving?: boolean;
  onBack: () => void;
  onCreatePress: () => void;
  onHomePress: () => void;
  onNotificationPress?: () => void;
  onProfilePress: () => void;
  onReelPress: () => void;
  onSave: (draft: EditProfileDraft) => void;
  unreadNotificationCount?: number;
};

function formatDate(date: Date) {
  const day = `${date.getDate()}`.padStart(2, "0");
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const year = `${date.getFullYear()}`;
  return `${day}/${month}/${year}`;
}

function parseDateString(value: string) {
  const trimmedValue = value.trim();

  if (!trimmedValue) {
    return null;
  }

  const parts = trimmedValue.split("/");

  if (parts.length !== 3) {
    return null;
  }

  const [dayValue, monthValue, yearValue] = parts;
  const day = Number(dayValue);
  const month = Number(monthValue);
  const year = Number(yearValue);

  if (
    !Number.isInteger(day) ||
    !Number.isInteger(month) ||
    !Number.isInteger(year) ||
    day < 1 ||
    month < 1 ||
    month > 12 ||
    year < 1900
  ) {
    return null;
  }

  const parsedDate = new Date(year, month - 1, day);

  if (
    parsedDate.getFullYear() !== year ||
    parsedDate.getMonth() !== month - 1 ||
    parsedDate.getDate() !== day
  ) {
    return null;
  }

  return parsedDate;
}

function getInitials(value: string) {
  return value
    .trim()
    .split(/[\s_-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((item) => item[0]?.toUpperCase() ?? "")
    .join("");
}

function mapEducationalLevelLabel(value: string | null | undefined) {
  if (!value) {
    return "";
  }

  return EDUCATION_LABEL_BY_VALUE[value] ?? value;
}

export function EditProfileScreen({
  avatarUrl = "",
  backgroundImageUrl = "",
  birthDate,
  displayName,
  education,
  isSaving = false,
  onBack,
  onCreatePress,
  onHomePress,
  onNotificationPress,
  onProfilePress,
  onReelPress,
  onSave,
  unreadNotificationCount = 0,
  selectedGender,
}: EditProfileScreenProps) {
  const { t } = useAppLanguage();
  const [displayNameDraft, setDisplayNameDraft] = useState(displayName);
  const [genderDraft, setGenderDraft] = useState<Gender>(selectedGender);
  const [birthDateDraft, setBirthDateDraft] = useState(birthDate);
  const [educationDraft, setEducationDraft] = useState(() =>
    mapEducationalLevelLabel(education),
  );
  const [avatarUploadFile, setAvatarUploadFile] =
    useState<PickedImageFile | null>(null);
  const [backgroundUploadFile, setBackgroundUploadFile] =
    useState<PickedImageFile | null>(null);
  const [isEducationVisible, setIsEducationVisible] = useState(false);
  const [isBirthDatePickerVisible, setIsBirthDatePickerVisible] =
    useState(false);
  const [iosBirthDateDraft, setIosBirthDateDraft] = useState<Date>(
    () => parseDateString(birthDate) ?? DEFAULT_BIRTH_DATE,
  );

  const initials = getInitials(displayNameDraft) || "ME";
  const avatarPreviewUrl = avatarUploadFile?.assetUri ?? avatarUrl;
  const backgroundPreviewUrl =
    backgroundUploadFile?.assetUri ?? backgroundImageUrl;
  const trimmedBirthDate = birthDateDraft.trim();
  const trimmedEducation = educationDraft.trim();
  const getGenderLabel = (value: Gender) => {
    switch (value) {
      case "Nam":
        return t("gender_male");
      case "Nữ":
        return t("gender_female");
      case "Khác":
        return t("gender_other");
      default:
        return value;
    }
  };
  const getEducationLabel = (value: string) => {
    switch (value.trim()) {
      case "Trung học":
        return t("education_high_school");
      case "Cao đẳng":
        return t("education_college");
      case "Cử nhân":
        return t("education_bachelor");
      case "Thạc sĩ":
        return t("education_master");
      case "Tiến sĩ":
        return t("education_doctorate");
      default:
        return value;
    }
  };

  const closeEducationPicker = () => setIsEducationVisible(false);
  const closeBirthDatePicker = () => setIsBirthDatePickerVisible(false);
  const applyBirthDate = (date: Date) => setBirthDateDraft(formatDate(date));

  const openBirthDatePicker = () => {
    const nextDate = parseDateString(birthDateDraft) ?? DEFAULT_BIRTH_DATE;

    if (Platform.OS === "android") {
      DateTimePickerAndroid.open({
        value: nextDate,
        mode: "date",
        display: "calendar",
        maximumDate: new Date(),
        onChange: (event: DateTimePickerEvent, selectedDate?: Date) => {
          if (event.type === "set" && selectedDate) {
            applyBirthDate(selectedDate);
          }
        },
      });
      return;
    }

    setIosBirthDateDraft(nextDate);
    setIsBirthDatePickerVisible(true);
  };

  const resolvePickedFileSize = async (asset: ImagePicker.ImagePickerAsset) => {
    if (typeof asset.fileSize === "number" && asset.fileSize > 0) {
      return asset.fileSize;
    }

    try {
      const fileResponse = await fetch(asset.uri);
      const fileBlob = await fileResponse.blob();
      return Math.max(fileBlob.size, 1);
    } catch {
      return 1;
    }
  };

  const pickProfileImage = async (target: ImageTarget) => {
    if (isSaving) {
      return;
    }

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      Alert.alert(
        t("common_open_library_failed"),
        t("common_open_library_permission_body"),
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      allowsEditing: true,
      aspect: target === "avatar" ? [1, 1] : [16, 9],
      mediaTypes: ["images"],
      quality: 1,
    });

    if (result.canceled || result.assets.length === 0) {
      return;
    }

    const asset = result.assets[0];
    const fileSize = await resolvePickedFileSize(asset);
    const nextUploadFile = {
      assetUri: asset.uri,
      fileSize,
      mimeType: asset.mimeType?.trim() || "image/jpeg",
    };
    const setUploadFile =
      target === "avatar" ? setAvatarUploadFile : setBackgroundUploadFile;
    setUploadFile(nextUploadFile);
  };

  const handleSave = () => {
    if (isSaving) {
      return;
    }

    const trimmedDisplayName = displayNameDraft.trim();

    if (!trimmedDisplayName) {
      Alert.alert(
        t("edit_profile_missing_display_name_title"),
        t("edit_profile_missing_display_name_body"),
      );
      return;
    }

    onSave({
      avatarUploadFile,
      avatarUrl: avatarPreviewUrl,
      backgroundImageUrl: backgroundPreviewUrl,
      backgroundUploadFile,
      birthDate: trimmedBirthDate,
      displayName: trimmedDisplayName,
      education: trimmedEducation,
      selectedGender: genderDraft,
    });
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <BackButton onPress={onBack} />
        <Text numberOfLines={1} style={styles.headerTitle}>
          {t("edit_profile_title")}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.flexFill}
      >
        <ScrollView
          bounces={false}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.coverSection}>
            <Pressable
              disabled={isSaving}
              onPress={() => {
                void pickProfileImage("background");
              }}
              style={({ pressed }) => [
                styles.coverArt,
                pressed && styles.imagePickerPressed,
              ]}
            >
              {backgroundPreviewUrl ? (
                <Image
                  source={{ uri: backgroundPreviewUrl }}
                  style={styles.coverImage}
                />
              ) : null}
              <View style={styles.coverBadge}>
                <Ionicons
                  color={COLORS.white}
                  name="camera-outline"
                  size={16}
                />
              </View>
              <Text style={styles.coverLabel}>{t("edit_profile_cover_update")}</Text>
            </Pressable>

            <Pressable
              disabled={isSaving}
              onPress={() => {
                void pickProfileImage("avatar");
              }}
              style={({ pressed }) => [
                styles.avatarWrap,
                pressed && styles.imagePickerPressed,
              ]}
            >
              <View style={styles.avatarOuter}>
                <View style={styles.avatarInner}>
                  {avatarPreviewUrl ? (
                    <Image
                      source={{ uri: avatarPreviewUrl }}
                      style={styles.avatarImage}
                    />
                  ) : (
                    <Text style={styles.avatarInitials}>{initials}</Text>
                  )}
                </View>
              </View>
              <View style={styles.avatarBadge}>
                <Ionicons
                  color={COLORS.white}
                  name="camera-outline"
                  size={16}
                />
              </View>
            </Pressable>
          </View>

          <View style={styles.formSection}>
            <View style={styles.fieldBlock}>
              <Text style={styles.fieldLabel}>{t("auth_display_name")}</Text>
              <TextInput
                placeholder={t("auth_display_name")}
                placeholderTextColor={COLORS.faint}
                selectionColor={COLORS.primary}
                style={styles.textInput}
                value={displayNameDraft}
                onChangeText={setDisplayNameDraft}
              />
            </View>

            <View style={styles.fieldBlock}>
              <Text style={styles.fieldLabel}>{t("profile_info_gender")}</Text>
              <View style={styles.genderRow}>
                {GENDER_OPTIONS.map((option) => {
                  const isActive = genderDraft === option;

                  return (
                    <Pressable
                      key={option}
                      onPress={() => setGenderDraft(option)}
                      style={({ pressed }) => [
                        styles.genderChip,
                        isActive && styles.genderChipActive,
                        pressed && styles.genderChipPressed,
                      ]}
                    >
                      <Text
                        style={[
                          styles.genderChipText,
                          isActive && styles.genderChipTextActive,
                        ]}
                      >
                        {getGenderLabel(option)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.fieldBlock}>
              <Text style={styles.fieldLabel}>{t("profile_info_birth_date")}</Text>
              <Pressable
                onPress={openBirthDatePicker}
                style={({ pressed }) => [
                  styles.selectorInput,
                  pressed && styles.selectorInputPressed,
                ]}
              >
                <Text
                  style={[
                    styles.selectorText,
                    !trimmedBirthDate && styles.selectorPlaceholder,
                  ]}
                >
                  {trimmedBirthDate || t("auth_choose_birth_date")}
                </Text>
                <Ionicons
                  color={COLORS.subtle}
                  name="calendar-outline"
                  size={22}
                />
              </Pressable>
            </View>

            <View style={styles.fieldBlock}>
              <Text style={styles.fieldLabel}>{t("profile_info_education")}</Text>
              <Pressable
                onPress={() => setIsEducationVisible(true)}
                style={({ pressed }) => [
                  styles.selectorInput,
                  pressed && styles.selectorInputPressed,
                ]}
              >
                <Text
                  style={[
                    styles.selectorText,
                    !trimmedEducation && styles.selectorPlaceholder,
                  ]}
                >
                  {trimmedEducation ? getEducationLabel(trimmedEducation) : t("edit_profile_choose_education_title")}
                </Text>
                <Ionicons color={COLORS.subtle} name="chevron-down" size={22} />
              </Pressable>
            </View>

            <Pressable
              disabled={isSaving}
              onPress={handleSave}
              style={({ pressed }) => [
                styles.submitButton,
                isSaving && styles.submitButtonDisabled,
                pressed && styles.submitButtonPressed,
              ]}
            >
              {isSaving ? (
                <ActivityIndicator color={COLORS.white} size="small" />
              ) : (
                <Text style={styles.submitButtonText}>{t("common_save")}</Text>
              )}
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <BottomNav
        active="profile"
        onCreatePress={onCreatePress}
        onHomePress={onHomePress}
        onNotificationPress={onNotificationPress}
        onProfilePress={onProfilePress}
        onReelPress={onReelPress}
        unreadNotificationCount={unreadNotificationCount}
      />

      <Modal
        animationType="slide"
        onRequestClose={closeEducationPicker}
        transparent
        visible={isEducationVisible}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            onPress={closeEducationPicker}
            style={styles.modalBackdrop}
          />
          <View style={styles.bottomSheet}>
            <Text style={styles.bottomSheetTitle}>{t("edit_profile_choose_education_title")}</Text>
            {LOCALIZED_EDUCATION_OPTIONS.map((option) => {
              const isActive = educationDraft === option;

              return (
                <Pressable
                  key={option}
                  onPress={() => {
                    setEducationDraft(option);
                    closeEducationPicker();
                  }}
                  style={({ pressed }) => [
                    styles.bottomSheetItem,
                    isActive && styles.bottomSheetItemActive,
                    pressed && styles.bottomSheetItemPressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.bottomSheetItemText,
                      isActive && styles.bottomSheetItemTextActive,
                    ]}
                  >
                    {getEducationLabel(option)}
                  </Text>
                  {isActive ? (
                    <Ionicons
                      color={COLORS.primary}
                      name="checkmark"
                      size={18}
                    />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      </Modal>

      {Platform.OS === "ios" ? (
        <Modal
          animationType="slide"
          onRequestClose={closeBirthDatePicker}
          transparent
          visible={isBirthDatePickerVisible}
        >
          <View style={styles.modalOverlay}>
            <Pressable
              onPress={closeBirthDatePicker}
              style={styles.modalBackdrop}
            />
            <View style={styles.bottomSheet}>
              <View style={styles.pickerHeader}>
                <Pressable
                  onPress={closeBirthDatePicker}
                  style={styles.pickerHeaderButton}
                >
                  <Text style={styles.pickerHeaderButtonText}>{t("common_cancel")}</Text>
                </Pressable>
                <Text style={styles.bottomSheetTitle}>{t("auth_choose_birth_date")}</Text>
                <Pressable
                  onPress={() => {
                    applyBirthDate(iosBirthDateDraft);
                    closeBirthDatePicker();
                  }}
                  style={styles.pickerHeaderButton}
                >
                  <Text style={styles.pickerHeaderButtonText}>{t("common_done")}</Text>
                </Pressable>
              </View>
              <DateTimePicker
                display="spinner"
                maximumDate={new Date()}
                mode="date"
                style={styles.iosDatePicker}
                value={iosBirthDateDraft}
                onChange={(_event, selectedDate) => {
                  if (selectedDate) {
                    setIosBirthDateDraft(selectedDate);
                  }
                }}
              />
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.screenAlt,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: COLORS.border,
  },
  flexFill: {
    flex: 1,
  },
  header: {
    minHeight: 73,
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 16,
    paddingRight: 16,
    paddingBottom: 17,
    paddingLeft: 16,
    backgroundColor: "#0B1321",
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    color: COLORS.white,
    fontSize: 24,
    lineHeight: 32,
    fontFamily: TITLE_FONT,
  },
  headerSpacer: {
    width: 40,
    height: 40,
  },
  content: {
    paddingBottom: 132,
  },
  coverSection: {
    marginBottom: 24,
  },
  imagePickerPressed: {
    opacity: 0.9,
  },
  coverArt: {
    height: 170,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#081723",
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  coverImage: {
    ...StyleSheet.absoluteFillObject,
  },
  coverBadge: {
    position: "absolute",
    top: 56,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.45)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  coverLabel: {
    marginTop: 48,
    color: COLORS.subtle,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  avatarWrap: {
    marginTop: -40,
    alignSelf: "center",
    width: 96,
    height: 104,
    alignItems: "center",
  },
  avatarOuter: {
    width: 96,
    height: 96,
    borderRadius: 48,
    padding: 4,
    backgroundColor: "#CBD5E1",
    borderWidth: 4,
    borderColor: "#0D1117",
    shadowColor: COLORS.black,
    shadowOpacity: 0.2,
    shadowRadius: 18,
    elevation: 10,
  },
  avatarInner: {
    flex: 1,
    borderRadius: 999,
    backgroundColor: "#3E96B6",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarImage: {
    width: "100%",
    height: "100%",
  },
  avatarInitials: {
    color: COLORS.page,
    fontSize: 28,
    fontWeight: "800",
  },
  avatarBadge: {
    position: "absolute",
    bottom: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.45)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  formSection: {
    paddingHorizontal: 32,
    gap: 24,
  },
  fieldBlock: {
    gap: 10,
  },
  fieldLabel: {
    marginLeft: 4,
    color: COLORS.subtle,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "700",
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
  textInput: {
    height: 56,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(51,65,85,0.5)",
    backgroundColor: "rgba(15,23,35,0.5)",
    paddingHorizontal: 18,
    color: COLORS.white,
    fontSize: 16,
  },
  genderRow: {
    flexDirection: "row",
    gap: 12,
  },
  genderChip: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(51,65,85,0.5)",
    backgroundColor: "rgba(15,23,35,0.5)",
    alignItems: "center",
    justifyContent: "center",
  },
  genderChipActive: {
    borderColor: COLORS.primary,
  },
  genderChipPressed: {
    opacity: 0.84,
  },
  genderChipText: {
    color: COLORS.muted,
    fontSize: 14,
    fontWeight: "500",
  },
  genderChipTextActive: {
    color: COLORS.primary,
  },
  selectorInput: {
    height: 56,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(51,65,85,0.5)",
    backgroundColor: "rgba(15,23,35,0.5)",
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  selectorInputPressed: {
    opacity: 0.84,
  },
  selectorText: {
    flex: 1,
    color: COLORS.white,
    fontSize: 16,
  },
  selectorPlaceholder: {
    color: COLORS.faint,
  },
  submitButton: {
    marginTop: 8,
    height: 56,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: COLORS.primary,
    shadowOpacity: 0.45,
    shadowRadius: 20,
    elevation: 10,
  },
  submitButtonPressed: {
    opacity: 0.88,
  },
  submitButtonDisabled: {
    opacity: 0.72,
  },
  submitButtonText: {
    color: COLORS.white,
    fontSize: 18,
    lineHeight: 28,
    fontWeight: "700",
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.32)",
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  bottomSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 16,
    paddingHorizontal: 20,
    paddingBottom: 28,
    backgroundColor: COLORS.panel,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  bottomSheetTitle: {
    color: COLORS.white,
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 16,
  },
  bottomSheetItem: {
    minHeight: 48,
    borderRadius: 16,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  bottomSheetItemActive: {
    backgroundColor: COLORS.primarySoft,
  },
  bottomSheetItemPressed: {
    opacity: 0.85,
  },
  bottomSheetItemText: {
    color: COLORS.white,
    fontSize: 15,
    lineHeight: 22,
  },
  bottomSheetItemTextActive: {
    color: COLORS.primary,
    fontWeight: "700",
  },
  pickerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  pickerHeaderButton: {
    minWidth: 44,
    minHeight: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  pickerHeaderButtonText: {
    color: COLORS.primary,
    fontSize: 15,
    fontWeight: "600",
  },
  iosDatePicker: {
    alignSelf: "center",
  },
});
