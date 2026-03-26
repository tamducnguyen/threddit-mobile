import { useEffect, useRef, useState } from "react";
import { Pacifico_400Regular } from "@expo-google-fonts/pacifico";
import { Satisfy_400Regular } from "@expo-google-fonts/satisfy";
import { useFonts } from "expo-font";
import { StatusBar } from "expo-status-bar";
import { Alert, Modal, SafeAreaView, StyleSheet, View } from "react-native";
import type {
  ArticleCardProps,
  ArticleMediaFile,
  ArticleUser,
  StoryRailItem,
} from "./src/components";
import {
  getErrorMessage,
  requestPasswordReset,
  resendVerify,
  signIn,
  signUp,
  verifyAccount,
  verifyResetPassword,
} from "./src/api/auth";
import {
  hydrateRecentSearches,
  setStoredRecentSearches,
} from "./src/api/recent-searches";
import {
  getUnreadNotificationCount,
  listenNotifications,
  type Notification as LiveNotificationItem,
} from "./src/api/notification";
import {
  confirmAvatarUpload,
  confirmBackgroundUpload,
  requestAvatarPresign,
  requestBackgroundPresign,
  updateProfile,
  type SearchProfile,
} from "./src/api/profile";
import { setAccessToken, setUnauthorizedHandler } from "./src/api/session";
import { uploadMediaFile } from "./src/api/storage";
import { AppLanguageProvider } from "./src/i18n";
import { AuthScreen } from "./src/screens/AuthScreen";
import { CreateContentScreen } from "./src/screens/CreateContentScreen";
import { DetailPostScreen } from "./src/screens/DetailPostScreen";
import { EditProfileScreen } from "./src/screens/EditProfileScreen";
import { EditContentScreen } from "./src/screens/EditContentScreen";
import { BlockedUsersScreen } from "./src/screens/BlockedUsersScreen";
import { FollowerListScreen } from "./src/screens/FollowerListScreen";
import { FollowingListScreen } from "./src/screens/FollowingListScreen";
import { FriendListScreen } from "./src/screens/FriendListScreen";
import { FriendRequestsScreen } from "./src/screens/FriendRequestsScreen";
import { HomeScreen } from "./src/screens/HomeScreen";
import { MediaViewerScreen } from "./src/screens/MediaViewerScreen";
import { NotificationScreen } from "./src/screens/NotificationScreen";
import { ProfileScreen } from "./src/screens/ProfileScreen";
import { ReelScreen } from "./src/screens/ReelScreen";
import { RequestResetPasswordScreen } from "./src/screens/RequestResetPasswordScreen";
import { ResetPasswordScreen } from "./src/screens/ResetPasswordScreen";
import { SearchScreen } from "./src/screens/SearchScreen";
import { SplashScreen } from "./src/screens/SplashScreen";
import { StoryViewerScreen } from "./src/screens/StoryViewerScreen";
import { VerifyEmailScreen } from "./src/screens/VerifyEmailScreen";
import {
  ANDROID_TOP_INSET,
  COLORS,
  type AuthEntry,
  type Gender,
  type Screen,
} from "./src/theme";

type AuthRequestKey =
  | "login"
  | "signup"
  | "verify-account"
  | "resend-verify"
  | "request-reset"
  | "verify-reset"
  | "resend-reset"
  | "update-profile";

type MediaViewerPayload = {
  author: ArticleUser;
  createdAt: string;
  initialIndex: number;
  mediaFiles: ArticleMediaFile[];
  updatedAt: string;
};

const INITIAL_RECENT_SEARCHES = [
  "cách dùng Tailwind 4.0",
  "Next.js 15 các tính năng",
  "Llama 3 setup",
];

function isValidEmail(value: string) {
  return /\S+@\S+\.\S+/.test(value.trim());
}

function getPasswordValidationMessage(password: string) {
  if (password.length < 8) {
    return "Mật khẩu phải có ít nhất 8 ký tự.";
  }

  if (!/[A-Z]/.test(password)) {
    return "Mật khẩu phải có ít nhất 1 chữ in hoa.";
  }

  if (!/[a-z]/.test(password)) {
    return "Mật khẩu phải có ít nhất 1 chữ thường.";
  }

  if (!/[0-9]/.test(password)) {
    return "Mật khẩu phải có ít nhất 1 chữ số.";
  }

  if (!/[^A-Za-z0-9]/.test(password)) {
    return "Mật khẩu phải có ít nhất 1 ký tự đặc biệt.";
  }

  return null;
}

function formatBirthDateForApi(value: string) {
  const parts = value.split("/");

  if (parts.length !== 3) {
    return undefined;
  }

  const [day, month, year] = parts;

  if (!day || !month || !year) {
    return undefined;
  }

  return `${year}-${month}-${day}`;
}

function mapGenderToApi(value: Gender) {
  switch (value) {
    case "Nam":
      return "male";
    case "Nữ":
      return "female";
    case "Khác":
      return "other";
    default:
      return undefined;
  }
}

function mapProfileEducationToApi(value: string) {
  switch (value.trim()) {
    case "Trung học":
      return "high_school" as const;
    case "Cao đẳng":
      return "college" as const;
    case "Cử nhân":
      return "bachelor" as const;
    case "Thạc sĩ":
      return "master" as const;
    case "Tiến sĩ":
      return "doctorate" as const;
    default:
      return undefined;
  }
}

