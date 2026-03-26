import { useState } from 'react';
import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  AppLogo,
  DividerLabel,
  GlowBackdrop,
  GoogleButton,
  InputField,
  PrimaryButton,
} from '../components';
import { useAppLanguage } from '../i18n';
import { COLORS, type AuthEntry, type Gender } from '../theme';

const DEFAULT_BIRTH_DATE = new Date(2000, 0, 1);
const GENDER_OPTIONS: Gender[] = ['Nam', 'Nữ', 'Khác'];

function getGenderOptionLabel(
  option: Gender,
  t: ReturnType<typeof useAppLanguage>['t'],
) {
  switch (option) {
    case 'Nam':
      return t('gender_male');
    case 'Nữ':
      return t('gender_female');
    case 'Khác':
      return t('gender_other');
    default:
      return option;
  }
}

type AuthScreenProps = {
  mode: AuthEntry;
  onSubmit: () => void;
  onAlternate: () => void;
  onForgotPassword: () => void;
  loginEmail: string;
  setLoginEmail: (value: string) => void;
  loginPassword: string;
  setLoginPassword: (value: string) => void;
  signUpBirthDate: string;
  setSignUpBirthDate: (value: string) => void;
  signUpDisplayName: string;
  setSignUpDisplayName: (value: string) => void;
  signUpEmail: string;
  setSignUpEmail: (value: string) => void;
  signUpGender: Gender;
  setSignUpGender: (value: Gender) => void;
  signUpUsername: string;
  setSignUpUsername: (value: string) => void;
  signUpPassword: string;
  setSignUpPassword: (value: string) => void;
  signUpConfirmPassword: string;
  setSignUpConfirmPassword: (value: string) => void;
  isLoginSubmitting?: boolean;
  isSignUpSubmitting?: boolean;
};

