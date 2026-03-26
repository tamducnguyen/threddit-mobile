import { useCallback, useMemo, useRef, useState } from "react";
import { Feather, Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { useEffect } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { getErrorMessage } from "../api/auth";
import { signOut, updatePassword, updateUsername } from "../api/account";
import { blockUser } from "../api/block";
import {
  getMyCurrentStories,
  getOtherCurrentStories,
  getOtherPinnedStories,
  getOtherTimelineItems,
  getPinnedStories,
  getSavedContent,
  getTimelineItems,
  type ContentItem,
  type ContentFeedItem,
} from "../api/content";
import { followUser, unfollowUser } from "../api/follow";
import {
  acceptFriendRequest,
  getReceivedFriendRequestCount,
  getMutualFriends,
  revokeFriendRequest,
  sendFriendRequest,
  unfriend,
} from "../api/friendship";
import {
  getCurrentProfile,
  getProfileByUsername,
  type CurrentProfile,
  type SearchProfile,
} from "../api/profile";
import type {
  ArticleCardProps,
  ArticleUser,
  StoryRailItem,
  StoryUser,
} from "../components";
import {
  BackButton,
  BottomNav,
  ChangeLanguageDialog,
  ChangePasswordDialog,
  ChangeUsernameDialog,
  ContentFeedList,
  MoreOptionPopover,
  ProfileFriendshipPopover,
  ProfileHeaderPopover,
  ProfileSettingsPopover,
  SavedPostsButton,
  SharePopup,
  StoriesRail,
} from "../components";
import {
  getTranslation,
  useAppLanguage,
  type AppLanguage,
} from "../i18n";
import { handleUnauthorized } from "../api/session";
import { useContentFeed } from "../hooks/useContentFeed";
import { COLORS, type Gender } from "../theme";

type ProfileScreenProps = {
  birthDate: string;
  displayName: string;
  education: string;
  isActive?: boolean;
  onBack: () => void;
  onCreatePress: () => void;
  onDisplayNameChange: (value: string) => void;
  onEducationChange: (value: string) => void;
  onGenderChange: (value: Gender) => void;
  onHomePress: () => void;
  onNotificationPress?: () => void;
  profileOverride?: {
    avatarUrl?: string;
    backgroundImageUrl?: string;
    birthDate?: string;
    displayName?: string;
    education?: string;
    selectedGender?: Gender;
  } | null;
  viewedProfile?: SearchProfile | null;
  onOpenDetailPost?: (article: Omit<ArticleCardProps, "style">) => void;
  onOpenMediaViewer?: (payload: {
    author: ArticleCardProps["author"];
    createdAt: string;
    initialIndex: number;
    mediaFiles: ArticleCardProps["mediaFiles"];
    updatedAt: string;
  }) => void;
  onOpenOwnProfile?: () => void;
  onOpenViewedProfile?: (profile: SearchProfile) => void;
  onOpenEditProfile?: (draft: {
    avatarUrl: string;
    backgroundImageUrl: string;
    birthDate: string;
    displayName: string;
    education: string;
    selectedGender: Gender;
  }) => void;
  onOpenFollowerList?: (followerCount: number) => void;
  onOpenFollowingList?: (followingCount: number) => void;
  onOpenFriendList?: (friendCount: number) => void;
  onOpenBlockedList?: () => void;
  onOpenFriends?: () => void;
  onOpenEditContent?: (payload: {
    article: Omit<ArticleCardProps, "style">;
    contentId: number;
    initialText?: string | null;
  }) => void;
  onOpenStory?: (stories: StoryRailItem[], initialUserIndex: number) => void;
  onReelPress: () => void;
  selectedGender: Gender;
  unreadNotificationCount?: number;
};

type InfoRowProps = {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  value: string;
};

type HeaderMoreOptionAnchor = {
  height: number;
  width: number;
  x: number;
  y: number;
};

type ProfileContentMode = "saved" | "timeline";
type FriendshipStatus =
  | "accepted"
  | "pending_received"
  | "pending_sent"
  | null;

type FriendshipActionConfig = {
  label: string;
  tone: "danger" | "neutral" | "primary";
};

function normalizeFriendshipStatus(value: string | null | undefined): FriendshipStatus {
  switch (value) {
    case "accepted":
    case "pending_received":
    case "pending_sent":
      return value;
    default:
      return null;
  }
}

function getFriendshipActionConfig(
  status: FriendshipStatus,
  language: AppLanguage,
): FriendshipActionConfig {
  switch (status) {
    case "accepted":
      return {
        label: getTranslation(language, "profile_friendship_accepted"),
        tone: "danger",
      };
    case "pending_received":
      return {
        label: getTranslation(language, "profile_friendship_pending_received"),
        tone: "neutral",
      };
    case "pending_sent":
      return {
        label: getTranslation(language, "profile_friendship_pending_sent"),
        tone: "neutral",
      };
    default:
      return {
        label: getTranslation(language, "profile_friendship_none"),
        tone: "primary",
      };
  }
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

function formatCompactCount(value: number) {
  if (value >= 1000) {
    const compactValue =
      value >= 10000 ? (value / 1000).toFixed(0) : (value / 1000).toFixed(1);
    return `${compactValue.replace(/\.0$/, "")}k`;
  }

  return `${value}`;
}

function formatBirthDateLabel(value: string | null | undefined) {
  if (!value) {
    return "";
  }

  if (value.includes("/")) {
    return value;
  }

  const [year, month, day] = value.split("-");

  if (year && month && day) {
    return `${day}/${month}/${year}`;
  }

  return value;
}

const USERNAME_PATTERN =
  /^(?!.*[._][._])[a-z0-9](?:[a-z0-9._]{0,28}[a-z0-9])?$/;
const STRONG_PASSWORD_PATTERN =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

function getUsernameValidationMessage(username: string) {
  if (!USERNAME_PATTERN.test(username)) {
    return "Tên người dùng chỉ được chứa a-z, 0-9, dấu chấm và dấu gạch dưới; không có khoảng trắng, không bắt đầu hoặc kết thúc bằng dấu chấm hoặc dấu gạch dưới, không có ký tự đặc biệt liên tiếp và dài từ 1 đến 30 ký tự.";
  }

  return null;
}

function getNewPasswordValidationMessage(password: string) {
  if (!STRONG_PASSWORD_PATTERN.test(password)) {
    return "Mật khẩu mới phải có ít nhất 8 ký tự, bao gồm chữ hoa, chữ thường, số và ký tự đặc biệt.";
  }

  return null;
}

function mapGenderLabel(value: string | null | undefined) {
  if (!value) {
    return "";
  }

  switch (value) {
    case "male":
    case "Nam":
      return "Nam";
    case "female":
    case "Nữ":
      return "Nữ";
    case "other":
    case "Khác":
      return "Khác";
    default:
      return value;
  }
}

function formatGenderLabel(
  value: string | null | undefined,
  language: AppLanguage,
) {
  if (!value) {
    return "";
  }

  switch (value) {
    case "male":
    case "Nam":
      return getTranslation(language, "gender_male");
    case "female":
    case "Nữ":
      return getTranslation(language, "gender_female");
    case "other":
    case "Khác":
      return getTranslation(language, "gender_other");
    default:
      return value;
  }
}

function mapRelationshipStatusLabel(
  value: string | null | undefined,
  language: AppLanguage,
) {
  if (!value) {
    return "";
  }

  switch (value) {
    case "single":
    case "Độc thân":
      return getTranslation(language, "relationship_single");
    case "dating":
      return getTranslation(language, "relationship_dating");
    case "in_relationship":
      return getTranslation(language, "relationship_in_relationship");
    case "engage":
      return getTranslation(language, "relationship_engage");
    case "married":
      return getTranslation(language, "relationship_married");
    default:
      return value;
  }
}

function mapEducationalLevelLabel(
  value: string | null | undefined,
  language: AppLanguage,
) {
  if (!value) {
    return "";
  }

  switch (value) {
    case "high_school":
      return getTranslation(language, "education_high_school");
    case "college":
      return getTranslation(language, "education_college");
    case "bachelor":
    case "Cử nhân":
      return getTranslation(language, "education_bachelor");
    case "master":
      return getTranslation(language, "education_master");
    case "doctorate":
      return getTranslation(language, "education_doctorate");
    default:
      return value;
  }
}

function mapStoryPreview(
  item: ContentFeedItem | ContentItem,
  source: "current" | "pinned" = "pinned",
) {
  return {
    createdAt: item.createdAt || item.updatedAt,
    id: item.id,
    isOwner: item.isOwner,
    isPinned: Boolean(item.isPinned),
    mediaFiles: item.mediaFiles ?? [],
    reaction: item.reaction,
    source,
    text: item.text,
    user: {
      avatarUrl: item.author?.avatarUrl ?? "",
      displayName: item.author?.displayName ?? item.author?.username ?? "",
      username: item.author?.username ?? "",
    } satisfies StoryUser,
  };
}

function buildProfileLink(username: string) {
  const trimmedUsername = username.trim();

  if (!trimmedUsername) {
    return "";
  }

  const profileLinkBase = process.env.EXPO_PUBLIC_LINK_PROFILE;

  if (profileLinkBase) {
    return `${profileLinkBase}${encodeURIComponent(trimmedUsername)}`;
  }

  return `profile/${encodeURIComponent(trimmedUsername)}`;
}

function InfoRow({ icon, label, value }: InfoRowProps) {
  return (
    <View style={styles.infoRow}>
      <Feather color={COLORS.subtle} name={icon} size={16} />
      <Text style={styles.infoText}>
        {label}: <Text style={styles.infoValue}>{value}</Text>
      </Text>
    </View>
  );
}

export function ProfileScreen({
  birthDate: _birthDate,
  displayName: _displayName,
  education: _education,
  isActive = true,
  onBack,
  onCreatePress,
  onDisplayNameChange: _onDisplayNameChange,
  onEducationChange: _onEducationChange,
  onGenderChange: _onGenderChange,
  onHomePress,
  onNotificationPress,
  profileOverride,
  viewedProfile,
  onOpenDetailPost,
  onOpenMediaViewer,
  onOpenOwnProfile,
  onOpenViewedProfile,
  onOpenEditProfile,
  onOpenFollowerList,
  onOpenFollowingList,
  onOpenFriendList,
  onOpenBlockedList,
  onOpenFriends,
  onOpenEditContent,
  onOpenStory,
  onReelPress,
  unreadNotificationCount = 0,
  selectedGender: _selectedGender,
}: ProfileScreenProps) {
  const { language, setLanguage, t } = useAppLanguage();
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  const settingsButtonRef = useRef<View | null>(null);
  const headerMoreButtonRef = useRef<View | null>(null);
  const friendshipButtonRef = useRef<View | null>(null);
  const ignoreNextFollowPressRef = useRef(false);
  const [contentMode, setContentMode] =
    useState<ProfileContentMode>("timeline");
  const [settingsAnchor, setSettingsAnchor] =
    useState<HeaderMoreOptionAnchor | null>(null);
  const [headerMoreAnchor, setHeaderMoreAnchor] =
    useState<HeaderMoreOptionAnchor | null>(null);
  const [isChangeLanguageVisible, setIsChangeLanguageVisible] = useState(false);
  const [isChangePasswordVisible, setIsChangePasswordVisible] = useState(false);
  const [isChangeUsernameVisible, setIsChangeUsernameVisible] = useState(false);
  const [friendshipActionAnchor, setFriendshipActionAnchor] =
    useState<HeaderMoreOptionAnchor | null>(null);
  const [languageDraft, setLanguageDraft] = useState<AppLanguage>("vi");
  const [currentPasswordDraft, setCurrentPasswordDraft] = useState("");
  const [newPasswordDraft, setNewPasswordDraft] = useState("");
  const [confirmedNewPasswordDraft, setConfirmedNewPasswordDraft] =
    useState("");
  const [usernameDraft, setUsernameDraft] = useState("");
  const [usernameOverride, setUsernameOverride] = useState<string | null>(null);
  const [friendRequestCount, setFriendRequestCount] = useState(0);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [isUpdatingUsername, setIsUpdatingUsername] = useState(false);
  const [isFollowSubmitting, setIsFollowSubmitting] = useState(false);
  const [isFriendshipSubmitting, setIsFriendshipSubmitting] = useState(false);
  const savedCursorRef = useRef<string | null>(null);
  const timelineCursorRef = useRef<string | null>(null);
  const isPinnedStoriesMountedRef = useRef(true);
  const isCurrentStoriesMountedRef = useRef(true);
  const isMutualFriendsMountedRef = useRef(true);
  const [currentStories, setCurrentStories] = useState<ContentItem[]>([]);
  const [mutualFriends, setMutualFriends] = useState<ArticleUser[]>([]);
  const [pinnedStories, setPinnedStories] = useState<ContentFeedItem[]>([]);
  const [isLoadingPinnedStories, setIsLoadingPinnedStories] = useState(true);
  const [otherProfile, setOtherProfile] = useState<SearchProfile | null>(
    viewedProfile ?? null,
  );
  const emptyProfile = useMemo<CurrentProfile>(
    () => ({
      avatarUrl: "",
      backgroundImageUrl: "",
      dateOfBirth: null,
      displayName: "",
      educationalLevel: null,
      email: "",
      followerNumber: 0,
      followingNumber: 0,
      friendNumber: 0,
      gender: null,
      relationshipStatus: null,
      username: "",
    }),
    [],
  );
  const isOwnProfile = !viewedProfile;
  const otherUsername = viewedProfile?.username?.trim() ?? "";

  useEffect(() => {
    setOtherProfile(viewedProfile ?? null);
  }, [viewedProfile]);

  useEffect(() => {
    if (!isOwnProfile) {
      setUsernameOverride(null);
    }
  }, [isOwnProfile]);

  useEffect(() => {
    if (!isOwnProfile) {
      setContentMode("timeline");
    }
  }, [isOwnProfile]);

  useEffect(() => {
    setLanguageDraft(language);
  }, [language]);

  const loadInitialContent = useCallback(async () => {
    if (!isOwnProfile) {
      if (!otherUsername) {
        return {
          hasMore: false,
          items: [],
        };
      }

      const result = await getOtherTimelineItems(otherUsername);
      timelineCursorRef.current = result.cursor;

      return {
        hasMore: Boolean(result.cursor),
        items: [...result.pinnedContents, ...result.timelineItems],
      };
    }

    if (contentMode === "saved") {
      const result = await getSavedContent();
      savedCursorRef.current = result.cursor;

      return {
        hasMore: Boolean(result.cursor),
        items: result.items,
      };
    }

    const result = await getTimelineItems();
    timelineCursorRef.current = result.cursor;

    return {
      hasMore: Boolean(result.cursor),
      items: [...result.pinnedContents, ...result.timelineItems],
    };
  }, [contentMode, isOwnProfile, otherUsername]);

  const loadMoreContent = useCallback(async () => {
    if (!isOwnProfile) {
      if (!timelineCursorRef.current || !otherUsername) {
        return {
          hasMore: false,
          items: [],
        };
      }

      const result = await getOtherTimelineItems(
        otherUsername,
        timelineCursorRef.current,
      );
      timelineCursorRef.current = result.cursor;

      return {
        hasMore: Boolean(result.cursor),
        items: result.timelineItems,
      };
    }

    if (contentMode === "saved") {
      if (!savedCursorRef.current) {
        return {
          hasMore: false,
          items: [],
        };
      }

      const result = await getSavedContent(savedCursorRef.current);
      savedCursorRef.current = result.cursor;

      return {
        hasMore: Boolean(result.cursor),
        items: result.items,
      };
    }

    if (!timelineCursorRef.current) {
      return {
        hasMore: false,
        items: [],
      };
    }

    const result = await getTimelineItems(timelineCursorRef.current);
    timelineCursorRef.current = result.cursor;

    return {
      hasMore: Boolean(result.cursor),
      items: result.timelineItems,
    };
  }, [contentMode, isOwnProfile, otherUsername]);

  const {
    activeMoreOption,
    activeShareTarget,
    closeMoreOptions,
    closeSharePopup,
    currentProfile,
    feedEntries,
    handleMoreOptionBlock,
    handleMoreOptionDelete,
    handleMoreOptionEdit,
    handleMoreOptionPin,
    handleMoreOptionReport,
    handleReactionSelect,
    handleReactionTap,
    handleSavePress,
    handleSharePress,
    isFeedScrollEnabled,
    isLoading,
    isLoadingMore,
    isShareSubmitting,
    loadError,
    loadMoreError,
    loadMoreFeed,
    onViewableItemsChangedRef,
    openMoreOptions,
    setFeedScrollEnabled,
    setShareMessage,
    shareMessage,
    submitShare,
    viewabilityConfigRef,
    visibleFeedEntryIds,
  } = useContentFeed({
    loadInitial: loadInitialContent,
    loadMore: loadMoreContent,
    onOpenEditContent: onOpenEditContent ?? (() => undefined),
    reloadDeps: [contentMode, isOwnProfile, otherUsername],
  });

  useEffect(() => {
    isPinnedStoriesMountedRef.current = true;

    const loadPinnedStories = async () => {
      try {
        const result =
          isOwnProfile || !otherUsername
            ? await getPinnedStories()
            : await getOtherPinnedStories(otherUsername);

        if (!isPinnedStoriesMountedRef.current) {
          return;
        }

        setPinnedStories(result.stories);
      } catch {
        if (!isPinnedStoriesMountedRef.current) {
          return;
        }

        setPinnedStories([]);
      } finally {
        if (isPinnedStoriesMountedRef.current) {
          setIsLoadingPinnedStories(false);
        }
      }
    };

    void loadPinnedStories();

    return () => {
      isPinnedStoriesMountedRef.current = false;
    };
  }, [isOwnProfile, otherUsername]);

  useEffect(() => {
    isCurrentStoriesMountedRef.current = true;

    const loadCurrentStories = async () => {
      try {
        const result =
          isOwnProfile || !otherUsername
            ? await getMyCurrentStories()
            : await getOtherCurrentStories(otherUsername);

        if (!isCurrentStoriesMountedRef.current) {
          return;
        }

        setCurrentStories(result.stories);
      } catch {
        if (!isCurrentStoriesMountedRef.current) {
          return;
        }

        setCurrentStories([]);
      }
    };

    void loadCurrentStories();

    return () => {
      isCurrentStoriesMountedRef.current = false;
    };
  }, [isOwnProfile, otherUsername]);

  useEffect(() => {
    isMutualFriendsMountedRef.current = true;

    if (isOwnProfile || !otherUsername) {
      setMutualFriends([]);

      return () => {
        isMutualFriendsMountedRef.current = false;
      };
    }

    const loadMutualFriends = async () => {
      try {
        const result = await getMutualFriends({ username: otherUsername });

        if (!isMutualFriendsMountedRef.current) {
          return;
        }

        setMutualFriends(
          result.mutualFriendList
            .map((item) => item.friend)
            .filter((friend): friend is ArticleUser => Boolean(friend?.username))
            .slice(0, 5),
        );
      } catch {
        if (!isMutualFriendsMountedRef.current) {
          return;
        }

        setMutualFriends([]);
      }
    };

    void loadMutualFriends();

    return () => {
      isMutualFriendsMountedRef.current = false;
    };
  }, [isOwnProfile, otherUsername]);

  useEffect(() => {
    let isCancelled = false;

    if (!isActive || !isOwnProfile) {
      setFriendRequestCount(0);
      return () => {
        isCancelled = true;
      };
    }

    const loadFriendRequestCount = async () => {
      try {
        const count = await getReceivedFriendRequestCount();

        if (!isCancelled) {
          setFriendRequestCount(count);
        }
      } catch {
        if (!isCancelled) {
          setFriendRequestCount(0);
        }
      }
    };

    void loadFriendRequestCount();

    return () => {
      isCancelled = true;
    };
  }, [isActive, isOwnProfile]);

  const ownProfile = currentProfile ?? emptyProfile;
  const displayedProfile = isOwnProfile
    ? ownProfile
    : (otherProfile ?? {
        avatarUrl: "",
        backgroundImageUrl: "",
        dateOfBirth: null,
        displayName: "",
        educationalLevel: null,
        email: "",
        followerNumber: 0,
        followingNumber: 0,
        friendNumber: 0,
        friendshipStatus: null,
        gender: null,
        isFollowing: false,
        mutualFriendNumber: 0,
        relationshipStatus: null,
        username: otherUsername,
      });
  const displayNameOverride = profileOverride?.displayName?.trim() ?? "";
  const educationOverride = profileOverride?.education?.trim() ?? "";
  const birthDateOverride = profileOverride?.birthDate?.trim() ?? "";
  const avatarUrlOverride = profileOverride?.avatarUrl?.trim() ?? "";
  const backgroundImageUrlOverride =
    profileOverride?.backgroundImageUrl?.trim() ?? "";
  const ownResolvedUsername =
    usernameOverride?.trim() || ownProfile.username.trim();
  const resolvedGender = isOwnProfile
    ? (profileOverride?.selectedGender ?? ownProfile.gender)
    : displayedProfile.gender;
  const resolvedEducation = isOwnProfile
    ? educationOverride || ownProfile.educationalLevel || ""
    : displayedProfile.educationalLevel || "";
  const resolvedBirthDate = isOwnProfile
    ? birthDateOverride || ownProfile.dateOfBirth || ""
    : displayedProfile.dateOfBirth || "";
  const resolvedDisplayName = isOwnProfile
    ? displayNameOverride || ownProfile.displayName.trim()
    : displayedProfile.displayName.trim();
  const resolvedAvatarUrl = isOwnProfile
    ? avatarUrlOverride || ownProfile.avatarUrl || ""
    : displayedProfile.avatarUrl || "";
  const resolvedBackgroundImageUrl = isOwnProfile
    ? backgroundImageUrlOverride || ownProfile.backgroundImageUrl || ""
    : displayedProfile.backgroundImageUrl || "";
  const resolvedUsername = isOwnProfile
    ? ownResolvedUsername
    : displayedProfile.username.trim();
  const profileHandle = resolvedUsername ? `@${resolvedUsername}` : "";
  const profileLink = buildProfileLink(resolvedUsername);
  const initials = getInitials(resolvedDisplayName || resolvedUsername);
  const sharePopupDisplayName =
    displayNameOverride || ownProfile.displayName.trim();
  const sharePopupAvatarUrl = avatarUrlOverride || ownProfile.avatarUrl || "";
  const viewerUsername = ownResolvedUsername;
  const isFollowingOtherProfile =
    !isOwnProfile && Boolean((displayedProfile as SearchProfile).isFollowing);
  const friendshipStatus = !isOwnProfile
    ? normalizeFriendshipStatus(
        (displayedProfile as SearchProfile).friendshipStatus,
      )
    : null;
  const friendshipActionConfig = getFriendshipActionConfig(
    friendshipStatus,
    language,
  );
  const mutualFriendNumber = !isOwnProfile
    ? ((displayedProfile as SearchProfile).mutualFriendNumber ?? 0)
    : 0;
  const mutualFriendPreview = mutualFriends.slice(0, 5);
  const firstMutualFriendName =
    mutualFriendPreview[0]?.displayName?.trim() ||
    mutualFriendPreview[0]?.username?.trim() ||
    "";
  const storyItems = useMemo(
    () => pinnedStories.map((story) => mapStoryPreview(story)),
    [pinnedStories],
  );
  const currentStoryItems = useMemo(
    () => currentStories.map((story) => mapStoryPreview(story, "current")),
    [currentStories],
  );
  const hasCurrentStories = currentStoryItems.length > 0;
  const railStories = useMemo(
    () =>
      storyItems.map((story, index) => ({
        ...story,
        onPress: onOpenStory
          ? () => {
              onOpenStory(storyItems, index);
            }
          : undefined,
      })),
    [onOpenStory, storyItems],
  );
  const handleAvatarPress = () => {
    if (!onOpenStory || currentStoryItems.length === 0) {
      return;
    }

    onOpenStory(currentStoryItems, 0);
  };

  const handleAuthorPress = async (username: string) => {
    const trimmedUsername = username.trim();

    if (!trimmedUsername) {
      return;
    }

    try {
      const ownUsername =
        ownProfile.username.trim() ||
        (await getCurrentProfile()).username.trim();
      const displayedUsername = displayedProfile.username.trim();

      if (ownUsername.toLowerCase() === trimmedUsername.toLowerCase()) {
        onOpenOwnProfile?.();
        return;
      }

      if (
        displayedUsername &&
        displayedUsername.toLowerCase() === trimmedUsername.toLowerCase()
      ) {
        return;
      }

      const nextViewedProfile = await getProfileByUsername(trimmedUsername);
      onOpenViewedProfile?.(nextViewedProfile);
    } catch (error) {
      Alert.alert(t("profile_open_profile_failed"), getErrorMessage(error));
    }
  };

  const infoRows = [
    {
      icon: "calendar",
      label: t("profile_info_birth_date"),
      value: formatBirthDateLabel(resolvedBirthDate),
    },
    {
      icon: "flag",
      label: t("profile_info_gender"),
      value: mapGenderLabel(resolvedGender),
    },
    {
      icon: "heart",
      label: t("profile_info_relationship"),
      value: displayedProfile.relationshipStatus ?? "",
    },
    {
      icon: "book-open",
      label: t("profile_info_education"),
      value: resolvedEducation,
    },
  ] as const;
  const localizedInfoRows = infoRows
    .map((item) => {
      switch (item.icon) {
        case "flag":
          return {
            ...item,
            value: formatGenderLabel(item.value, language),
          };
        case "heart":
          return {
            ...item,
            value: mapRelationshipStatusLabel(item.value, language),
          };
        case "book-open":
          return {
            ...item,
            value: mapEducationalLevelLabel(item.value, language),
          };
        default:
          return item;
      }
    })
    .filter((item) => item.value.trim().length > 0);

  const getMoreOptionPopoverStyle = () => {
    if (!activeMoreOption) {
      return styles.moreOptionPopover;
    }

    const popoverWidth = 192;
    const popoverHeight = 104;
    const edgePadding = 12;
    const verticalOffset = 8;
    const { anchor } = activeMoreOption;

    const left = Math.min(
      Math.max(anchor.x + anchor.width - popoverWidth, edgePadding),
      windowWidth - popoverWidth - edgePadding,
    );
    const top = Math.min(
      Math.max(anchor.y + anchor.height + verticalOffset, edgePadding),
      windowHeight - popoverHeight - edgePadding,
    );

    return [styles.moreOptionPopover, { left, top }];
  };

  const closeHeaderMoreOptions = () => {
    setHeaderMoreAnchor(null);
  };

  const closeChangeLanguageDialog = () => {
    setIsChangeLanguageVisible(false);
  };

  const closeChangePasswordDialog = () => {
    setIsChangePasswordVisible(false);
    setCurrentPasswordDraft("");
    setNewPasswordDraft("");
    setConfirmedNewPasswordDraft("");
  };

  const closeChangeUsernameDialog = (nextUsername?: string) => {
    setIsChangeUsernameVisible(false);
    setUsernameDraft(nextUsername ?? resolvedUsername);
  };

  const closeSettingsOptions = () => {
    setSettingsAnchor(null);
  };

  const closeFriendshipActionPopover = () => {
    ignoreNextFollowPressRef.current = false;
    setFriendshipActionAnchor(null);
  };

  const openSettingsOptions = () => {
    if (!settingsButtonRef.current) {
      return;
    }

    settingsButtonRef.current.measureInWindow((x, y, width, height) => {
      setSettingsAnchor({ height, width, x, y });
    });
  };

  const openHeaderMoreOptions = () => {
    if (!headerMoreButtonRef.current) {
      return;
    }

    headerMoreButtonRef.current.measureInWindow((x, y, width, height) => {
      setHeaderMoreAnchor({ height, width, x, y });
    });
  };

  const openChangeUsernameDialog = () => {
    closeHeaderMoreOptions();
    setUsernameDraft(resolvedUsername);
    setIsChangeUsernameVisible(true);
  };

  const openChangeLanguageDialog = () => {
    closeSettingsOptions();
    setLanguageDraft(language);
    setIsChangeLanguageVisible(true);
  };

  const openChangePasswordDialog = () => {
    closeHeaderMoreOptions();
    setCurrentPasswordDraft("");
    setNewPasswordDraft("");
    setConfirmedNewPasswordDraft("");
    setIsChangePasswordVisible(true);
  };

  const openFriendshipActionPopover = () => {
    if (!friendshipButtonRef.current || isFriendshipSubmitting) {
      return;
    }

    friendshipButtonRef.current.measureInWindow((x, y, width, height) => {
      setFriendshipActionAnchor({ height, width, x, y });
    });
  };

  const getHeaderMoreOptionPopoverStyle = () => {
    if (!headerMoreAnchor) {
      return styles.headerMoreOptionPopover;
    }

    const popoverWidth = 192;
    const popoverHeight = 192;
    const edgePadding = 12;
    const verticalOffset = 8;
    const left = Math.min(
      Math.max(
        headerMoreAnchor.x + headerMoreAnchor.width - popoverWidth,
        edgePadding,
      ),
      windowWidth - popoverWidth - edgePadding,
    );
    const top = Math.min(
      Math.max(
        headerMoreAnchor.y + headerMoreAnchor.height + verticalOffset,
        edgePadding,
      ),
      windowHeight - popoverHeight - edgePadding,
    );

    return [styles.headerMoreOptionPopover, { left, top }];
  };

  const getFriendshipActionPopoverStyle = () => {
    if (!friendshipActionAnchor) {
      return styles.friendshipActionPopover;
    }

    const popoverWidth = 192;
    const popoverHeight = 52;
    const edgePadding = 12;
    const verticalOffset = 8;
    const left = Math.min(
      Math.max(
        friendshipActionAnchor.x +
          friendshipActionAnchor.width / 2 -
          popoverWidth / 2,
        edgePadding,
      ),
      windowWidth - popoverWidth - edgePadding,
    );
    const top = Math.min(
      Math.max(
        friendshipActionAnchor.y + friendshipActionAnchor.height + verticalOffset,
        edgePadding,
      ),
      windowHeight - popoverHeight - edgePadding,
    );

    return [styles.friendshipActionPopover, { left, top }];
  };

  const getSettingsPopoverStyle = () => {
    if (!settingsAnchor) {
      return styles.settingsPopover;
    }

    const popoverWidth = 192;
    const popoverHeight = 98;
    const edgePadding = 12;
    const verticalOffset = 8;
    const left = Math.min(
      Math.max(settingsAnchor.x, edgePadding),
      windowWidth - popoverWidth - edgePadding,
    );
    const top = Math.min(
      Math.max(
        settingsAnchor.y + settingsAnchor.height + verticalOffset,
        edgePadding,
      ),
      windowHeight - popoverHeight - edgePadding,
    );

    return [styles.settingsPopover, { left, top }];
  };

  const handleHeaderFeatureUnavailable = (label: string) => {
    closeHeaderMoreOptions();
    Alert.alert(label, t("profile_feature_unavailable"));
  };

  const handleChangeUsernameSubmit = async () => {
    const trimmedUsername = usernameDraft.trim();

    if (!trimmedUsername) {
      Alert.alert(
        t("profile_change_username_title"),
        t("profile_change_username_enter"),
      );
      return;
    }

    const usernameValidationMessage =
      getUsernameValidationMessage(trimmedUsername);

    if (usernameValidationMessage) {
      Alert.alert(t("profile_change_username_title"), usernameValidationMessage);
      return;
    }

    if (trimmedUsername === resolvedUsername) {
      closeChangeUsernameDialog(trimmedUsername);
      return;
    }

    if (isUpdatingUsername) {
      return;
    }

    setIsUpdatingUsername(true);

    try {
      const nextUsername = await updateUsername(trimmedUsername);
      setUsernameOverride(nextUsername);
      closeChangeUsernameDialog(nextUsername);
      Alert.alert(
        t("profile_change_username_title"),
        t("profile_change_username_updated"),
        [
          {
            text: t("common_login_again"),
            onPress: () => {
              handleUnauthorized();
            },
          },
        ],
      );
    } catch (error) {
      Alert.alert(t("profile_change_username_failed"), getErrorMessage(error));
    } finally {
      setIsUpdatingUsername(false);
    }
  };

  const handleChangePasswordSubmit = async () => {
    const currentPassword = currentPasswordDraft;
    const newPassword = newPasswordDraft;
    const confirmedNewPassword = confirmedNewPasswordDraft;

    if (
      !currentPassword ||
      !newPassword ||
      !confirmedNewPassword
    ) {
      Alert.alert(
        t("profile_change_password_title"),
        t("profile_change_password_enter_all"),
      );
      return;
    }

    const passwordValidationMessage = getNewPasswordValidationMessage(newPassword);

    if (passwordValidationMessage) {
      Alert.alert(t("profile_change_password_title"), passwordValidationMessage);
      return;
    }

    if (newPassword !== confirmedNewPassword) {
      Alert.alert(
        t("profile_change_password_title"),
        t("profile_change_password_confirm_mismatch"),
      );
      return;
    }

    if (isUpdatingPassword) {
      return;
    }

    setIsUpdatingPassword(true);

    try {
      await updatePassword({
        confirmedNewPassword,
        newPassword,
        oldPassword: currentPassword,
      });
      closeChangePasswordDialog();
      Alert.alert(
        t("profile_change_password_title"),
        t("profile_change_password_updated"),
        [
          {
            text: t("common_login_again"),
            onPress: () => {
              handleUnauthorized();
            },
          },
        ],
      );
    } catch (error) {
      Alert.alert(t("profile_change_password_failed"), getErrorMessage(error));
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const handleChangeLanguageSubmit = () => {
    setLanguage(languageDraft);
    closeChangeLanguageDialog();
  };

  const handleSettingsFeatureUnavailable = (label: string) => {
    closeSettingsOptions();
    Alert.alert(label, t("profile_feature_unavailable"));
  };

  const handleLogout = async () => {
    if (isLoggingOut) {
      return;
    }

    closeHeaderMoreOptions();

    setIsLoggingOut(true);

    try {
      await signOut();
      handleUnauthorized();
    } catch (error) {
      Alert.alert(t("profile_logout_failed"), getErrorMessage(error));
    } finally {
      setIsLoggingOut(false);
    }
  };

  const handleToggleFollowProfile = async () => {
    if (
      isOwnProfile ||
      !resolvedUsername ||
      isFollowSubmitting ||
      isFriendshipSubmitting
    ) {
      return;
    }

    if (ignoreNextFollowPressRef.current) {
      ignoreNextFollowPressRef.current = false;
      return;
    }

    const previousIsFollowing = isFollowingOtherProfile;

    setIsFollowSubmitting(true);
    setOtherProfile((currentValue) =>
      currentValue
        ? {
            ...currentValue,
            followerNumber: Math.max(
              currentValue.followerNumber + (previousIsFollowing ? -1 : 1),
              0,
            ),
            isFollowing: !previousIsFollowing,
          }
        : currentValue,
    );

    try {
      if (previousIsFollowing) {
        await unfollowUser(resolvedUsername);
      } else {
        await followUser(resolvedUsername);
      }
    } catch (error) {
      setOtherProfile((currentValue) =>
        currentValue
          ? {
              ...currentValue,
              followerNumber: Math.max(
                currentValue.followerNumber + (previousIsFollowing ? 1 : -1),
                0,
              ),
              isFollowing: previousIsFollowing,
            }
          : currentValue,
      );
      Alert.alert(
        previousIsFollowing
          ? t("profile_follow_failed_unfollow")
          : t("profile_follow_failed_follow"),
        getErrorMessage(error),
      );
    } finally {
      setIsFollowSubmitting(false);
    }
  };

  const handleFollowButtonLongPress = () => {
    if (isOwnProfile || !resolvedUsername) {
      return;
    }

    ignoreNextFollowPressRef.current = true;
    openFriendshipActionPopover();
  };

  const handleFriendshipActionPress = async () => {
    if (
      isOwnProfile ||
      !resolvedUsername ||
      isFriendshipSubmitting ||
      isFollowSubmitting
    ) {
      return;
    }

    const previousStatus = friendshipStatus;
    const nextStatus: FriendshipStatus =
      previousStatus === "accepted"
        ? null
        : previousStatus === "pending_received"
          ? "accepted"
          : previousStatus === "pending_sent"
            ? null
            : "pending_sent";
    const friendCountDelta =
      previousStatus === "accepted"
        ? -1
        : previousStatus === "pending_received"
          ? 1
          : 0;

    closeFriendshipActionPopover();
    setIsFriendshipSubmitting(true);
    setOtherProfile((currentValue) =>
      currentValue
        ? {
            ...currentValue,
            friendNumber: Math.max(currentValue.friendNumber + friendCountDelta, 0),
            friendshipStatus: nextStatus,
          }
        : currentValue,
    );

    try {
      switch (previousStatus) {
        case "accepted":
          await unfriend(resolvedUsername);
          break;
        case "pending_received":
          await acceptFriendRequest(resolvedUsername);
          break;
        case "pending_sent":
          await revokeFriendRequest(resolvedUsername);
          break;
        default:
          await sendFriendRequest(resolvedUsername);
          break;
      }
    } catch (error) {
      setOtherProfile((currentValue) =>
        currentValue
          ? {
              ...currentValue,
              friendNumber: Math.max(
                currentValue.friendNumber - friendCountDelta,
                0,
              ),
              friendshipStatus: previousStatus,
            }
          : currentValue,
      );
      Alert.alert(
        "Không thể cập nhật trạng thái kết bạn",
        getErrorMessage(error),
      );
    } finally {
      setIsFriendshipSubmitting(false);
    }
  };

  const handleOtherProfileBlock = async () => {
    if (isOwnProfile || !resolvedUsername) {
      return;
    }

    closeHeaderMoreOptions();

    try {
      await blockUser(resolvedUsername);
      Alert.alert("Đã chặn người dùng", `Bạn đã chặn @${resolvedUsername}.`, [
        {
          text: "Đóng",
          onPress: onBack,
        },
      ]);
    } catch (error) {
      Alert.alert("Không thể chặn người dùng", getErrorMessage(error));
    }
  };

  const handleConfirmBlockOtherProfile = () => {
    if (isOwnProfile || !resolvedUsername) {
      return;
    }

    Alert.alert(
      "Chặn người dùng",
      `Bạn có chắc muốn chặn @${resolvedUsername} không?`,
      [
        {
          text: "Hủy",
          style: "cancel",
        },
        {
          text: "Chặn",
          style: "destructive",
          onPress: () => {
            void handleOtherProfileBlock();
          },
        },
      ],
    );
  };

  const handleCopyProfileLink = async () => {
    if (!profileLink) {
      Alert.alert(
        "Không thể sao chép liên kết",
        "Thiếu liên kết trang cá nhân.",
      );
      return;
    }

    try {
      await Clipboard.setStringAsync(profileLink);
      Alert.alert(
        "Đã sao chép liên kết",
        "Liên kết trang cá nhân đã được sao chép.",
      );
    } catch {
      Alert.alert("Không thể sao chép liên kết", "Vui lòng thử lại.");
    }
  };

  const listHeader = (
    <View>
      <View style={styles.coverSection}>
        <View style={styles.coverHero}>
          <View style={styles.coverArt}>
            {resolvedBackgroundImageUrl ? (
              <Image
                source={{ uri: resolvedBackgroundImageUrl }}
                style={styles.coverImage}
              />
            ) : null}
          </View>

          <View style={styles.heroRow}>
            <Pressable
              disabled={!hasCurrentStories || !onOpenStory}
              hitSlop={8}
              onPress={handleAvatarPress}
              style={({ pressed }) => [
                styles.avatarWrap,
                pressed && hasCurrentStories && styles.avatarWrapPressed,
              ]}
            >
              <View
                style={[
                  styles.profileAvatarOuter,
                  hasCurrentStories && styles.profileAvatarOuterActive,
                ]}
              >
                <View style={styles.profileAvatarInner}>
                  {resolvedAvatarUrl ? (
                    <Image
                      source={{ uri: resolvedAvatarUrl }}
                      style={styles.profileAvatarImage}
                    />
                  ) : (
                    <Text style={styles.profileAvatarInitials}>{initials}</Text>
                  )}
                </View>
              </View>
            </Pressable>

            <View style={styles.profileActionButtons}>
              {isOwnProfile ? (
                <>
                  <Pressable
                    onPress={onOpenFriends}
                    style={({ pressed }) => [
                      styles.friendsButton,
                      pressed && styles.friendsButtonPressed,
                    ]}
                  >
                    <Ionicons
                      color={COLORS.muted}
                      name="people-outline"
                      size={20}
                    />
                    {friendRequestCount > 0 ? (
                      <View style={styles.friendsButtonDot} />
                    ) : null}
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      onOpenEditProfile?.({
                        avatarUrl: resolvedAvatarUrl,
                        backgroundImageUrl: resolvedBackgroundImageUrl,
                        birthDate: formatBirthDateLabel(resolvedBirthDate),
                        displayName: resolvedDisplayName,
                        education: resolvedEducation,
                        selectedGender:
                          (mapGenderLabel(resolvedGender || "") as Gender) ||
                          ("Nam" as Gender),
                      });
                    }}
                    style={({ pressed }) => [
                      styles.editProfileButton,
                      pressed && styles.editProfileButtonPressed,
                    ]}
                  >
                    <Ionicons
                      color={COLORS.white}
                      name="create-outline"
                      size={14}
                    />
                    <Text style={styles.editProfileButtonText}>
                      {t("profile_edit")}
                    </Text>
                  </Pressable>
                </>
              ) : (
                <>
                  <Pressable
                    onPress={handleConfirmBlockOtherProfile}
                    style={({ pressed }) => [
                      styles.otherProfileQuickActionButton,
                      pressed && styles.friendsButtonPressed,
                    ]}
                  >
                    <Ionicons
                      color={COLORS.muted}
                      name="ban-outline"
                      size={18}
                    />
                  </Pressable>

                  <View ref={friendshipButtonRef}>
                    <Pressable
                      disabled={isFollowSubmitting || isFriendshipSubmitting}
                      delayLongPress={240}
                      onLongPress={handleFollowButtonLongPress}
                      onPress={() => {
                        void handleToggleFollowProfile();
                      }}
                      style={({ pressed }) => [
                        styles.followProfileButton,
                        pressed && styles.editProfileButtonPressed,
                      ]}
                    >
                      {isFollowSubmitting ? (
                        <ActivityIndicator color={COLORS.white} size="small" />
                      ) : (
                        <Text style={styles.followProfileButtonText}>
                          {isFollowingOtherProfile
                            ? t("profile_following")
                            : t("profile_follow")}
                        </Text>
                      )}
                    </Pressable>
                  </View>
                </>
              )}
            </View>
          </View>
        </View>

        <View style={styles.profileHeaderContent}>
          <Text style={styles.profileDisplayName}>{resolvedDisplayName}</Text>

          <View style={styles.statsRow}>
            <Pressable
              hitSlop={8}
              onPress={() => {
                onOpenFollowerList?.(displayedProfile.followerNumber);
              }}
              style={({ pressed }) => [
                styles.statItem,
                pressed && styles.statItemPressed,
              ]}
            >
              <Text style={styles.statValue}>
                {formatCompactCount(displayedProfile.followerNumber)}
              </Text>
              <Text style={styles.statLabel}>{t("profile_stats_followers")}</Text>
            </Pressable>
            <Pressable
              hitSlop={8}
              onPress={() => {
                onOpenFollowingList?.(displayedProfile.followingNumber);
              }}
              style={({ pressed }) => [
                styles.statItem,
                pressed && styles.statItemPressed,
              ]}
            >
              <Text style={styles.statValue}>
                {formatCompactCount(displayedProfile.followingNumber)}
              </Text>
              <Text style={styles.statLabel}>{t("profile_stats_following")}</Text>
            </Pressable>
            <Pressable
              hitSlop={8}
              onPress={() => {
                onOpenFriendList?.(displayedProfile.friendNumber);
              }}
              style={({ pressed }) => [
                styles.statItem,
                pressed && styles.statItemPressed,
              ]}
            >
              <Text style={styles.statValue}>
                {formatCompactCount(displayedProfile.friendNumber)}
              </Text>
              <Text style={styles.statLabel}>{t("profile_stats_friends")}</Text>
            </Pressable>
          </View>
        </View>
      </View>

      {!isOwnProfile && mutualFriendNumber > 0 && mutualFriendPreview.length > 0 ? (
        <View style={styles.mutualFriendsCard}>
          <View style={styles.mutualFriendsStack}>
            {mutualFriendPreview.map((friend, index) => {
              const friendName = friend.displayName?.trim() || friend.username;

              return (
                <View
                  key={friend.username}
                  style={[
                    styles.mutualFriendAvatar,
                    index > 0 && styles.mutualFriendAvatarOffset,
                  ]}
                >
                  {friend.avatarUrl ? (
                    <Image
                      source={{ uri: friend.avatarUrl }}
                      style={styles.mutualFriendAvatarImage}
                    />
                  ) : (
                    <Text style={styles.mutualFriendInitials}>
                      {getInitials(friendName)}
                    </Text>
                  )}
                </View>
              );
            })}
          </View>
          <Text style={styles.mutualFriendsText}>
            <Text style={styles.mutualFriendsValue}>
              {firstMutualFriendName
                ? t("profile_mutual_friends_with_name", {
                    count: mutualFriendNumber,
                    name: firstMutualFriendName,
                  })
                : t("profile_mutual_friends_base", {
                    count: mutualFriendNumber,
                  })}
            </Text>
          </Text>
        </View>
      ) : null}

      <View style={styles.infoSection}>
        {localizedInfoRows.map((item) => (
          <InfoRow
            key={item.label}
            icon={item.icon}
            label={item.label}
            value={item.value}
          />
        ))}
      </View>

      {isLoadingPinnedStories || railStories.length > 0 ? (
        <>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionEyebrow}>{t("profile_section_featured")}</Text>
          </View>

          {isLoadingPinnedStories ? (
            <View style={styles.storyState}>
              <ActivityIndicator color={COLORS.primary} size="small" />
            </View>
          ) : (
            <StoriesRail
              dedupeByUser={false}
              showCreateItem={false}
              stories={railStories}
              style={styles.storyRail}
            />
          )}
        </>
      ) : null}

      <View style={styles.postsHeader}>
        <Text style={styles.postsTitle}>
          {isOwnProfile && contentMode === "saved"
            ? t("profile_section_saved_posts")
            : t("profile_section_all_posts")}
        </Text>
        {isOwnProfile ? (
          <SavedPostsButton
            active={contentMode === "saved"}
            label={t("profile_saved_button")}
            onPress={() => {
              setContentMode((currentMode) =>
                currentMode === "saved" ? "timeline" : "saved",
              );
            }}
          />
        ) : null}
      </View>
    </View>
  );

  const listEmpty = (
    <View style={styles.emptyState}>
      {isLoading ? (
        <ActivityIndicator color={COLORS.primary} size="small" />
      ) : (
        <Text style={styles.emptyStateText}>
          {loadError ??
            (isOwnProfile && contentMode === "saved"
              ? t("profile_empty_saved_posts")
              : t("profile_empty_no_content"))}
        </Text>
      )}
    </View>
  );

  const listFooter = isLoadingMore ? (
    <View style={styles.footerState}>
      <ActivityIndicator color={COLORS.primary} size="small" />
    </View>
  ) : loadMoreError ? (
    <View style={styles.footerState}>
      <Text style={styles.footerStateText}>{loadMoreError}</Text>
    </View>
  ) : null;

  return (
    <View style={styles.mainScreen}>
      <View style={styles.header}>
        {isOwnProfile ? (
          <Pressable
            ref={settingsButtonRef}
            hitSlop={8}
            onPress={openSettingsOptions}
            style={({ pressed }) => [
              styles.headerIconButton,
              pressed && styles.headerIconButtonPressed,
            ]}
          >
            <Ionicons color={COLORS.white} name="settings-outline" size={20} />
          </Pressable>
        ) : (
          <BackButton onPress={onBack} />
        )}

        <Text numberOfLines={1} style={styles.headerTitle}>
          {profileHandle}
        </Text>

        {isOwnProfile ? (
          <Pressable
            ref={headerMoreButtonRef}
            hitSlop={8}
            onPress={openHeaderMoreOptions}
            style={({ pressed }) => [
              styles.headerIconButton,
              pressed && styles.headerIconButtonPressed,
            ]}
          >
            <Ionicons
              color={COLORS.white}
              name="ellipsis-horizontal"
              size={20}
            />
          </Pressable>
        ) : (
          <Pressable
            hitSlop={8}
            onPress={() => {
              void handleCopyProfileLink();
            }}
            style={({ pressed }) => [
              styles.headerIconButton,
              pressed && styles.headerIconButtonPressed,
            ]}
          >
            <Ionicons color={COLORS.white} name="link-outline" size={20} />
          </Pressable>
        )}
      </View>

      <ContentFeedList
        ListEmptyComponent={listEmpty}
        ListFooterComponent={listFooter}
        ListHeaderComponent={listHeader}
        bounces={false}
        contentContainerStyle={[
          styles.feedContent,
          feedEntries.length === 0 && styles.feedContentEmpty,
        ]}
        entries={feedEntries}
        scrollEnabled={isFeedScrollEnabled}
        showPinnedBadge
        showsVerticalScrollIndicator={false}
        viewabilityConfig={viewabilityConfigRef.current}
        visibleEntryIds={visibleFeedEntryIds}
        onArticleMorePress={(entry, anchor) => {
          openMoreOptions(
            entry.article.id,
            entry.article.isOwner,
            "article",
            anchor,
            entry.article.author.username,
            entry.article.text,
            Boolean(entry.article.isPinned),
            entry.article.id,
          );
        }}
        onAuthorPress={(author) => {
          void handleAuthorPress(author.username);
        }}
        onCommentPress={
          onOpenDetailPost
            ? (entry) => {
                onOpenDetailPost(entry.article);
              }
            : undefined
        }
        onMediaPress={
          onOpenMediaViewer
            ? (entry, mediaIndex) => {
                onOpenMediaViewer({
                  author: entry.article.author,
                  createdAt: entry.article.createdAt,
                  initialIndex: mediaIndex,
                  mediaFiles: entry.article.mediaFiles,
                  updatedAt: entry.article.updatedAt,
                });
              }
            : undefined
        }
        onEndReached={() => {
          void loadMoreFeed();
        }}
        onEntryPickerVisibilityChange={(visible) => {
          setFeedScrollEnabled(!visible);
        }}
        onEntryReactionPress={(entry) => {
          void handleReactionTap(entry.article.id);
        }}
        onEntryReactionSelect={(entry, reaction) => {
          void handleReactionSelect(entry.article.id, reaction);
        }}
        onEntrySavePress={(entry) => {
          void handleSavePress(entry.article.id);
        }}
        onEntrySharePress={(entry) => {
          void handleSharePress(entry.article.id);
        }}
        onShareEntryMorePress={(entry, anchor) => {
          openMoreOptions(
            entry.shareId,
            viewerUsername === entry.sharer.username,
            "share",
            anchor,
            entry.sharer.username,
            entry.shareMessage,
            false,
            entry.article.id,
          );
        }}
        onViewableItemsChanged={onViewableItemsChangedRef.current}
      />

      <BottomNav
        active="profile"
        onCreatePress={onCreatePress}
        onHomePress={onHomePress}
        onNotificationPress={onNotificationPress}
        onProfilePress={() => undefined}
        onReelPress={onReelPress}
        unreadNotificationCount={unreadNotificationCount}
      />

      <Modal
        animationType="fade"
        onRequestClose={closeMoreOptions}
        transparent
        visible={Boolean(activeMoreOption)}
      >
        <View style={styles.moreOptionOverlay}>
          <Pressable
            onPress={closeMoreOptions}
            style={styles.moreOptionBackdrop}
          />
          {activeMoreOption ? (
            <MoreOptionPopover
              isOwner={activeMoreOption.isOwner}
              onBlockPress={() => {
                void handleMoreOptionBlock();
              }}
              onDeletePress={() => {
                void handleMoreOptionDelete();
              }}
              onEditPress={handleMoreOptionEdit}
              onPinPress={() => {
                void handleMoreOptionPin();
              }}
              onReportPress={handleMoreOptionReport}
              pinLabel={
                activeMoreOption.isPinned
                  ? "Hủy ghim bài viết"
                  : "Ghim bài viết"
              }
              showPinAction={activeMoreOption.target === "article"}
              style={getMoreOptionPopoverStyle()}
            />
          ) : null}
        </View>
      </Modal>

      <Modal
        animationType="slide"
        onRequestClose={closeSharePopup}
        transparent
        visible={Boolean(activeShareTarget)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.sharePopupOverlay}
        >
          <Pressable
            onPress={closeSharePopup}
            style={styles.sharePopupBackdrop}
          />
          {activeShareTarget ? (
            <SharePopup
              isSubmitting={isShareSubmitting}
              message={shareMessage}
              onChangeMessage={setShareMessage}
              onSharePress={() => {
                void submitShare();
              }}
              style={styles.sharePopupSheet}
              user={{
                avatarUrl: sharePopupAvatarUrl,
                displayName: sharePopupDisplayName,
              }}
            />
          ) : null}
        </KeyboardAvoidingView>
      </Modal>

      <Modal
        animationType="fade"
        onRequestClose={closeSettingsOptions}
        transparent
        visible={Boolean(settingsAnchor)}
      >
        <View style={styles.moreOptionOverlay}>
          <Pressable
            onPress={closeSettingsOptions}
            style={styles.moreOptionBackdrop}
          />
          {isOwnProfile && settingsAnchor ? (
            <ProfileSettingsPopover
              onChangeLanguagePress={() => {
                openChangeLanguageDialog();
              }}
              onChangeThemePress={() => {
                handleSettingsFeatureUnavailable(
                  t("profile_settings_change_theme"),
                );
              }}
              style={getSettingsPopoverStyle()}
            />
          ) : null}
        </View>
      </Modal>

      <Modal
        animationType="fade"
        onRequestClose={() => {
          closeChangeLanguageDialog();
        }}
        transparent
        visible={isChangeLanguageVisible}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.changeUsernameOverlay}
        >
          <Pressable
            onPress={() => {
              closeChangeLanguageDialog();
            }}
            style={styles.changeUsernameBackdrop}
          />
          <View style={styles.changeUsernameDialogWrap}>
            <ChangeLanguageDialog
              value={languageDraft}
              onCancelPress={() => {
                closeChangeLanguageDialog();
              }}
              onChangeLanguage={setLanguageDraft}
              onSavePress={handleChangeLanguageSubmit}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal
        animationType="fade"
        onRequestClose={closeHeaderMoreOptions}
        transparent
        visible={Boolean(headerMoreAnchor)}
      >
        <View style={styles.moreOptionOverlay}>
          <Pressable
            onPress={closeHeaderMoreOptions}
            style={styles.moreOptionBackdrop}
          />
          {headerMoreAnchor ? (
            isOwnProfile ? (
              <ProfileHeaderPopover
                onBlockedListPress={() => {
                  closeHeaderMoreOptions();
                  onOpenBlockedList?.();
                }}
                onChangePasswordPress={() => {
                  openChangePasswordDialog();
                }}
                onChangeUsernamePress={() => {
                  openChangeUsernameDialog();
                }}
                onLogoutPress={handleLogout}
                style={getHeaderMoreOptionPopoverStyle()}
              />
            ) : (
              <MoreOptionPopover
                isOwner={false}
                onBlockPress={() => {
                  void handleOtherProfileBlock();
                }}
                onReportPress={() => {
                  closeHeaderMoreOptions();
                  Alert.alert(
                    t("profile_block_report"),
                    t("profile_feature_unavailable"),
                  );
                }}
                style={getHeaderMoreOptionPopoverStyle()}
              />
            )
          ) : null}
        </View>
      </Modal>

      <Modal
        animationType="fade"
        onRequestClose={() => {
          closeChangePasswordDialog();
        }}
        transparent
        visible={isChangePasswordVisible}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.changeUsernameOverlay}
        >
          <Pressable
            onPress={() => {
              closeChangePasswordDialog();
            }}
            style={styles.changeUsernameBackdrop}
          />
          <View style={styles.changeUsernameDialogWrap}>
            <ChangePasswordDialog
              confirmedNewPassword={confirmedNewPasswordDraft}
              currentPassword={currentPasswordDraft}
              isSubmitting={isUpdatingPassword}
              newPassword={newPasswordDraft}
              onCancelPress={() => {
                closeChangePasswordDialog();
              }}
              onChangeConfirmedNewPassword={setConfirmedNewPasswordDraft}
              onChangeCurrentPassword={setCurrentPasswordDraft}
              onChangeNewPassword={setNewPasswordDraft}
              onSavePress={() => {
                void handleChangePasswordSubmit();
              }}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal
        animationType="fade"
        onRequestClose={() => {
          closeChangeUsernameDialog();
        }}
        transparent
        visible={isChangeUsernameVisible}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.changeUsernameOverlay}
        >
          <Pressable
            onPress={() => {
              closeChangeUsernameDialog();
            }}
            style={styles.changeUsernameBackdrop}
          />
          <View style={styles.changeUsernameDialogWrap}>
            <ChangeUsernameDialog
              isSubmitting={isUpdatingUsername}
              username={usernameDraft}
              onCancelPress={() => {
                closeChangeUsernameDialog();
              }}
              onChangeUsername={setUsernameDraft}
              onSavePress={() => {
                void handleChangeUsernameSubmit();
              }}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal
        animationType="fade"
        onRequestClose={closeFriendshipActionPopover}
        transparent
        visible={Boolean(friendshipActionAnchor)}
      >
        <View style={styles.moreOptionOverlay}>
          <Pressable
            onPress={closeFriendshipActionPopover}
            style={styles.moreOptionBackdrop}
          />
          {friendshipActionAnchor ? (
            <ProfileFriendshipPopover
              actionLabel={friendshipActionConfig.label}
              disabled={isFriendshipSubmitting}
              onPress={() => {
                void handleFriendshipActionPress();
              }}
              style={getFriendshipActionPopoverStyle()}
              tone={friendshipActionConfig.tone}
            />
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  mainScreen: {
    flex: 1,
    backgroundColor: COLORS.screen,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: COLORS.border,
  },
  header: {
    minHeight: 73,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 17,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.screen,
  },
  headerIconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  headerIconButtonPressed: {
    opacity: 0.72,
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    color: COLORS.white,
    fontSize: 17,
    fontWeight: "700",
    marginHorizontal: 12,
  },
  feedContent: {
    paddingBottom: 128,
  },
  feedContentEmpty: {
    flexGrow: 1,
  },
  coverSection: {
    marginBottom: 16,
  },
  coverHero: {
    marginBottom: 12,
  },
  coverArt: {
    height: 176,
    backgroundColor: "#04111E",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  coverImage: {
    ...StyleSheet.absoluteFillObject,
  },
  heroRow: {
    marginTop: -50,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  avatarWrap: {
    width: 120,
    height: 120,
  },
  avatarWrapPressed: {
    opacity: 0.92,
  },
  profileAvatarOuter: {
    width: 120,
    height: 120,
    borderRadius: 60,
    padding: 4,
    backgroundColor: COLORS.border,
    borderWidth: 3,
    borderColor: COLORS.screen,
  },
  profileAvatarOuterActive: {
    backgroundColor: COLORS.primary,
    borderColor: "#93C5FD",
    shadowColor: COLORS.primary,
    shadowOffset: {
      width: 0,
      height: 0,
    },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
  },
  profileAvatarInner: {
    flex: 1,
    borderRadius: 999,
    backgroundColor: "#3E96B6",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  profileAvatarImage: {
    width: "100%",
    height: "100%",
  },
  profileAvatarInitials: {
    color: COLORS.page,
    fontSize: 30,
    fontWeight: "800",
  },
  profileHeaderContent: {
    paddingHorizontal: 16,
    gap: 12,
  },
  profileActionButtons: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 8,
  },
  profileDisplayName: {
    color: COLORS.white,
    fontSize: 28,
    fontWeight: "700",
    marginTop: 0,
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  statItem: {
    flex: 1,
  },
  statItemPressed: {
    opacity: 0.8,
  },
  statValue: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "700",
  },
  statLabel: {
    marginTop: 2,
    color: COLORS.subtle,
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  friendsButton: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 999,
    position: "relative",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  friendsButtonPressed: {
    opacity: 0.8,
  },
  otherProfileQuickActionButton: {
    width: 40,
    height: 40,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#161E2C",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  friendsButtonDot: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 999,
    backgroundColor: "#EF4444",
  },
  editProfileButton: {
    minHeight: 34,
    paddingHorizontal: 14,
    borderRadius: 999,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.primary,
  },
  editProfileButtonPressed: {
    opacity: 0.82,
  },
  editProfileButtonText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "700",
  },
  followProfileButton: {
    minHeight: 40,
    minWidth: 118,
    paddingHorizontal: 24,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primary,
    shadowColor: COLORS.primary,
    shadowOffset: {
      width: 0,
      height: 0,
    },
    shadowOpacity: 0.35,
    shadowRadius: 15,
    elevation: 8,
  },
  followProfileButtonText: {
    color: COLORS.white,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "700",
  },
  mutualFriendsCard: {
    marginHorizontal: 16,
    marginBottom: 16,
    paddingHorizontal: 13,
    paddingVertical: 13,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: "rgba(22,30,44,0.5)",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  mutualFriendsStack: {
    flexDirection: "row",
    paddingRight: 8,
  },
  mutualFriendAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginRight: -10,
    borderWidth: 2,
    borderColor: COLORS.screenAlt,
    backgroundColor: "#1B2331",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  mutualFriendAvatarPrimary: {
    marginRight: -10,
  },
  mutualFriendAvatarOffset: {
    marginRight: -10,
  },
  mutualFriendAvatarImage: {
    width: "100%",
    height: "100%",
  },
  mutualFriendInitials: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: "700",
  },
  mutualFriendCountText: {
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: "700",
  },
  mutualFriendsText: {
    flex: 1,
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 16,
  },
  mutualFriendsValue: {
    color: COLORS.white,
    fontWeight: "700",
  },
  infoSection: {
    marginHorizontal: 16,
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.screenAlt,
    gap: 14,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  infoText: {
    color: COLORS.white,
    fontSize: 14,
    lineHeight: 20,
  },
  infoValue: {
    fontWeight: "600",
  },
  sectionHeader: {
    marginTop: 18,
    marginBottom: 8,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionEyebrow: {
    color: COLORS.subtle,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.1,
    textTransform: "uppercase",
  },
  sectionLink: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: "700",
  },
  linkPressed: {
    opacity: 0.72,
  },
  storyRail: {
    marginTop: 4,
  },
  storyState: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 72,
    paddingHorizontal: 16,
  },
  storyStateText: {
    color: COLORS.subtle,
    fontSize: 13,
    textAlign: "center",
  },
  postsHeader: {
    marginTop: 18,
    paddingHorizontal: 16,
    marginBottom: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  postsTitle: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: "700",
    lineHeight: 28,
  },
  emptyState: {
    paddingHorizontal: 24,
    paddingTop: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyStateText: {
    color: COLORS.subtle,
    fontSize: 14,
    textAlign: "center",
  },
  footerState: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingTop: 8,
  },
  footerStateText: {
    color: COLORS.subtle,
    fontSize: 13,
    textAlign: "center",
  },
  moreOptionOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.18)",
  },
  moreOptionBackdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  moreOptionPopover: {
    position: "absolute",
  },
  settingsPopover: {
    position: "absolute",
  },
  headerMoreOptionPopover: {
    position: "absolute",
  },
  friendshipActionPopover: {
    position: "absolute",
  },
  changeUsernameOverlay: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    backgroundColor: "rgba(0, 0, 0, 0.34)",
  },
  changeUsernameBackdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  changeUsernameDialogWrap: {
    width: "100%",
    maxWidth: 360,
    alignSelf: "center",
  },
  sharePopupOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0, 0, 0, 0.28)",
  },
  sharePopupBackdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  sharePopupSheet: {
    marginTop: "auto",
  },
});