function mapProfileGenderToApi(value: string) {
  switch (value) {
    case "Nam":
      return "male";
    case "Nữ":
      return "female";
    case "Khác":
      return "other";
    default:
      return undefined;
  }
}

function mapGenderToApiSafe(value: Gender) {
  switch (value) {
    case "Nam":
      return "male";
    case "Nữ":
      return "female";
    case "Khác":
      return "other";
    default:
      return mapGenderToApi(value);
  }
}

function mapProfileEducationToApiSafe(value: string) {
  switch (value.trim()) {
    case "Trung học":
      return "high_school" as const;
    case "Cao đẳng":
      return "college" as const;
    case "Cử nhân":
      return "bachelor" as const;
    case "Thạc sĩ":
      return "master" as const;
    case "Tiến sĩ":
      return "doctorate" as const;
    default:
      return mapProfileEducationToApi(value);
  }
}

function mapProfileGenderToApiSafe(value: string) {
  switch (value) {
    case "Nam":
      return "male";
    case "Nữ":
      return "female";
    case "Khác":
      return "other";
    default:
      return mapProfileGenderToApi(value);
  }
}

export default function App() {
  const [fontsLoaded] = useFonts({
    Pacifico_400Regular,
    Satisfy_400Regular,
  });
  const [screen, setScreen] = useState<Screen>("splash");
  const [lastAuthScreen, setLastAuthScreen] = useState<AuthEntry>("login");
  const [activeRequest, setActiveRequest] = useState<AuthRequestKey | null>(
    null,
  );

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [signUpEmail, setSignUpEmail] = useState("");
  const [signUpUsername, setSignUpUsername] = useState("");
  const [signUpPassword, setSignUpPassword] = useState("");
  const [signUpConfirmPassword, setSignUpConfirmPassword] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [resetEmail, setResetEmail] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [recentSearches, setRecentSearches] = useState(INITIAL_RECENT_SEARCHES);
  const [hasHydratedRecentSearches, setHasHydratedRecentSearches] =
    useState(false);
  const [createContentType, setCreateContentType] = useState<"post" | "story">(
    "post",
  );
  const [editorReturnScreen, setEditorReturnScreen] = useState<Screen>("home");
  const [detailPostArticle, setDetailPostArticle] = useState<Omit<
    ArticleCardProps,
    "style"
  > | null>(null);
  const [detailPostInitialCommentId, setDetailPostInitialCommentId] = useState<
    number | null
  >(null);
  const [detailPostReturnScreen, setDetailPostReturnScreen] =
    useState<Screen>("home");
  const [activeStoryViewer, setActiveStoryViewer] = useState<{
    initialUserIndex: number;
    stories: StoryRailItem[];
  } | null>(null);
  const [activeMediaViewer, setActiveMediaViewer] =
    useState<MediaViewerPayload | null>(null);
  const [storyViewerReturnScreen, setStoryViewerReturnScreen] =
    useState<Screen>("home");
  const [notificationReturnScreen, setNotificationReturnScreen] =
    useState<Screen>("home");
  const [reelReturnScreen, setReelReturnScreen] = useState<Screen>("home");
  const [editingContentDraft, setEditingContentDraft] = useState<{
    article: Omit<ArticleCardProps, "style">;
    contentId: number;
    initialText?: string | null;
  } | null>(null);
  const [editingProfileDraft, setEditingProfileDraft] = useState<{
    avatarUrl?: string;
    backgroundImageUrl?: string;
    birthDate: string;
    displayName: string;
    education: string;
    selectedGender: Gender;
  } | null>(null);
  const [profileOverride, setProfileOverride] = useState<{
    avatarUrl?: string;
    backgroundImageUrl?: string;
    birthDate?: string;
    displayName?: string;
    education?: string;
    selectedGender?: Gender;
  } | null>(null);
  const [viewedProfile, setViewedProfile] = useState<SearchProfile | null>(
    null,
  );
  const [profileReturnScreen, setProfileReturnScreen] =
    useState<Screen>("home");
  const [followerListInitialCount, setFollowerListInitialCount] = useState(0);
  const [followingListInitialCount, setFollowingListInitialCount] = useState(0);
  const [friendListInitialCount, setFriendListInitialCount] = useState(0);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [liveNotification, setLiveNotification] =
    useState<LiveNotificationItem | null>(null);
  const [liveNotificationKey, setLiveNotificationKey] = useState(0);
  const seenLiveNotificationIdsRef = useRef<number[]>([]);

  const [displayName, setDisplayName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [education, setEducation] = useState("Cử nhân");
  const [selectedGender, setSelectedGender] = useState<Gender>("Nam");
  const shouldKeepHomeMounted =
    screen === "home" ||
    screen === "reel" ||
    screen === "notification" ||
    screen === "story-viewer" ||
    screen === "create-content" ||
    screen === "edit-content" ||
    screen === "detail-post" ||
    screen === "search" ||
    screen === "profile";
  const shouldKeepProfileMounted =
    screen === "profile" ||
    screen === "friend-requests" ||
    screen === "friend-list" ||
    screen === "follower-list" ||
    screen === "following-list" ||
    (screen === "notification" && notificationReturnScreen === "profile") ||
    (screen === "story-viewer" && storyViewerReturnScreen === "profile");

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setActiveRequest(null);
      setActiveMediaViewer(null);
      setActiveStoryViewer(null);
      setDetailPostArticle(null);
      setDetailPostInitialCommentId(null);
      setEditingContentDraft(null);
      setEditingProfileDraft(null);
      setProfileOverride(null);
      setViewedProfile(null);
      setLiveNotification(null);
      setLiveNotificationKey(0);
      setUnreadNotificationCount(0);
      setLoginPassword("");
      setScreen("login");
    });

    return () => {
      setUnauthorizedHandler(null);
    };
  }, []);

  useEffect(() => {
    let isCancelled = false;

    const hydrateStoredRecentSearches = async () => {
      const storedRecentSearches = await hydrateRecentSearches();

      if (isCancelled) {
        return;
      }

      if (storedRecentSearches !== null) {
        setRecentSearches(storedRecentSearches);
      }

      setHasHydratedRecentSearches(true);
    };

    void hydrateStoredRecentSearches();

    return () => {
      isCancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hasHydratedRecentSearches) {
      return;
    }

    void setStoredRecentSearches(recentSearches);
  }, [hasHydratedRecentSearches, recentSearches]);

  useEffect(() => {
    let isCancelled = false;

    const shouldLoadUnreadNotificationCount =
      screen === "home" ||
      screen === "search" ||
      screen === "profile" ||
      screen === "friend-requests" ||
      screen === "friend-list" ||
      screen === "follower-list" ||
      screen === "following-list" ||
      screen === "blocked-users" ||
      screen === "edit-profile" ||
      screen === "notification";

    if (!shouldLoadUnreadNotificationCount) {
      return;
    }

    const loadUnreadNotificationCount = async () => {
      try {
        const nextUnreadCount = await getUnreadNotificationCount();

        if (isCancelled) {
          return;
        }

        setUnreadNotificationCount(nextUnreadCount);
      } catch {
        if (isCancelled) {
          return;
        }

        setUnreadNotificationCount(0);
      }
    };

    void loadUnreadNotificationCount();

    return () => {
      isCancelled = true;
    };
  }, [screen]);

  useEffect(() => {
    const shouldListenNotifications =
      screen !== "splash" &&
      screen !== "login" &&
      screen !== "signup" &&
      screen !== "verify-email" &&
      screen !== "request-reset-password" &&
      screen !== "reset-password";

    if (!shouldListenNotifications) {
      return;
    }

    const stopListening = listenNotifications({
      onNotification: (notification) => {
        if (seenLiveNotificationIdsRef.current.includes(notification.id)) {
          return;
        }

        seenLiveNotificationIdsRef.current = [
          notification.id,
          ...seenLiveNotificationIdsRef.current,
        ].slice(0, 200);
        setLiveNotification(notification);
        setLiveNotificationKey((value) => value + 1);

        if (!notification.isRead) {
          setUnreadNotificationCount((value) => value + 1);
        }
      },
    });

    return () => {
      stopListening();
    };
  }, [screen]);

  const enterMainApp = (entry: AuthEntry) => {
    setLastAuthScreen(entry);
    setScreen("home");
  };

  const openReel = (returnScreen: Screen) => {
    setReelReturnScreen(returnScreen);
    setScreen("reel");
  };

  const openNotification = (returnScreen: Screen) => {
    setNotificationReturnScreen(returnScreen);
    setScreen("notification");
  };

  const openOwnProfile = (returnScreen?: Screen) => {
    setViewedProfile(null);

    if (returnScreen) {
      setProfileReturnScreen(returnScreen);
    }

    setScreen("profile");
  };

  const openViewedProfile = (profile: SearchProfile, returnScreen: Screen) => {
    setViewedProfile(profile);
    setProfileReturnScreen(returnScreen);
    setScreen("profile");
  };

  const openMediaViewer = ({
    author,
    createdAt,
    initialIndex,
    mediaFiles,
    updatedAt,
  }: MediaViewerPayload) => {
    if (mediaFiles.length === 0) {
      return;
    }

    setActiveMediaViewer({
      author,
      createdAt,
      initialIndex: Math.min(Math.max(initialIndex, 0), mediaFiles.length - 1),
      mediaFiles,
      updatedAt,
    });
  };

  const handleProfileBack = () => {
    if (profileReturnScreen !== "profile") {
      setViewedProfile(null);
      setScreen(profileReturnScreen);
      return;
    }

    if (viewedProfile) {
      setViewedProfile(null);
      return;
    }

    setScreen("home");
  };

  const runRequest = async <T,>(
    key: AuthRequestKey,
    errorTitle: string,
    task: () => Promise<T>,
  ) => {
    if (activeRequest) {
      return null;
    }

    setActiveRequest(key);

    try {
      return await task();
    } catch (error) {
      Alert.alert(errorTitle, getErrorMessage(error));
      return null;
    } finally {
      setActiveRequest(null);
    }
  };

  const handleLogin = async () => {
    if (!isValidEmail(loginEmail)) {
      Alert.alert("Email không hợp lệ", "Vui lòng nhập đúng địa chỉ email.");
      return;
    }

    if (!loginPassword) {
      Alert.alert("Thiếu mật khẩu", "Vui lòng nhập mật khẩu để đăng nhập.");
      return;
    }

    const result = await runRequest("login", "Đăng nhập thất bại", () =>
      signIn({
        email: loginEmail.trim(),
        password: loginPassword,
      }),
    );

    if (!result) {
      return;
    }

    const accessToken = result.data?.THREDDIT_AUTH?.trim();

    if (!accessToken) {
      Alert.alert(
        "Dang nhap that bai",
        "May chu khong tra ve access token hop le.",
      );
      return;
    }

    await setAccessToken(accessToken);
    enterMainApp("login");
  };

  const handleSignUp = async () => {
    if (!isValidEmail(signUpEmail)) {
      Alert.alert("Email không hợp lệ", "Vui lòng nhập đúng địa chỉ email.");
      return;
    }

    if (!signUpUsername.trim()) {
      Alert.alert("Thiếu tên người dùng", "Vui lòng nhập tên người dùng.");
      return;
    }

    if (!displayName.trim()) {
      Alert.alert("Thiếu tên hiển thị", "Vui lòng nhập tên hiển thị.");
      return;
    }

    if (!signUpPassword) {
      Alert.alert("Thiếu mật khẩu", "Vui lòng nhập mật khẩu.");
      return;
    }

    const signUpPasswordError = getPasswordValidationMessage(signUpPassword);

    if (signUpPasswordError) {
      Alert.alert("Mật khẩu chưa đủ mạnh", signUpPasswordError);
      return;
    }

    if (signUpPassword !== signUpConfirmPassword) {
      Alert.alert(
        "Mật khẩu không khớp",
        "Vui lòng kiểm tra lại mật khẩu xác nhận.",
      );
      return;
    }

    const result = await runRequest("signup", "Đăng ký thất bại", () =>
      signUp({
        confirmedPassword: signUpConfirmPassword,
        dateOfBirth: formatBirthDateForApi(birthDate),
        displayName: displayName.trim(),
        email: signUpEmail.trim(),
        gender: mapGenderToApiSafe(selectedGender),
        password: signUpPassword,
        username: signUpUsername.trim(),
      }),
    );

    if (!result) {
      return;
    }

    setVerificationCode("");
    Alert.alert(
      "Đăng ký thành công",
      "Mã xác thực đã được gửi đến email của bạn.",
    );
    setScreen("verify-email");
  };

  const handleVerifyAccount = async () => {
    if (verificationCode.length !== 6) {
      Alert.alert("Mã xác thực chưa hợp lệ", "Vui lòng nhập đủ 6 chữ số.");
      return;
    }

    const result = await runRequest(
      "verify-account",
      "Xác thực tài khoản thất bại",
      () =>
        verifyAccount({
          email: signUpEmail.trim(),
          verificationCode,
        }),
    );

    if (!result) {
      return;
    }

    setLoginEmail(signUpEmail.trim());
    setLoginPassword("");
    Alert.alert(
      "Xac thuc thanh cong",
      "Tai khoan cua ban da duoc kich hoat. Hay dang nhap de tiep tuc.",
    );
    setScreen("login");
  };

  const handleResendVerify = async () => {
    if (!isValidEmail(signUpEmail)) {
      Alert.alert(
        "Thiếu email",
        "Không tìm thấy email để gửi lại mã xác thực.",
      );
      return false;
    }

    const result = await runRequest(
      "resend-verify",
      "Gửi lại mã thất bại",
      () =>
        resendVerify({
          email: signUpEmail.trim(),
        }),
    );

    if (!result) {
      return false;
    }

    Alert.alert("Đã gửi lại mã", "Vui lòng kiểm tra email của bạn.");
    return true;
  };

  const handleRequestResetPassword = async () => {
    if (!isValidEmail(resetEmail)) {
      Alert.alert("Email không hợp lệ", "Vui lòng nhập đúng địa chỉ email.");
      return;
    }

    const result = await runRequest(
      "request-reset",
      "Gửi mã đặt lại mật khẩu thất bại",
      () =>
        requestPasswordReset({
          email: resetEmail.trim(),
        }),
    );

    if (!result) {
      return;
    }

    Alert.alert(
      "Đã gửi mã",
      "Mã xác minh đặt lại mật khẩu đã được gửi đến email của bạn.",
    );
    setScreen("reset-password");
  };

  const handleResendResetCode = async () => {
    if (!isValidEmail(resetEmail)) {
      Alert.alert(
        "Thiếu email",
        "Không tìm thấy email để gửi lại mã đặt lại mật khẩu.",
      );
      return false;
    }

    const result = await runRequest("resend-reset", "Gửi lại mã thất bại", () =>
      requestPasswordReset({
        email: resetEmail.trim(),
      }),
    );

    if (!result) {
      return false;
    }

    Alert.alert("Đã gửi lại mã", "Vui lòng kiểm tra email của bạn.");
    return true;
  };

  const handleVerifyResetPassword = async ({
    confirmedNewPassword,
    newPassword,
    verificationCode: resetVerificationCode,
  }: {
    confirmedNewPassword: string;
    newPassword: string;
    verificationCode: string;
  }) => {
    if (!resetVerificationCode || resetVerificationCode.length !== 6) {
      Alert.alert("Mã xác minh chưa hợp lệ", "Vui lòng nhập đủ 6 chữ số.");
      return;
    }

    if (!newPassword) {
      Alert.alert("Thiếu mật khẩu mới", "Vui lòng nhập mật khẩu mới.");
      return;
    }

    const resetPasswordError = getPasswordValidationMessage(newPassword);

    if (resetPasswordError) {
      Alert.alert("Mật khẩu mới chưa đủ mạnh", resetPasswordError);
      return;
    }

    if (newPassword !== confirmedNewPassword) {
      Alert.alert(
        "Mật khẩu không khớp",
        "Vui lòng kiểm tra lại mật khẩu xác nhận.",
      );
      return;
    }

    const result = await runRequest(
      "verify-reset",
      "Đặt lại mật khẩu thất bại",
      () =>
        verifyResetPassword({
          confirmedNewPassword,
          email: resetEmail.trim(),
          newPassword,
          verificationCode: resetVerificationCode,
        }),
    );

    if (!result) {
      return;
    }

    setLoginEmail(resetEmail.trim());
    setLoginPassword("");
    Alert.alert(
      "Đặt lại mật khẩu thành công",
      "Bạn có thể đăng nhập bằng mật khẩu mới.",
    );
    setScreen("login");
  };

  const handleSaveProfile = async (draft: {
    avatarUploadFile?: {
      assetUri: string;
      fileSize: number;
      mimeType?: string | null;
    } | null;
    avatarUrl?: string;
    backgroundUploadFile?: {
      assetUri: string;
      fileSize: number;
      mimeType?: string | null;
    } | null;
    backgroundImageUrl?: string;
    birthDate: string;
    displayName: string;
    education: string;
    selectedGender: Gender;
  }) => {
    const trimmedBirthDate = draft.birthDate.trim();
    const trimmedDisplayName = draft.displayName.trim();
    const trimmedEducation = draft.education.trim();
    const uploadProfileImage = async (
      kind: "avatar" | "background",
      file:
        | {
            assetUri: string;
            fileSize: number;
            mimeType?: string | null;
          }
        | null
        | undefined,
    ) => {
      if (!file) {
        return null;
      }

      const contentType = file.mimeType?.trim() || "image/jpeg";
      const contentLength = Math.max(file.fileSize, 1);

      if (kind === "avatar") {
        const presignData = await requestAvatarPresign({
          contentLength,
          contentType,
        });
        await uploadMediaFile(presignData.singedUrl, {
          assetUri: file.assetUri,
          mimeType: contentType,
        });
        return confirmAvatarUpload(presignData.key);
      }

      const presignData = await requestBackgroundPresign({
        contentLength,
        contentType,
      });
      await uploadMediaFile(presignData.singedUrl, {
        assetUri: file.assetUri,
        mimeType: contentType,
      });
      return confirmBackgroundUpload(presignData.key);
    };

    const updatedProfile = await runRequest(
      "update-profile",
      "Cập nhật hồ sơ thất bại",
      async () => {
        await uploadProfileImage("avatar", draft.avatarUploadFile);
        await uploadProfileImage("background", draft.backgroundUploadFile);

        return updateProfile({
          dateOfBirth: trimmedBirthDate
            ? (formatBirthDateForApi(trimmedBirthDate) ?? null)
            : null,
          displayName: trimmedDisplayName,
          educationalLevel: trimmedEducation
            ? (mapProfileEducationToApiSafe(trimmedEducation) ?? null)
            : null,
          gender: mapProfileGenderToApiSafe(draft.selectedGender) ?? null,
        });
      },
    );

    if (!updatedProfile) {
      return;
    }

    setBirthDate(trimmedBirthDate);
    setDisplayName(trimmedDisplayName);
    setEducation(trimmedEducation);
    setSelectedGender(draft.selectedGender);
    setProfileOverride({
      avatarUrl: updatedProfile.avatarUrl,
      backgroundImageUrl: updatedProfile.backgroundImageUrl,
      birthDate: trimmedBirthDate,
      displayName: trimmedDisplayName,
      education: trimmedEducation,
      selectedGender: draft.selectedGender,
    });
    setEditingProfileDraft(null);
    setScreen("profile");
  };

  if (!fontsLoaded) {
    return null;
  }

  return (
    <AppLanguageProvider>
      <View style={styles.appRoot}>
        <StatusBar style="light" />

        <SafeAreaView style={styles.safeArea}>
          {screen === "splash" ? (
            <SplashScreen
              onAuthenticated={() => setScreen("home")}
              onUnauthenticated={() => setScreen("login")}
            />
          ) : null}

          {screen === "login" ? (
            <AuthScreen
              isLoginSubmitting={activeRequest === "login"}
              signUpBirthDate={birthDate}
              loginEmail={loginEmail}
              loginPassword={loginPassword}
              mode="login"
              setLoginEmail={setLoginEmail}
              setLoginPassword={setLoginPassword}
              setSignUpBirthDate={setBirthDate}
              setSignUpConfirmPassword={setSignUpConfirmPassword}
              setSignUpDisplayName={setDisplayName}
              setSignUpEmail={setSignUpEmail}
              setSignUpGender={setSelectedGender}
              setSignUpPassword={setSignUpPassword}
              setSignUpUsername={setSignUpUsername}
              signUpGender={selectedGender}
              signUpConfirmPassword={signUpConfirmPassword}
              signUpDisplayName={displayName}
              signUpEmail={signUpEmail}
              signUpPassword={signUpPassword}
              signUpUsername={signUpUsername}
              onAlternate={() => setScreen("signup")}
              onForgotPassword={() => {
                setResetEmail(loginEmail.trim());
                setScreen("request-reset-password");
              }}
              onSubmit={handleLogin}
            />
          ) : null}

          {screen === "signup" ? (
            <AuthScreen
              isSignUpSubmitting={activeRequest === "signup"}
              signUpBirthDate={birthDate}
              loginEmail={loginEmail}
              loginPassword={loginPassword}
              mode="signup"
              setLoginEmail={setLoginEmail}
              setLoginPassword={setLoginPassword}
              setSignUpBirthDate={setBirthDate}
              setSignUpConfirmPassword={setSignUpConfirmPassword}
              setSignUpDisplayName={setDisplayName}
              setSignUpEmail={setSignUpEmail}
              setSignUpGender={setSelectedGender}
              setSignUpPassword={setSignUpPassword}
              setSignUpUsername={setSignUpUsername}
              signUpGender={selectedGender}
              signUpConfirmPassword={signUpConfirmPassword}
              signUpDisplayName={displayName}
              signUpEmail={signUpEmail}
              signUpPassword={signUpPassword}
              signUpUsername={signUpUsername}
              onAlternate={() => setScreen("login")}
              onForgotPassword={() => {
                setResetEmail(loginEmail.trim());
                setScreen("request-reset-password");
              }}
              onSubmit={handleSignUp}
            />
          ) : null}

          {screen === "verify-email" ? (
            <VerifyEmailScreen
              code={verificationCode}
              email={signUpEmail}
              isResending={activeRequest === "resend-verify"}
              isSubmitting={activeRequest === "verify-account"}
              onBack={() => setScreen("signup")}
              onResend={handleResendVerify}
              onSubmit={handleVerifyAccount}
              setCode={setVerificationCode}
            />
          ) : null}

          {screen === "request-reset-password" ? (
            <RequestResetPasswordScreen
              email={resetEmail}
              isSubmitting={activeRequest === "request-reset"}
              onBack={() => setScreen("login")}
              onSubmit={handleRequestResetPassword}
              setEmail={setResetEmail}
            />
          ) : null}

          {screen === "reset-password" ? (
            <ResetPasswordScreen
              email={resetEmail}
              isResending={activeRequest === "resend-reset"}
              isSubmitting={activeRequest === "verify-reset"}
              onBack={() => setScreen("login")}
              onResend={handleResendResetCode}
              onSubmit={handleVerifyResetPassword}
            />
          ) : null}

          {shouldKeepHomeMounted ? (
            <View
              style={
                screen === "home" ? styles.screenShell : styles.hiddenScreen
              }
            >
              <HomeScreen
                onOpenCreateContent={() => {
                  setCreateContentType("post");
                  setEditorReturnScreen("home");
                  setScreen("create-content");
                }}
                onOpenCreateStory={() => {
                  setCreateContentType("story");
                  setEditorReturnScreen("home");
                  setScreen("create-content");
                }}
                onOpenDetailPost={(article) => {
                  setDetailPostReturnScreen("home");
                  setDetailPostArticle(article);
                  setDetailPostInitialCommentId(null);
                  setScreen("detail-post");
                }}
                onOpenEditContent={(payload) => {
                  setEditorReturnScreen("home");
                  setEditingContentDraft(payload);
                  setScreen("edit-content");
                }}
                onOpenMediaViewer={openMediaViewer}
                onOpenReel={() => {
                  openReel("home");
                }}
                onOpenStory={(stories, initialUserIndex) => {
                  setStoryViewerReturnScreen("home");
                  setActiveStoryViewer({
                    initialUserIndex,
                    stories,
                  });
                  setScreen("story-viewer");
                }}
                onOpenProfile={() => openOwnProfile("home")}
                onOpenNotification={() => {
                  openNotification("home");
                }}
                onOpenViewedProfile={(profile) => {
                  openViewedProfile(profile, "home");
                }}
                onOpenSearch={() => setScreen("search")}
                unreadNotificationCount={unreadNotificationCount}
              />
            </View>
          ) : null}

          {screen === "story-viewer" && activeStoryViewer ? (
            <StoryViewerScreen
              initialUserIndex={activeStoryViewer.initialUserIndex}
              stories={activeStoryViewer.stories}
              onBack={() => {
                setActiveStoryViewer(null);
                setScreen(storyViewerReturnScreen);
              }}
              onOpenOwnProfile={() => {
                openOwnProfile("story-viewer");
              }}
              onOpenViewedProfile={(profile) => {
                openViewedProfile(profile, "story-viewer");
              }}
            />
          ) : null}

          {screen === "create-content" ? (
            <CreateContentScreen
              contentType={createContentType}
              maxMediaFiles={createContentType === "story" ? 1 : undefined}
              onBack={() => setScreen(editorReturnScreen)}
              onCreated={() => {
                setScreen("home");
              }}
            />
          ) : null}

          {screen === "edit-content" && editingContentDraft ? (
            <EditContentScreen
              article={editingContentDraft.article}
              contentId={editingContentDraft.contentId}
              initialText={editingContentDraft.initialText}
              onBack={() => {
                setEditingContentDraft(null);
                setScreen(editorReturnScreen);
              }}
              onSaved={() => {
                setEditingContentDraft(null);
                setScreen(editorReturnScreen);
              }}
            />
          ) : null}

          {screen === "detail-post" && detailPostArticle ? (
            <DetailPostScreen
              article={detailPostArticle}
              initialCommentId={detailPostInitialCommentId}
              onBack={() => {
                setDetailPostArticle(null);
                setDetailPostInitialCommentId(null);
                setScreen(detailPostReturnScreen);
              }}
              onOpenEditContent={(payload) => {
                setEditorReturnScreen("detail-post");
                setEditingContentDraft(payload);
                setScreen("edit-content");
              }}
              onOpenMediaViewer={openMediaViewer}
            />
          ) : null}

          {screen === "search" ? (
            <SearchScreen
              onOpenCreateContent={() => {
                setCreateContentType("post");
                setEditorReturnScreen("search");
                setScreen("create-content");
              }}
              recentSearches={recentSearches}
              searchQuery={searchQuery}
              setRecentSearches={setRecentSearches}
              setSearchQuery={setSearchQuery}
              onBack={() => setScreen("home")}
              onOpenHome={() => setScreen("home")}
              onOpenNotification={() => {
                openNotification("search");
              }}
              onOpenProfile={() => openOwnProfile("search")}
              onOpenDetailPost={(article) => {
                setDetailPostReturnScreen("search");
                setDetailPostArticle(article);
                setDetailPostInitialCommentId(null);
                setScreen("detail-post");
              }}
              onOpenEditContent={(payload) => {
                setEditorReturnScreen("search");
                setEditingContentDraft(payload);
                setScreen("edit-content");
              }}
              onOpenMediaViewer={openMediaViewer}
              onOpenReel={() => {
                openReel("search");
              }}
              onOpenViewedProfile={(profile) => {
                openViewedProfile(profile, "search");
              }}
              unreadNotificationCount={unreadNotificationCount}
            />
          ) : null}

          {shouldKeepProfileMounted ? (
            <View
              style={
                screen === "profile" ? styles.screenShell : styles.hiddenScreen
              }
            >
              <ProfileScreen
                birthDate={birthDate}
                displayName={displayName}
                education={education}
                isActive={screen === "profile"}
                selectedGender={selectedGender}
                onBack={handleProfileBack}
                onCreatePress={() => {
                  setCreateContentType("post");
                  setEditorReturnScreen("profile");
                  setScreen("create-content");
                }}
                onDisplayNameChange={setDisplayName}
                onEducationChange={setEducation}
                onGenderChange={setSelectedGender}
                onHomePress={() => setScreen("home")}
                onNotificationPress={() => {
                  openNotification("profile");
                }}
                profileOverride={profileOverride}
                viewedProfile={viewedProfile}
                onOpenDetailPost={(article) => {
                  setDetailPostReturnScreen("profile");
                  setDetailPostArticle(article);
                  setDetailPostInitialCommentId(null);
                  setScreen("detail-post");
                }}
                onOpenOwnProfile={() => {
                  openOwnProfile("profile");
                }}
                onOpenViewedProfile={(profile) => {
                  openViewedProfile(profile, "profile");
                }}
                onOpenEditProfile={(draft) => {
                  setEditingProfileDraft(draft);
                  setScreen("edit-profile");
                }}
                onOpenMediaViewer={openMediaViewer}
                onOpenFollowerList={(followerCount) => {
                  setFollowerListInitialCount(followerCount);
                  setScreen("follower-list");
                }}
                onOpenFollowingList={(followingCount) => {
                  setFollowingListInitialCount(followingCount);
                  setScreen("following-list");
                }}
                onOpenFriendList={(friendCount) => {
                  setFriendListInitialCount(friendCount);
                  setScreen("friend-list");
                }}
                onOpenFriends={() => {
                  setScreen("friend-requests");
                }}
                onOpenBlockedList={() => {
                  setScreen("blocked-users");
                }}
                onOpenEditContent={(payload) => {
                  setEditorReturnScreen("profile");
                  setEditingContentDraft(payload);
                  setScreen("edit-content");
                }}
                onOpenStory={(stories, initialUserIndex) => {
                  setStoryViewerReturnScreen("profile");
                  setActiveStoryViewer({
                    initialUserIndex,
                    stories,
                  });
                  setScreen("story-viewer");
                }}
                onReelPress={() => {
                  openReel("profile");
                }}
                unreadNotificationCount={unreadNotificationCount}
              />
            </View>
          ) : null}

          {screen === "friend-requests" ? (
            <FriendRequestsScreen
              onBack={() => setScreen("profile")}
              onOpenOwnProfile={() => openOwnProfile("friend-requests")}
              onOpenViewedProfile={(profile) => {
                openViewedProfile(profile, "friend-requests");
              }}
            />
          ) : null}

          {screen === "friend-list" ? (
            <FriendListScreen
              initialCount={friendListInitialCount}
              onBack={() => setScreen("profile")}
              onOpenOwnProfile={() => openOwnProfile("friend-list")}
              onOpenViewedProfile={(profile) => {
                openViewedProfile(profile, "friend-list");
              }}
              username={viewedProfile?.username}
            />
          ) : null}

          {screen === "follower-list" ? (
            <FollowerListScreen
              initialCount={followerListInitialCount}
              onBack={() => setScreen("profile")}
              onOpenOwnProfile={() => openOwnProfile("follower-list")}
              onOpenViewedProfile={(profile) => {
                openViewedProfile(profile, "follower-list");
              }}
              username={viewedProfile?.username}
            />
          ) : null}

          {screen === "following-list" ? (
            <FollowingListScreen
              initialCount={followingListInitialCount}
              onBack={() => setScreen("profile")}
              onOpenOwnProfile={() => openOwnProfile("following-list")}
              onOpenViewedProfile={(profile) => {
                openViewedProfile(profile, "following-list");
              }}
              username={viewedProfile?.username}
            />
          ) : null}

          {screen === "blocked-users" ? (
            <BlockedUsersScreen onBack={() => setScreen("profile")} />
          ) : null}

          {screen === "edit-profile" && editingProfileDraft ? (
            <EditProfileScreen
              avatarUrl={editingProfileDraft.avatarUrl}
              backgroundImageUrl={editingProfileDraft.backgroundImageUrl}
              birthDate={editingProfileDraft.birthDate}
              displayName={editingProfileDraft.displayName}
              education={editingProfileDraft.education}
              isSaving={activeRequest === "update-profile"}
              selectedGender={editingProfileDraft.selectedGender}
              onBack={() => {
                setEditingProfileDraft(null);
                setScreen("profile");
              }}
              onCreatePress={() => {
                setCreateContentType("post");
                setEditorReturnScreen("edit-profile");
                setScreen("create-content");
              }}
              onHomePress={() => {
                setEditingProfileDraft(null);
                setScreen("home");
              }}
              onNotificationPress={() => {
                setEditingProfileDraft(null);
                openNotification("edit-profile");
              }}
              onProfilePress={() => {
                setEditingProfileDraft(null);
                openOwnProfile("edit-profile");
              }}
              onReelPress={() => {
                setEditingProfileDraft(null);
                openReel("profile");
              }}
              onSave={(draft) => {
                void handleSaveProfile(draft);
              }}
              unreadNotificationCount={unreadNotificationCount}
            />
          ) : null}

          {screen === "notification" ? (
            <NotificationScreen
              liveNotification={liveNotification}
              liveNotificationKey={liveNotificationKey}
              onBack={() => {
                setScreen(notificationReturnScreen);
              }}
              onCreatePress={() => {
                setCreateContentType("post");
                setEditorReturnScreen("notification");
                setScreen("create-content");
              }}
              onHomePress={() => setScreen("home")}
              onOpenDetailPost={(article, commentId) => {
                setDetailPostReturnScreen("notification");
                setDetailPostArticle(article);
                setDetailPostInitialCommentId(commentId ?? null);
                setScreen("detail-post");
              }}
              onOpenOwnProfile={() => openOwnProfile("notification")}
              onOpenViewedProfile={(profile) => {
                openViewedProfile(profile, "notification");
              }}
              onUnreadCountChange={setUnreadNotificationCount}
              onProfilePress={() => openOwnProfile("notification")}
              onReelPress={() => {
                openReel("notification");
              }}
              unreadNotificationCount={unreadNotificationCount}
            />
          ) : null}
        </SafeAreaView>

        {screen === "reel" ? (
          <View style={styles.reelOverlay}>
            <ReelScreen
              onBack={() => {
                setScreen(reelReturnScreen);
              }}
              onOpenEditContent={(payload) => {
                setEditorReturnScreen("reel");
                setEditingContentDraft(payload);
                setScreen("edit-content");
              }}
            />
          </View>
        ) : null}

        <Modal
          animationType="fade"
          onRequestClose={() => {
            setActiveMediaViewer(null);
          }}
          transparent
          visible={Boolean(activeMediaViewer)}
        >
          <View style={styles.mediaViewerOverlay}>
            {activeMediaViewer ? (
              <MediaViewerScreen
                author={activeMediaViewer.author}
                createdAt={activeMediaViewer.createdAt}
                initialIndex={activeMediaViewer.initialIndex}
                mediaFiles={activeMediaViewer.mediaFiles}
                updatedAt={activeMediaViewer.updatedAt}
                onBack={() => {
                  setActiveMediaViewer(null);
                }}
              />
            ) : null}
          </View>
        </Modal>
      </View>
    </AppLanguageProvider>
  );
}

const styles = StyleSheet.create({
  appRoot: {
    flex: 1,
    backgroundColor: COLORS.page,
  },
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.page,
    paddingTop: ANDROID_TOP_INSET,
  },
  screenShell: {
    flex: 1,
  },
  hiddenScreen: {
    display: "none",
  },
  reelOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  mediaViewerOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.92)",
  },
});