export function AuthScreen({
  mode,
  onSubmit,
  onAlternate,
  onForgotPassword,
  loginEmail,
  setLoginEmail,
  loginPassword,
  setLoginPassword,
  signUpBirthDate,
  setSignUpBirthDate,
  signUpDisplayName,
  setSignUpDisplayName,
  signUpEmail,
  setSignUpEmail,
  signUpGender,
  setSignUpGender,
  signUpUsername,
  setSignUpUsername,
  signUpPassword,
  setSignUpPassword,
  signUpConfirmPassword,
  setSignUpConfirmPassword,
  isLoginSubmitting = false,
  isSignUpSubmitting = false,
}: AuthScreenProps) {
  const { t } = useAppLanguage();
  const isLogin = mode === 'login';
  const isSubmitting = isLogin ? isLoginSubmitting : isSignUpSubmitting;
  const { height } = useWindowDimensions();
  const isCompactLayout = height < 780;
  const isShortLayout = height < 700;
  const [isBirthDatePickerOpen, setIsBirthDatePickerOpen] = useState(false);
  const [draftBirthDate, setDraftBirthDate] = useState<Date>(
    () => parseDateString(signUpBirthDate) ?? DEFAULT_BIRTH_DATE,
  );

  const isSubmitDisabled = isLogin
    ? !loginEmail.trim() || !loginPassword || isSubmitting
    : !signUpEmail.trim() ||
      !signUpUsername.trim() ||
      !signUpDisplayName.trim() ||
      !signUpPassword ||
      !signUpConfirmPassword ||
      isSubmitting;

  const openBirthDatePicker = () => {
    const nextDate = parseDateString(signUpBirthDate) ?? DEFAULT_BIRTH_DATE;

    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: nextDate,
        mode: 'date',
        display: 'calendar',
        maximumDate: new Date(),
        onChange: handleAndroidBirthDateChange,
      });
      return;
    }

    setDraftBirthDate(nextDate);
    setIsBirthDatePickerOpen(true);
  };

  const handleAndroidBirthDateChange = (
    event: DateTimePickerEvent,
    selectedDate?: Date,
  ) => {
    if (event.type === 'set' && selectedDate) {
      setSignUpBirthDate(formatDate(selectedDate));
    }
  };

  const handleIosBirthDateChange = (
    _event: DateTimePickerEvent,
    selectedDate?: Date,
  ) => {
    if (selectedDate) {
      setDraftBirthDate(selectedDate);
    }
  };

  return (
    <View style={styles.authScreen}>
      <GlowBackdrop />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flexFill}
      >
        <ScrollView
          bounces={false}
          contentContainerStyle={[
            styles.authContent,
            isCompactLayout && styles.authContentCompact,
            isShortLayout && styles.authContentShort,
            isLogin ? styles.authContentLogin : styles.authContentSignup,
            isLogin && isCompactLayout && styles.authContentLoginCompact,
            !isLogin && isCompactLayout && styles.authContentSignupCompact,
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View
            style={[
              styles.logoWrap,
              isLogin ? styles.logoWrapLogin : styles.logoWrapSignup,
              isLogin && isCompactLayout && styles.logoWrapLoginCompact,
              !isLogin && isCompactLayout && styles.logoWrapSignupCompact,
            ]}
          >
            <AppLogo style={[styles.logo, isCompactLayout && styles.logoCompact]} />
          </View>

          <View style={[styles.authForm, isCompactLayout && styles.authFormCompact]}>
            {isLogin ? (
              <>
                <InputField
                  label={t('auth_email')}
                  placeholder={t('auth_email')}
                  value={loginEmail}
                  onChangeText={setLoginEmail}
                />
                <InputField
                  label={t('auth_password')}
                  placeholder={t('auth_password')}
                  value={loginPassword}
                  onChangeText={setLoginPassword}
                  secureTextEntry
                  icon="eye-outline"
                />
                <PrimaryButton
                  disabled={isSubmitDisabled}
                  label={isSubmitting ? t('auth_logging_in') : t('auth_log_in')}
                  onPress={onSubmit}
                />
                <DividerLabel />
                <GoogleButton label={t('auth_continue_with_google')} />
              </>
            ) : (
              <>
                <InputField
                  label={t('auth_email')}
                  placeholder={t('auth_email')}
                  value={signUpEmail}
                  onChangeText={setSignUpEmail}
                />
                <InputField
                  label={t('auth_username')}
                  placeholder={t('auth_username_placeholder')}
                  value={signUpUsername}
                  onChangeText={setSignUpUsername}
                />
                <InputField
                  label={t('auth_display_name')}
                  placeholder={t('auth_display_name_placeholder')}
                  value={signUpDisplayName}
                  onChangeText={setSignUpDisplayName}
                />

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>{t('auth_gender')}</Text>
                  <View style={styles.genderRow}>
                    {GENDER_OPTIONS.map((option) => {
                      const isActive = signUpGender === option;

                      return (
                        <Pressable
                          key={option}
                          onPress={() => setSignUpGender(option)}
                          style={[
                            styles.genderPill,
                            isActive && styles.genderPillActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.genderText,
                              isActive && styles.genderTextActive,
                            ]}
                          >
                            {getGenderOptionLabel(option, t)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>{t('auth_birth_date')}</Text>
                  <Pressable
                    onPress={openBirthDatePicker}
                    style={({ pressed }) => [
                      styles.dateFieldShell,
                      pressed && styles.dateFieldPressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dateFieldText,
                        !signUpBirthDate && styles.dateFieldPlaceholder,
                      ]}
                    >
                      {signUpBirthDate || 'DD/MM/YYYY'}
                    </Text>
                    <Ionicons
                      color={COLORS.subtle}
                      name="calendar-outline"
                      size={20}
                      style={styles.dateFieldIcon}
                    />
                  </Pressable>
                </View>

                <InputField
                  label={t('auth_password')}
                  placeholder={t('auth_password_signup_placeholder')}
                  value={signUpPassword}
                  onChangeText={setSignUpPassword}
                  secureTextEntry
                  icon="eye-outline"
                />
                <InputField
                  label={t('auth_confirm_password')}
                  placeholder={t('auth_confirm_password_placeholder')}
                  value={signUpConfirmPassword}
                  onChangeText={setSignUpConfirmPassword}
                  secureTextEntry
                  icon="eye-outline"
                />
                <PrimaryButton
                  disabled={isSubmitDisabled}
                  label={isSubmitting ? t('auth_creating_account') : t('auth_continue')}
                  onPress={onSubmit}
                />
                <DividerLabel />
                <GoogleButton label={t('auth_continue_with_google')} />
              </>
            )}
          </View>

          <View
            style={[
              styles.authFooter,
              isLogin ? styles.loginFooter : styles.signupFooter,
              isLogin && isCompactLayout && styles.loginFooterCompact,
              !isLogin && isCompactLayout && styles.signupFooterCompact,
            ]}
          >
            {isLogin ? (
              <>
                <Pressable
                  disabled={isSubmitting}
                  onPress={onForgotPassword}
                  style={styles.centeredLink}
                >
                  <Text style={[styles.linkText, isSubmitting && styles.linkTextDisabled]}>
                    {t('auth_forgot_password')}
                  </Text>
                </Pressable>
                <View style={styles.inlineLinks}>
                  <Text style={styles.footerText}>{t('auth_no_account')}</Text>
                  <Pressable disabled={isSubmitting} onPress={onAlternate}>
                    <Text style={[styles.linkText, isSubmitting && styles.linkTextDisabled]}>
                      {t('auth_sign_up')}
                    </Text>
                  </Pressable>
                </View>
              </>
            ) : (
              <View style={styles.inlineLinks}>
                <Text style={styles.footerText}>{t('auth_have_account')}</Text>
                <Pressable disabled={isSubmitting} onPress={onAlternate}>
                  <Text style={[styles.linkText, isSubmitting && styles.linkTextDisabled]}>
                    {t('auth_log_in')}
                  </Text>
                </Pressable>
              </View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {!isLogin && Platform.OS === 'ios' ? (
        <Modal
          animationType="fade"
          onRequestClose={() => setIsBirthDatePickerOpen(false)}
          transparent
          visible={isBirthDatePickerOpen}
        >
          <View style={styles.modalOverlay}>
            <Pressable
              onPress={() => setIsBirthDatePickerOpen(false)}
              style={styles.modalBackdrop}
            />
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>{t('auth_choose_birth_date')}</Text>
              <DateTimePicker
                display="spinner"
                maximumDate={new Date()}
                mode="date"
                value={draftBirthDate}
                onChange={handleIosBirthDateChange}
              />
              <View style={styles.modalActions}>
                <Pressable
                  onPress={() => setIsBirthDatePickerOpen(false)}
                  style={({ pressed }) => [
                    styles.modalButton,
                    pressed && styles.modalButtonPressed,
                  ]}
                >
                  <Text style={styles.modalButtonTextMuted}>{t('common_cancel')}</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setSignUpBirthDate(formatDate(draftBirthDate));
                    setIsBirthDatePickerOpen(false);
                  }}
                  style={({ pressed }) => [
                    styles.modalButton,
                    styles.modalButtonPrimary,
                    pressed && styles.modalButtonPressed,
                  ]}
                >
                  <Text style={styles.modalButtonTextPrimary}>{t('common_confirm')}</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}

function parseDateString(value: string) {
  const parts = value.split('/');

  if (parts.length !== 3) {
    return null;
  }

  const [dayText, monthText, yearText] = parts;
  const day = Number(dayText);
  const month = Number(monthText);
  const year = Number(yearText);

  if (!day || !month || !year) {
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

function formatDate(date: Date) {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = String(date.getFullYear());

  return `${day}/${month}/${year}`;
}

const styles = StyleSheet.create({
  flexFill: {
    flex: 1,
  },
  authScreen: {
    flex: 1,
    backgroundColor: COLORS.screen,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  authContent: {
    flexGrow: 1,
    paddingHorizontal: 33,
    paddingBottom: 32,
    justifyContent: 'space-between',
  },
  authContentCompact: {
    paddingBottom: 24,
  },
  authContentShort: {
    paddingBottom: 20,
  },
  authContentLogin: {
    paddingTop: 48,
  },
  authContentLoginCompact: {
    paddingTop: 28,
  },
  authContentSignup: {
    paddingTop: 24,
  },
  authContentSignupCompact: {
    paddingTop: 24,
  },
  logoWrap: {
    alignItems: 'center',
  },
  logo: {},
  logoCompact: {
    fontSize: 46,
    lineHeight: 52,
  },
  logoWrapLogin: {
    paddingTop: 60,
    paddingBottom: 64,
  },
  logoWrapLoginCompact: {
    paddingTop: 40,
    paddingBottom: 36,
  },
  logoWrapSignup: {
    paddingVertical: 40,
  },
  logoWrapSignupCompact: {
    paddingVertical: 24,
  },
  authForm: {
    gap: 16,
  },
  authFormCompact: {
    gap: 12,
  },
  fieldGroup: {
    gap: 10,
  },
  fieldLabel: {
    paddingLeft: 4,
    color: COLORS.subtle,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  genderRow: {
    flexDirection: 'row',
    gap: 12,
  },
  genderPill: {
    flex: 1,
    minHeight: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
    backgroundColor: 'rgba(15, 23, 35, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  genderPillActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
  },
  genderText: {
    color: COLORS.muted,
    fontSize: 14,
    fontWeight: '500',
  },
  genderTextActive: {
    color: COLORS.white,
    fontWeight: '700',
  },
  dateFieldShell: {
    minHeight: 56,
    paddingLeft: 17,
    paddingRight: 49,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
    backgroundColor: 'rgba(15, 23, 35, 0.55)',
    justifyContent: 'center',
  },
  dateFieldPressed: {
    opacity: 0.92,
  },
  dateFieldText: {
    color: COLORS.text,
    fontSize: 16,
    paddingVertical: 16,
  },
  dateFieldPlaceholder: {
    color: COLORS.subtle,
  },
  dateFieldIcon: {
    position: 'absolute',
    right: 16,
    top: 18,
  },
  authFooter: {
    alignItems: 'center',
    gap: 16,
  },
  loginFooter: {
    paddingTop: 112,
    paddingBottom: 32,
  },
  loginFooterCompact: {
    paddingTop: 40,
    paddingBottom: 20,
  },
  signupFooter: {
    paddingTop: 36,
    paddingBottom: 32,
  },
  signupFooterCompact: {
    paddingTop: 24,
    paddingBottom: 20,
  },
  centeredLink: {
    alignItems: 'center',
  },
  inlineLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 4,
  },
  footerText: {
    color: COLORS.subtle,
    fontSize: 14,
  },
  linkText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  linkTextDisabled: {
    opacity: 0.6,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.48)',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  modalCard: {
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
    backgroundColor: COLORS.panel,
    paddingTop: 20,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  modalTitle: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
    paddingBottom: 8,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    paddingTop: 8,
  },
  modalButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(15, 23, 35, 0.55)',
  },
  modalButtonPrimary: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary,
  },
  modalButtonPressed: {
    opacity: 0.9,
  },
  modalButtonTextMuted: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '600',
  },
  modalButtonTextPrimary: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '700',
  },
});
