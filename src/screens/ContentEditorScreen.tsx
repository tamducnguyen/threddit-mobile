import { Ionicons } from "@expo/vector-icons";
import { ResizeMode, Video } from "expo-av";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useMemo, useRef, useState } from "react";
import EmojiSelector, { Categories } from "react-native-emoji-selector";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { searchFriends, type SearchFriendsResult } from "../api/friendship";
import { useAppLanguage } from "../i18n";
import { getCurrentProfile, type CurrentProfile } from "../api/profile";
import type { ArticleMediaFile, ArticleUser } from "../components";
import { COLORS, TITLE_FONT } from "../theme";

export type EditorLocalMediaFile = {
  assetUri: string;
  fileName?: string | null;
  height?: number;
  mimeType?: string | null;
  sortOrder: number;
  type: string;
  url: string;
  width?: number;
};

export type ContentEditorSubmitPayload = {
  localMediaFiles: EditorLocalMediaFile[];
  remoteMediaFiles: ArticleMediaFile[];
  mentionedUsers: string[];
  text: string;
};

type ContentEditorScreenProps = {
  initialMediaFiles?: ArticleMediaFile[];
  initialMentionedUsers?: ArticleUser[];
  initialText?: string | null;
  maxMediaFiles?: number;
  onBack: () => void;
  onSuccess?: () => void;
  onSubmit: (payload: ContentEditorSubmitPayload) => Promise<void>;
  submitAlertTitle: string;
  title: string;
};

type MentionFriendItem = SearchFriendsResult["friendList"][number];

type EditorPreviewMediaFile = ArticleMediaFile & {
  assetUri?: string;
  fileName?: string | null;
  height?: number;
  isLocal: boolean;
  mimeType?: string | null;
  width?: number;
};

type ActivePanel = "emoji" | "mentions" | null;

function getInitials(value: string) {
  return value
    .split(/[_\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function formatUsername(username: string) {
  return username.startsWith("@") ? username : `@${username}`;
}

function isImageMedia(type: string) {
  return type.toLowerCase().startsWith("image");
}

function isVideoMedia(type: string) {
  return type.toLowerCase().startsWith("video");
}

function normalizeLocalMediaType(asset: ImagePicker.ImagePickerAsset) {
  if (asset.mimeType?.trim()) {
    return asset.mimeType.trim().toLowerCase();
  }

  if (asset.type?.trim()) {
    return asset.type.trim().toLowerCase();
  }

  return "image";
}

function dedupeMentionResults(items: MentionFriendItem[]) {
  const seenUsernames = new Set<string>();

  return items.filter((item) => {
    const usernameKey = toMentionUser(item).username.trim().toLowerCase();

    if (seenUsernames.has(usernameKey)) {
      return false;
    }

    seenUsernames.add(usernameKey);
    return true;
  });
}

function toMentionUser(item: MentionFriendItem): ArticleUser {
  return {
    avatarUrl: typeof item.avatarUrl === "string" ? item.avatarUrl : "",
    displayName: typeof item.displayName === "string" ? item.displayName : "",
    username: typeof item.username === "string" ? item.username : "",
  };
}

function UserAvatar({
  avatarUrl,
  displayName,
  size,
}: {
  avatarUrl?: string;
  displayName: string;
  size: number;
}) {
  return (
    <View
      style={[
        styles.avatarBorder,
        { borderRadius: size / 2, height: size, width: size },
      ]}
    >
      {avatarUrl ? (
        <Image
          source={{ uri: avatarUrl }}
          style={{
            borderRadius: (size - 2) / 2,
            height: size - 2,
            width: size - 2,
          }}
        />
      ) : (
        <View
          style={[
            styles.avatarFallback,
            {
              borderRadius: (size - 2) / 2,
              height: size - 2,
              width: size - 2,
            },
          ]}
        >
          <Text style={styles.avatarFallbackText}>
            {getInitials(displayName) || "ME"}
          </Text>
        </View>
      )}
    </View>
  );
}

function MentionChip({
  onRemovePress,
  user,
}: {
  onRemovePress: () => void;
  user: ArticleUser;
}) {
  return (
    <View style={styles.mentionChip}>
      <UserAvatar
        avatarUrl={user.avatarUrl}
        displayName={user.displayName || user.username}
        size={16}
      />
      <Text numberOfLines={1} style={styles.mentionText}>
        {formatUsername(user.username)}
      </Text>

      <Pressable
        hitSlop={8}
        onPress={onRemovePress}
        style={({ pressed }) => [
          styles.mentionRemoveButton,
          pressed && styles.mentionRemoveButtonPressed,
        ]}
      >
        <Ionicons color={COLORS.subtle} name="close" size={12} />
      </Pressable>
    </View>
  );
}

function MentionSuggestionRow({
  isSelected,
  onPress,
  user,
}: {
  isSelected: boolean;
  onPress: () => void;
  user: ArticleUser;
}) {
  return (
    <Pressable
      disabled={isSelected}
      onPress={onPress}
      style={({ pressed }) => [
        styles.mentionSuggestionRow,
        isSelected && styles.mentionSuggestionRowSelected,
        pressed && !isSelected && styles.mentionSuggestionRowPressed,
      ]}
    >
      <UserAvatar
        avatarUrl={user.avatarUrl}
        displayName={user.displayName || user.username}
        size={36}
      />

      <View style={styles.mentionSuggestionMeta}>
        <Text numberOfLines={1} style={styles.mentionSuggestionName}>
          {user.displayName}
        </Text>
        <Text numberOfLines={1} style={styles.mentionSuggestionUsername}>
          {formatUsername(user.username)}
        </Text>
      </View>

      {isSelected ? (
        <Ionicons color={COLORS.primary} name="checkmark-circle" size={18} />
      ) : null}
    </Pressable>
  );
}

function MediaPreview({
  mediaFile,
  onRemovePress,
}: {
  mediaFile: EditorPreviewMediaFile;
  onRemovePress: () => void;
}) {
  const { t } = useAppLanguage();
  const fallbackAspectRatio = isImageMedia(mediaFile.type)
    ? 1
    : isVideoMedia(mediaFile.type)
      ? 16 / 9
      : 1.8;
  const [aspectRatio, setAspectRatio] = useState(() => {
    if (
      typeof mediaFile.width === "number" &&
      mediaFile.width > 0 &&
      typeof mediaFile.height === "number" &&
      mediaFile.height > 0
    ) {
      return mediaFile.width / mediaFile.height;
    }

    return fallbackAspectRatio;
  });

  useEffect(() => {
    if (
      typeof mediaFile.width === "number" &&
      mediaFile.width > 0 &&
      typeof mediaFile.height === "number" &&
      mediaFile.height > 0
    ) {
      setAspectRatio(mediaFile.width / mediaFile.height);
      return;
    }

    if (!isImageMedia(mediaFile.type)) {
      setAspectRatio(fallbackAspectRatio);
      return;
    }

    let isCancelled = false;

    Image.getSize(
      mediaFile.url,
      (width, height) => {
        if (!isCancelled && width > 0 && height > 0) {
          setAspectRatio(width / height);
        }
      },
      () => {
        if (!isCancelled) {
          setAspectRatio(fallbackAspectRatio);
        }
      },
    );

    return () => {
      isCancelled = true;
    };
  }, [
    fallbackAspectRatio,
    mediaFile.height,
    mediaFile.type,
    mediaFile.url,
    mediaFile.width,
  ]);

  return (
    <View style={[styles.mediaCard, { aspectRatio }]}>
      {isImageMedia(mediaFile.type) ? (
        <Image source={{ uri: mediaFile.url }} style={styles.mediaImage} />
      ) : isVideoMedia(mediaFile.type) ? (
        <Video
          isLooping
          isMuted
          resizeMode={ResizeMode.COVER}
          shouldPlay
          source={{ uri: mediaFile.url }}
          style={styles.mediaVideo}
          useNativeControls={false}
        />
      ) : (
        <View style={styles.mediaFallback}>
          <Ionicons
            color={COLORS.primary}
            name={isVideoMedia(mediaFile.type) ? "videocam" : "musical-notes"}
            size={32}
          />
          <Text style={styles.mediaFallbackText}>
            {isVideoMedia(mediaFile.type)
              ? t("common_video")
              : t("common_audio")}
          </Text>
        </View>
      )}

      <Pressable
        hitSlop={8}
        onPress={onRemovePress}
        style={({ pressed }) => [
          styles.mediaRemoveButton,
          pressed && styles.mediaRemoveButtonPressed,
        ]}
      >
        <Ionicons color={COLORS.white} name="close" size={16} />
      </Pressable>
    </View>
  );
}

function ToolbarButton({
  active = false,
  icon,
  onPress,
}: {
  active?: boolean;
  icon: "at-outline" | "happy-outline" | "camera-outline" | "image-outline";
  onPress: () => void;
}) {
  return (
    <Pressable
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [
        styles.toolbarButton,
        active && styles.toolbarButtonActive,
        pressed && styles.toolbarButtonPressed,
      ]}
    >
      <Ionicons
        color={active ? COLORS.primary : COLORS.muted}
        name={icon}
        size={23}
      />
    </Pressable>
  );
}

function ContentHandleToolbar({
  activePanel,
  canSubmit,
  isSubmitting,
  onOpenCamera,
  onOpenEmoji,
  onOpenGallery,
  onOpenMentions,
  onSubmit,
}: {
  activePanel: ActivePanel;
  canSubmit: boolean;
  isSubmitting: boolean;
  onOpenCamera: () => void;
  onOpenEmoji: () => void;
  onOpenGallery: () => void;
  onOpenMentions: () => void;
  onSubmit: () => void;
}) {
  return (
    <View style={[styles.toolbar]}>
      <View style={styles.toolbarInner}>
        <ToolbarButton
          active={activePanel === "mentions"}
          icon="at-outline"
          onPress={onOpenMentions}
        />
        <ToolbarButton
          active={activePanel === "emoji"}
          icon="happy-outline"
          onPress={onOpenEmoji}
        />
        <ToolbarButton icon="camera-outline" onPress={onOpenCamera} />
        <ToolbarButton icon="image-outline" onPress={onOpenGallery} />

        <View style={styles.sendSlot}>
          <Pressable
            disabled={!canSubmit || isSubmitting}
            hitSlop={8}
            onPress={onSubmit}
            style={({ pressed }) => [
              styles.sendFab,
              (!canSubmit || isSubmitting) && styles.sendFabDisabled,
              pressed && canSubmit && !isSubmitting && styles.sendFabPressed,
            ]}
          >
            {isSubmitting ? (
              <ActivityIndicator color={COLORS.white} size="small" />
            ) : (
              <Ionicons color={COLORS.white} name="paper-plane" size={30} />
            )}
          </Pressable>
        </View>
      </View>
    </View>
  );
}

export function ContentEditorScreen({
  initialMediaFiles = [],
  initialMentionedUsers = [],
  initialText = "",
  maxMediaFiles,
  onBack,
  onSuccess,
  onSubmit,
  submitAlertTitle,
  title,
}: ContentEditorScreenProps) {
  const { t } = useAppLanguage();
  const [activePanel, setActivePanel] = useState<ActivePanel>(null);
  const [currentProfile, setCurrentProfile] = useState<CurrentProfile | null>(
    null,
  );
  const [isMentionLoading, setIsMentionLoading] = useState(false);
  const [isLoadingMoreMentions, setIsLoadingMoreMentions] = useState(false);
  const [isProfileLoading, setIsProfileLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [localMediaFiles, setLocalMediaFiles] = useState<
    EditorLocalMediaFile[]
  >([]);
  const [remoteMediaFiles, setRemoteMediaFiles] =
    useState<ArticleMediaFile[]>(initialMediaFiles);
  const [mentionedUsers, setMentionedUsers] = useState<ArticleUser[]>(
    initialMentionedUsers,
  );
  const isLoadingMoreMentionsRef = useRef(false);
  const [mentionError, setMentionError] = useState<string | null>(null);
  const [mentionCursor, setMentionCursor] = useState<string | null>(null);
  const [mentionQuery, setMentionQuery] = useState("");
  const [mentionResults, setMentionResults] = useState<MentionFriendItem[]>([]);
  const [text, setText] = useState<string>(initialText ?? "");

  useEffect(() => {
    let isCancelled = false;

    const loadProfile = async () => {
      try {
        const profile = await getCurrentProfile();

        if (!isCancelled) {
          setCurrentProfile(profile);
        }
      } catch {
        if (!isCancelled) {
          setCurrentProfile(null);
        }
      } finally {
        if (!isCancelled) {
          setIsProfileLoading(false);
        }
      }
    };

    void loadProfile();

    return () => {
      isCancelled = true;
    };
  }, []);

  useEffect(() => {
    if (activePanel !== "mentions") {
      return;
    }

    let isCancelled = false;
    const timeoutId = setTimeout(() => {
      const loadMentionSuggestions = async () => {
        try {
          setIsMentionLoading(true);
          setIsLoadingMoreMentions(false);
          isLoadingMoreMentionsRef.current = false;
          setMentionError(null);

          const result = await searchFriends({ key: mentionQuery });

          if (!isCancelled) {
            setMentionCursor(result.cursor);
            setMentionResults(dedupeMentionResults(result.friendList));
          }
        } catch (error) {
          if (!isCancelled) {
            setMentionCursor(null);
            setMentionResults([]);
            setMentionError(
              error instanceof Error
                ? error.message
                : t("common_retry_message"),
            );
          }
        } finally {
          if (!isCancelled) {
            setIsMentionLoading(false);
          }
        }
      };

      void loadMentionSuggestions();
    }, 500);

    return () => {
      isCancelled = true;
      clearTimeout(timeoutId);
    };
  }, [activePanel, mentionQuery]);

  const previewMediaFiles = useMemo<EditorPreviewMediaFile[]>(
    () =>
      [
        ...remoteMediaFiles.map((mediaFile) => ({
          ...mediaFile,
          isLocal: false,
        })),
        ...localMediaFiles.map((mediaFile, index) => ({
          id: Number(`900000${index + 1}`),
          isLocal: true,
          height: mediaFile.height,
          sortOrder: mediaFile.sortOrder,
          type: mediaFile.type,
          url: mediaFile.url,
          assetUri: mediaFile.assetUri,
          fileName: mediaFile.fileName,
          mimeType: mediaFile.mimeType,
          width: mediaFile.width,
        })),
      ].sort((left, right) => left.sortOrder - right.sortOrder),
    [localMediaFiles, remoteMediaFiles],
  );
  const mediaLimit =
    typeof maxMediaFiles === "number" && maxMediaFiles > 0
      ? maxMediaFiles
      : Number.POSITIVE_INFINITY;
  const remainingMediaSlots = Math.max(
    mediaLimit - (remoteMediaFiles.length + localMediaFiles.length),
    0,
  );

  const canSubmit = text.trim().length > 0 || previewMediaFiles.length > 0;
  const displayName = currentProfile?.displayName?.trim() ?? "";

  const loadMoreMentionResults = async () => {
    if (
      activePanel !== "mentions" ||
      isMentionLoading ||
      isLoadingMoreMentionsRef.current ||
      !mentionCursor
    ) {
      return;
    }

    isLoadingMoreMentionsRef.current = true;
    setIsLoadingMoreMentions(true);

    try {
      const result = await searchFriends({
        cursor: mentionCursor,
        key: mentionQuery,
      });

      setMentionCursor(result.cursor);
      setMentionResults((currentResults) =>
        dedupeMentionResults([...currentResults, ...result.friendList]),
      );
    } catch (error) {
      setMentionError(
        error instanceof Error
          ? error.message
          : t("common_retry_message"),
      );
    } finally {
      isLoadingMoreMentionsRef.current = false;
      setIsLoadingMoreMentions(false);
    }
  };

  const appendPickedMediaFiles = (assets: ImagePicker.ImagePickerAsset[]) => {
    if (remainingMediaSlots <= 0) {
      Alert.alert(
        t("editor_max_media_title"),
        t("editor_max_media_limit_body", {
          count: Number.isFinite(mediaLimit) ? mediaLimit : 0,
        }),
      );
      return;
    }

    setLocalMediaFiles((currentFiles) => {
      const maxSortOrder = [...remoteMediaFiles, ...currentFiles].reduce(
        (largest, mediaFile) => Math.max(largest, mediaFile.sortOrder),
        0,
      );
      const nextAssets = assets.slice(0, remainingMediaSlots);

      const nextFiles = nextAssets.map((asset, index) => ({
        assetUri: asset.uri,
        fileName: asset.fileName,
        height: asset.height,
        mimeType: asset.mimeType,
        sortOrder: maxSortOrder + index + 1,
        type: normalizeLocalMediaType(asset),
        url: asset.uri,
        width: asset.width,
      }));

      return [...currentFiles, ...nextFiles];
    });

    if (assets.length > remainingMediaSlots) {
      Alert.alert(
        t("editor_max_media_title"),
        t("editor_max_media_keep_first_body", {
          count: remainingMediaSlots,
        }),
      );
    }
  };

  const pickMediaFromCamera = async () => {
    Keyboard.dismiss();
    setActivePanel(null);

    if (remainingMediaSlots <= 0) {
      Alert.alert(
        t("editor_max_media_title"),
        t("editor_max_media_limit_body", {
          count: Number.isFinite(mediaLimit) ? mediaLimit : 0,
        }),
      );
      return;
    }

    const permission = await ImagePicker.requestCameraPermissionsAsync();

    if (!permission.granted) {
      Alert.alert(
        t("common_open_camera_failed"),
        t("common_open_camera_permission_body"),
      );
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images", "videos"],
      quality: 1,
    });

    if (!result.canceled && result.assets.length > 0) {
      appendPickedMediaFiles(result.assets);
    }
  };

  const pickMediaFromGallery = async () => {
    Keyboard.dismiss();
    setActivePanel(null);

    if (remainingMediaSlots <= 0) {
      Alert.alert(
        t("editor_max_media_title"),
        t("editor_max_media_add_limit_body", {
          count: Number.isFinite(mediaLimit) ? mediaLimit : 0,
        }),
      );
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
      allowsMultipleSelection: remainingMediaSlots > 1,
      mediaTypes: ["images", "videos"],
      orderedSelection: true,
      quality: 1,
      selectionLimit: Number.isFinite(mediaLimit)
        ? Math.max(remainingMediaSlots, 1)
        : 10,
    });

    if (!result.canceled && result.assets.length > 0) {
      appendPickedMediaFiles(result.assets);
    }
  };

  const handleMentionToggle = () => {
    Keyboard.dismiss();
    setActivePanel((currentValue) =>
      currentValue === "mentions" ? null : "mentions",
    );
  };

  const handleEmojiToggle = () => {
    Keyboard.dismiss();
    setActivePanel((currentValue) =>
      currentValue === "emoji" ? null : "emoji",
    );
  };

  const handleEmojiSelect = (emoji: string) => {
    setText((currentValue) => `${currentValue}${emoji}`);
  };

  const handleMentionSelect = (user: ArticleUser) => {
    setMentionedUsers((currentUsers) => {
      if (
        currentUsers.some(
          (currentUser) => currentUser.username === user.username,
        )
      ) {
        return currentUsers;
      }

      if (currentUsers.length >= 10) {
        Alert.alert(
          t("common_max_mentions_reached"),
          t("common_max_mentions_body"),
        );
        return currentUsers;
      }

      return [...currentUsers, user];
    });
    setMentionQuery("");
  };

  const handleMentionRemove = (username: string) => {
    setMentionedUsers((currentUsers) =>
      currentUsers.filter((user) => user.username !== username),
    );
  };

  const handleLocalMediaRemove = (sortOrder: number) => {
    setLocalMediaFiles((currentFiles) =>
      currentFiles.filter((mediaFile) => mediaFile.sortOrder !== sortOrder),
    );
  };

  const handleRemoteMediaRemove = (mediaId: number) => {
    setRemoteMediaFiles((currentFiles) =>
      currentFiles.filter((mediaFile) => mediaFile.id !== mediaId),
    );
  };

  const handleSubmit = async () => {
    if (!canSubmit || isSubmitting) {
      return;
    }

    let didSucceed = false;
    setIsSubmitting(true);

    try {
      await onSubmit({
        localMediaFiles,
        remoteMediaFiles,
        mentionedUsers: mentionedUsers.map((user) => user.username),
        text: text.trim(),
      });
      didSucceed = true;
    } catch (error) {
      Alert.alert(
        submitAlertTitle,
        error instanceof Error ? error.message : t("common_retry_message"),
      );
    } finally {
      setIsSubmitting(false);
    }

    if (didSucceed) {
      onSuccess?.();
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
      style={styles.screen}
    >
      <View style={styles.header}>
        <Pressable
          hitSlop={8}
          onPress={onBack}
          style={({ pressed }) => [
            styles.headerButton,
            pressed && styles.headerButtonPressed,
          ]}
        >
          <Ionicons color={COLORS.muted} name="close" size={22} />
        </Pressable>

        <Text style={styles.headerTitle}>{title}</Text>

        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.body}>
        <View style={styles.content}>
          <View style={styles.userSection}>
            <View style={styles.userRow}>
              <UserAvatar
                avatarUrl={currentProfile?.avatarUrl}
                displayName={displayName}
                size={40}
              />

              <View style={styles.usernameWrap}>
                {isProfileLoading ? (
                  <ActivityIndicator color={COLORS.primary} size="small" />
                ) : (
                  <Text style={styles.usernameText}>{displayName}</Text>
                )}
              </View>
            </View>

            {mentionedUsers.length > 0 ? (
              <View style={styles.mentionsRow}>
                {mentionedUsers.map((user) => (
                  <MentionChip
                    key={user.username}
                    user={user}
                    onRemovePress={() => handleMentionRemove(user.username)}
                  />
                ))}
              </View>
            ) : null}
          </View>

          <View style={styles.textareaWrap}>
            <TextInput
              multiline
              placeholder={t("editor_thinking_placeholder")}
              placeholderTextColor={COLORS.faint}
              selectionColor={COLORS.primary}
              style={styles.textarea}
              textAlignVertical="top"
              value={text}
              onChangeText={setText}
              onFocus={() => setActivePanel(null)}
            />

            {activePanel === "mentions" ? (
              <View style={styles.mentionOverlay}>
                <View style={[styles.panelShell, styles.mentionPanelShell]}>
                  <View style={styles.panelSearchWrap}>
                    <Ionicons
                      color={COLORS.subtle}
                      name="search-outline"
                      size={18}
                    />
                    <TextInput
                      autoFocus
                      placeholder={t("editor_search_name_username")}
                      placeholderTextColor={COLORS.subtle}
                      selectionColor={COLORS.primary}
                      style={styles.panelSearchInput}
                      value={mentionQuery}
                      onChangeText={setMentionQuery}
                    />
                  </View>

                  <FlatList
                    contentContainerStyle={[
                      styles.mentionListContent,
                      mentionResults.length === 0 &&
                        !isLoadingMoreMentions &&
                        styles.mentionListContentEmpty,
                    ]}
                    data={mentionResults}
                    keyboardShouldPersistTaps="handled"
                    keyExtractor={(item) => {
                      const user = toMentionUser(item);
                      return `${item.friendshipId}-${user.username}`;
                    }}
                    ListEmptyComponent={
                      isMentionLoading ? (
                        <View style={styles.panelState}>
                          <ActivityIndicator
                            color={COLORS.primary}
                            size="small"
                          />
                        </View>
                      ) : mentionError ? (
                        <Text style={styles.panelMessage}>{mentionError}</Text>
                      ) : (
                        <Text style={styles.panelMessage}>
                          {t("editor_no_matching_friends")}
                        </Text>
                      )
                    }
                    ListFooterComponent={
                      isLoadingMoreMentions ? (
                        <View style={styles.mentionListFooter}>
                          <ActivityIndicator
                            color={COLORS.primary}
                            size="small"
                          />
                        </View>
                      ) : null
                    }
                    onEndReached={() => {
                      void loadMoreMentionResults();
                    }}
                    onEndReachedThreshold={0.8}
                    renderItem={({ item }) => {
                      const user = toMentionUser(item);

                      return (
                        <MentionSuggestionRow
                          isSelected={mentionedUsers.some(
                            (mentionedUser) => mentionedUser.username === user.username,
                          )}
                          user={user}
                          onPress={() => handleMentionSelect(user)}
                        />
                      );
                    }}
                    showsVerticalScrollIndicator={false}
                    style={styles.mentionList}
                  />
                </View>
              </View>
            ) : null}
          </View>

          {false && activePanel === "mentions" ? (
            <View style={styles.panelShell}>
              <View style={styles.panelSearchWrap}>
                <Ionicons
                  color={COLORS.subtle}
                  name="search-outline"
                  size={18}
                />
                <TextInput
                  autoFocus
                  placeholder={t("editor_search_name_username")}
                  placeholderTextColor={COLORS.subtle}
                  selectionColor={COLORS.primary}
                  style={styles.panelSearchInput}
                  value={mentionQuery}
                  onChangeText={setMentionQuery}
                />
              </View>

              <View style={styles.panelBody}>
                {isMentionLoading ? (
                  <View style={styles.panelState}>
                    <ActivityIndicator color={COLORS.primary} size="small" />
                  </View>
                ) : null}

                {!isMentionLoading && mentionError ? (
                  <Text style={styles.panelMessage}>{mentionError}</Text>
                ) : null}

                {!isMentionLoading &&
                !mentionError &&
                mentionResults.length === 0 ? (
                  <Text style={styles.panelMessage}>
                    {t("editor_no_matching_friends")}
                  </Text>
                ) : null}

                {!isMentionLoading &&
                !mentionError &&
                mentionResults.length > 0 ? (
                  <View style={styles.mentionSuggestionList}>
                    {mentionResults.map((item) => (
                      <MentionSuggestionRow
                        key={`${item.friendshipId}-${toMentionUser(item).username}`}
                        isSelected={mentionedUsers.some(
                          (user) => user.username === toMentionUser(item).username,
                        )}
                        user={toMentionUser(item)}
                        onPress={() => handleMentionSelect(toMentionUser(item))}
                      />
                    ))}
                  </View>
                ) : null}
              </View>
            </View>
          ) : null}

          {activePanel === "emoji" ? (
            <View style={styles.panelShell}>
              <View style={styles.panelHeader}>
                <Text style={styles.panelTitle}>{t("editor_emoji_title")}</Text>
              </View>

              <View style={styles.emojiPicker}>
                <EmojiSelector
                  category={Categories.emotion}
                  columns={8}
                  onEmojiSelected={handleEmojiSelect}
                  placeholder={t("common_search_emoji")}
                  showHistory={false}
                  showSearchBar={false}
                  showSectionTitles={false}
                  showTabs
                  theme={COLORS.primary}
                />
              </View>
            </View>
          ) : null}
        </View>

        {previewMediaFiles.length > 0 ? (
          <FlatList
            bounces={false}
            contentContainerStyle={styles.mediaList}
            data={previewMediaFiles}
            keyboardShouldPersistTaps="handled"
            keyExtractor={(item) =>
              `${item.isLocal ? "local" : "remote"}-${item.sortOrder}-${item.url}`
            }
            renderItem={({ item: mediaFile }) => (
              <MediaPreview
                mediaFile={mediaFile}
                onRemovePress={() =>
                  mediaFile.isLocal
                    ? handleLocalMediaRemove(mediaFile.sortOrder)
                    : handleRemoteMediaRemove(mediaFile.id)
                }
              />
            )}
            showsVerticalScrollIndicator={false}
            style={styles.mediaListScroll}
          />
        ) : (
          <View style={styles.mediaListSpacer} />
        )}
      </View>

      <ContentHandleToolbar
        activePanel={activePanel}
        canSubmit={canSubmit}
        isSubmitting={isSubmitting}
        onOpenCamera={() => {
          void pickMediaFromCamera();
        }}
        onOpenEmoji={handleEmojiToggle}
        onOpenGallery={() => {
          void pickMediaFromGallery();
        }}
        onOpenMentions={handleMentionToggle}
        onSubmit={() => {
          void handleSubmit();
        }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: "#121826",
  },
  header: {
    minHeight: 69,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(30,41,59,0.5)",
    backgroundColor: "rgba(18,24,38,0.8)",
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 17,
  },
  headerButton: {
    width: 22,
    height: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  headerButtonPressed: {
    opacity: 0.72,
  },
  headerTitle: {
    color: "#F1F5F9",
    fontFamily: TITLE_FONT,
    fontSize: 30,
    textAlign: "center",
  },
  headerSpacer: {
    width: 22,
    height: 22,
  },
  content: {
    gap: 16,
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  body: {
    flex: 1,
  },
  userSection: {
    gap: 12,
  },
  userRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatarBorder: {
    padding: 1,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#334155",
  },
  avatarFallback: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.panel,
  },
  avatarFallbackText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "700",
  },
  usernameWrap: {
    minHeight: 20,
    justifyContent: "center",
  },
  usernameText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 20,
  },
  mentionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingVertical: 4,
  },
  mentionChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(51,65,85,0.5)",
    backgroundColor: "rgba(30,41,59,0.6)",
    paddingLeft: 5,
    paddingRight: 7,
    paddingVertical: 3,
  },
  mentionText: {
    color: "#CBD5E1",
    fontSize: 11,
    fontWeight: "500",
    lineHeight: 16.5,
  },
  mentionRemoveButton: {
    width: 18,
    height: 18,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  mentionRemoveButtonPressed: {
    opacity: 0.72,
  },
  textareaWrap: {
    position: "relative",
    minHeight: 96,
    paddingTop: 16,
  },
  mentionOverlay: {
    position: "absolute",
    top: 16,
    right: 0,
    left: 0,
    zIndex: 20,
    elevation: 20,
  },
  textarea: {
    minHeight: 80,
    color: COLORS.text,
    fontSize: 18,
    lineHeight: 29.25,
    padding: 0,
  },
  mediaList: {
    gap: 16,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 24,
  },
  mediaListScroll: {
    flex: 1,
  },
  mediaListSpacer: {
    flex: 1,
  },
  mediaCard: {
    overflow: "hidden",
    width: "100%",
    borderRadius: 20,
    backgroundColor: "#182334",
  },
  mediaImage: {
    width: "100%",
    height: "100%",
  },
  mediaVideo: {
    width: "100%",
    height: "100%",
  },
  mediaFallback: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.panel,
  },
  mediaFallbackText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: "700",
  },
  mediaRemoveButton: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    backgroundColor: "rgba(0,0,0,0.6)",
  },
  mediaRemoveButtonPressed: {
    opacity: 0.78,
  },
  panelShell: {
    marginTop: 20,
    gap: 12,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",
    backgroundColor: "rgba(255,255,255,0.05)",
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  mentionPanelShell: {
    marginTop: 0,
    backgroundColor: "#121826",
    shadowColor: COLORS.black,
    shadowOpacity: 0.24,
    shadowRadius: 16,
    shadowOffset: {
      width: 0,
      height: 10,
    },
    elevation: 12,
  },
  panelHeader: {
    paddingHorizontal: 4,
  },
  panelTitle: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: "700",
  },
  panelSearchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    backgroundColor: "rgba(15,23,42,0.5)",
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  panelSearchInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 14,
    padding: 0,
  },
  panelBody: {
    minHeight: 120,
  },
  panelState: {
    minHeight: 120,
    alignItems: "center",
    justifyContent: "center",
  },
  panelMessage: {
    color: COLORS.subtle,
    fontSize: 14,
    lineHeight: 20,
    paddingHorizontal: 4,
    paddingVertical: 8,
  },
  mentionList: {
    maxHeight: 150,
  },
  mentionListContent: {
    gap: 8,
    paddingTop: 12,
  },
  mentionListContentEmpty: {
    minHeight: 60,
  },
  mentionListFooter: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
  },
  mentionSuggestionList: {
    gap: 8,
  },
  mentionSuggestionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    backgroundColor: "rgba(15,23,42,0.46)",
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  mentionSuggestionRowPressed: {
    opacity: 0.8,
  },
  mentionSuggestionRowSelected: {
    borderColor: "rgba(59,130,246,0.28)",
    backgroundColor: "rgba(59,130,246,0.12)",
  },
  mentionSuggestionMeta: {
    flex: 1,
    gap: 2,
  },
  mentionSuggestionName: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "700",
  },
  mentionSuggestionUsername: {
    color: COLORS.subtle,
    fontSize: 12,
  },
  emojiPicker: {
    height: 260,
    overflow: "hidden",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",
    backgroundColor: "rgba(255,255,255,0.05)",
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  toolbar: {
    height: 88,
    borderTopWidth: 1,
    borderTopColor: "rgba(30,41,59,0.5)",
    backgroundColor: "rgba(18,24,38,0.95)",
    paddingHorizontal: 16,
    paddingTop: 1,
  },
  toolbarInner: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  toolbarButton: {
    width: 39,
    height: 39,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
  },
  toolbarButtonActive: {
    backgroundColor: "rgba(59,130,246,0.10)",
  },
  toolbarButtonPressed: {
    opacity: 0.72,
  },
  sendSlot: {
    width: 80,
    height: 40,
    alignItems: "center",
  },
  sendFab: {
    position: "absolute",
    bottom: -10,
    width: 80,
    height: 80,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 40,
    borderWidth: 4,
    borderColor: "#121826",
    backgroundColor: COLORS.primary,
    shadowColor: COLORS.primary,
    shadowOpacity: 0.4,
    shadowRadius: 16,
    shadowOffset: {
      width: 0,
      height: 8,
    },
    elevation: 16,
  },
  sendFabDisabled: {
    opacity: 0.5,
  },
  sendFabPressed: {
    opacity: 0.88,
  },
});
