import { Ionicons } from "@expo/vector-icons";
import {
  Audio,
  ResizeMode,
  Video,
  type AVPlaybackStatus,
  type VideoReadyForDisplayEvent,
} from "expo-av";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { blockUser } from "../api/block";
import { createComment } from "../api/comment";
import {
  createContentReaction,
  deleteContent,
  deleteContentReaction,
  getOtherCurrentStories,
  pinContent,
  type ContentItem,
  unpinContent,
} from "../api/content";
import {
  getCurrentProfile,
  getProfileByUsername,
  type SearchProfile,
} from "../api/profile";
import { useAppLanguage } from "../i18n";
import { MoreOptionPopover } from "../components";
import type {
  ArticleMediaFile,
  ArticleReaction,
  StoryRailItem,
} from "../components";
import { COLORS } from "../theme";
import { formatRelativeTime } from "../utils/format-time";

type StoryViewerScreenProps = {
  initialUserIndex: number;
  onBack: () => void;
  onOpenOwnProfile?: () => void;
  onOpenViewedProfile?: (profile: SearchProfile) => void;
  stories: StoryRailItem[];
};

type UserStoryBucket = {
  cursor: string | null;
  stories: StoryRailItem[];
};

type UserSwitchStrategy = "first" | "last-loaded" | "match-seed";

function isImageMedia(type: string) {
  return type.toLowerCase().startsWith("image");
}

function isVideoMedia(type: string) {
  return type.toLowerCase().startsWith("video");
}

function isAudioMedia(type: string) {
  return type.toLowerCase().startsWith("audio");
}

function getInitials(value: string) {
  return value
    .split(/[_\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function mapContentToStory(item: ContentItem): StoryRailItem {
  return {
    active: true,
    createdAt: item.createdAt || item.updatedAt,
    id: item.id,
    isOwner: item.isOwner,
    isPinned: Boolean(item.isPinned),
    mediaFiles: Array.isArray(item.mediaFiles) ? item.mediaFiles : [],
    reaction: item.reaction,
    source: "current",
    text: typeof item.text === "string" ? item.text : null,
    user: {
      avatarUrl: item.author?.avatarUrl ?? "",
      displayName: item.author?.displayName ?? item.author?.username ?? "",
      username: item.author?.username ?? "",
    },
  };
}

function dedupeStoriesById(stories: StoryRailItem[]) {
  const seenIds = new Set<string>();

  return stories.filter((story) => {
    const key = String(story.id);

    if (seenIds.has(key)) {
      return false;
    }

    seenIds.add(key);
    return true;
  });
}

function groupProvidedStoriesByUser(stories: StoryRailItem[]) {
  return stories.reduce<Record<string, StoryRailItem[]>>((acc, story) => {
    const username = story.user.username.trim();

    if (!username) {
      return acc;
    }

    if (!acc[username]) {
      acc[username] = [];
    }

    acc[username].push(story);
    return acc;
  }, {});
}

function buildPinnedStoryBuckets(stories: StoryRailItem[]) {
  const pinnedStoriesByUser = groupProvidedStoriesByUser(
    stories.filter((story) => story.source === "pinned"),
  );

  return Object.fromEntries(
    Object.entries(pinnedStoriesByUser).map(([username, userStories]) => [
      username,
      {
        cursor: null,
        stories: dedupeStoriesById(userStories),
      },
    ]),
  ) as Record<string, UserStoryBucket>;
}

function getInitialStoryIndex(
  stories: StoryRailItem[],
  initialUserIndex: number,
) {
  const initialSeed = stories[initialUserIndex];

  if (!initialSeed || initialSeed.source !== "pinned") {
    return 0;
  }

  const seededStories = dedupeStoriesById(
    stories.filter(
      (story) =>
        story.user.username.trim() === initialSeed.user.username.trim(),
    ),
  );
  const matchedIndex = seededStories.findIndex(
    (story) => String(story.id) === String(initialSeed.id),
  );

  return Math.max(matchedIndex, 0);
}

function StoryProgress({
  activeIndex,
  activeProgress,
  count,
}: {
  activeIndex: number;
  activeProgress: number;
  count: number;
}) {
  return (
    <View style={styles.progressRow}>
      {Array.from({ length: count }, (_, index) => {
        const isCompleted = index < activeIndex;
        const isActive = index === activeIndex;
        const fillWidth: `${number}%` = isCompleted
          ? "100%"
          : isActive
            ? `${Math.max(0, Math.min(activeProgress, 1)) * 100}%`
            : "0%";

        return (
          <View key={`story-progress-${index}`} style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: fillWidth }]} />
          </View>
        );
      })}
    </View>
  );
}

function StoryMedia({
  mediaFile,
  onProgressChange,
  onStoryComplete,
}: {
  mediaFile?: ArticleMediaFile;
  onProgressChange: (progress: number) => void;
  onStoryComplete: () => void;
}) {
  const { t } = useAppLanguage();
  const [aspectRatio, setAspectRatio] = useState(2560 / 1440);
  const soundRef = useRef<Audio.Sound | null>(null);

  useEffect(() => {
    setAspectRatio(2560 / 1440);
    onProgressChange(0);
  }, [mediaFile?.id, onProgressChange]);

  useEffect(() => {
    if (!mediaFile || !isImageMedia(mediaFile.type)) {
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
          setAspectRatio(2560 / 1440);
        }
      },
    );

    return () => {
      isCancelled = true;
    };
  }, [mediaFile?.id, mediaFile?.type, mediaFile?.url]);

  useEffect(() => {
    if (!mediaFile || !isAudioMedia(mediaFile.type)) {
      return;
    }

    let isCancelled = false;

    const loadAudio = async () => {
      try {
        await Audio.setAudioModeAsync({
          playsInSilentModeIOS: true,
          staysActiveInBackground: false,
        });

        const { sound } = await Audio.Sound.createAsync(
          { uri: mediaFile.url },
          {
            progressUpdateIntervalMillis: 100,
            shouldPlay: true,
          },
          (status: AVPlaybackStatus) => {
            if (!status.isLoaded || isCancelled) {
              return;
            }

            const durationMillis = status.durationMillis ?? 0;
            const positionMillis = status.positionMillis ?? 0;

            if (durationMillis > 0) {
              onProgressChange(positionMillis / durationMillis);
            }

            if (status.didJustFinish) {
              onProgressChange(1);
              onStoryComplete();
            }
          },
        );

        soundRef.current = sound;
      } catch {
        if (!isCancelled) {
          onProgressChange(1);
          onStoryComplete();
        }
      }
    };

    void loadAudio();

    return () => {
      isCancelled = true;

      if (soundRef.current) {
        void soundRef.current.unloadAsync();
        soundRef.current = null;
      }
    };
  }, [
    mediaFile?.id,
    mediaFile?.type,
    mediaFile?.url,
    onProgressChange,
    onStoryComplete,
  ]);

  if (!mediaFile) {
    return <View style={[styles.mediaCard, styles.mediaFallback]} />;
  }

  if (isImageMedia(mediaFile.type)) {
    return (
      <View style={[styles.mediaCard, { aspectRatio }]}>
        <Image source={{ uri: mediaFile.url }} style={styles.mediaLayer} />
      </View>
    );
  }

  if (isVideoMedia(mediaFile.type)) {
    return (
      <View style={[styles.mediaCard, { aspectRatio }]}>
        <Video
          isLooping={false}
          resizeMode={ResizeMode.COVER}
          shouldPlay
          source={{ uri: mediaFile.url }}
          style={styles.mediaLayer}
          useNativeControls={false}
          onPlaybackStatusUpdate={(status) => {
            if (!status.isLoaded) {
              return;
            }

            const durationMillis = status.durationMillis ?? 0;
            const positionMillis = status.positionMillis ?? 0;

            if (durationMillis > 0) {
              onProgressChange(positionMillis / durationMillis);
            }

            if (status.didJustFinish) {
              onProgressChange(1);
              onStoryComplete();
            }
          }}
          onReadyForDisplay={(event: VideoReadyForDisplayEvent) => {
            const { height, width } = event.naturalSize;

            if (width > 0 && height > 0) {
              setAspectRatio(width / height);
            }
          }}
        />
      </View>
    );
  }

  if (isAudioMedia(mediaFile.type)) {
    return (
      <View style={[styles.mediaCard, styles.audioFallback]}>
        <View style={styles.audioBadge}>
          <Ionicons color={COLORS.primary} name="musical-notes" size={26} />
        </View>
        <Text style={styles.audioTitle}>{t("common_audio")}</Text>
      </View>
    );
  }

  return <View style={[styles.mediaCard, styles.mediaFallback]} />;
}

export function StoryViewerScreen({
  initialUserIndex,
  onBack,
  onOpenOwnProfile,
  onOpenViewedProfile,
  stories,
}: StoryViewerScreenProps) {
  const { t } = useAppLanguage();
  const orderedStoryUsers = stories.length > 0 ? stories : [];
  const [comment, setComment] = useState("");
  const [isCommentSubmitting, setIsCommentSubmitting] = useState(false);
  const [isMoreOptionVisible, setIsMoreOptionVisible] = useState(false);
  const [isPinSubmitting, setIsPinSubmitting] = useState(false);
  const [isReactionSubmitting, setIsReactionSubmitting] = useState(false);
  const [currentProgress, setCurrentProgress] = useState(0);
  const [currentStoryIndex, setCurrentStoryIndex] = useState(() =>
    getInitialStoryIndex(orderedStoryUsers, initialUserIndex),
  );
  const [currentUserIndex, setCurrentUserIndex] = useState(initialUserIndex);
  const [isLoadingStories, setIsLoadingStories] = useState(false);
  const [storyOverrides, setStoryOverrides] = useState<
    Record<string, Partial<StoryRailItem>>
  >({});
  const [storyBuckets, setStoryBuckets] = useState<
    Record<string, UserStoryBucket>
  >(() => buildPinnedStoryBuckets(orderedStoryUsers));
  const nextUserStrategyRef = useRef<UserSwitchStrategy>("match-seed");
  const activeUserSeed =
    orderedStoryUsers[currentUserIndex] ?? orderedStoryUsers[0] ?? null;
  const activeUserKey = activeUserSeed?.user.username.trim() ?? "";
  const activeUserBucket = activeUserKey
    ? storyBuckets[activeUserKey]
    : undefined;
  const activeStories = (
    activeUserBucket?.stories ??
    (activeUserSeed ? [activeUserSeed] : ([] as StoryRailItem[]))
  ).map((story) => ({
    ...story,
    ...(storyOverrides[String(story.id)] ?? {}),
  }));
  const currentStory =
    activeStories[currentStoryIndex] ?? activeStories[0] ?? activeUserSeed;
  const currentMedia = currentStory?.mediaFiles[0];
  const advanceToNextStoryRef = useRef<() => Promise<void>>(async () => {});
  const hasReacted = Boolean(currentStory?.reaction);
  const trimmedText =
    typeof currentStory?.text === "string" ? currentStory.text.trim() : "";
  const displayName =
    currentStory?.user.displayName.trim() ||
    currentStory?.user.username.trim() ||
    "Người dùng";
  const initials = useMemo(() => getInitials(displayName), [displayName]);
  const providedStoriesByUser = useMemo(
    () => groupProvidedStoriesByUser(orderedStoryUsers),
    [orderedStoryUsers],
  );

  const switchToUser = (
    nextUserIndex: number,
    strategy: UserSwitchStrategy,
  ) => {
    nextUserStrategyRef.current = strategy;
    setCurrentUserIndex(nextUserIndex);
  };

  const loadMoreForCurrentUser = async () => {
    if (!activeUserSeed || !activeUserKey || !activeUserBucket?.cursor) {
      return false;
    }

    setIsLoadingStories(true);

    try {
      const result = await getOtherCurrentStories(
        activeUserSeed.user.username,
        activeUserBucket.cursor,
      );
      const appendedStories = dedupeStoriesById(
        result.stories.map(mapContentToStory),
      );

      setStoryBuckets((currentBuckets) => {
        const currentBucket = currentBuckets[activeUserKey];

        if (!currentBucket) {
          return currentBuckets;
        }

        return {
          ...currentBuckets,
          [activeUserKey]: {
            cursor: result.cursor,
            stories: dedupeStoriesById([
              ...currentBucket.stories,
              ...appendedStories,
            ]),
          },
        };
      });

      if (appendedStories.length > 0) {
        setCurrentStoryIndex(activeUserBucket.stories.length);
        return true;
      }

      return false;
    } catch {
      return false;
    } finally {
      setIsLoadingStories(false);
    }
  };

  const advanceToNextStory = async () => {
    if (!currentStory) {
      onBack();
      return;
    }

    if (currentStoryIndex < activeStories.length - 1) {
      setCurrentStoryIndex((value) => value + 1);
      return;
    }

    if (activeUserBucket?.cursor) {
      const didLoadMore = await loadMoreForCurrentUser();

      if (didLoadMore) {
        return;
      }
    }

    if (currentUserIndex < orderedStoryUsers.length - 1) {
      switchToUser(currentUserIndex + 1, "first");
      return;
    }

    onBack();
  };

  advanceToNextStoryRef.current = advanceToNextStory;

  const goToPreviousStory = () => {
    if (currentStoryIndex > 0) {
      setCurrentStoryIndex((value) => value - 1);
      return;
    }

    if (currentUserIndex > 0) {
      switchToUser(currentUserIndex - 1, "last-loaded");
    }
  };

  const patchStoryOverride = (
    storyId: number | string,
    nextPatch: Partial<StoryRailItem>,
  ) => {
    setStoryOverrides((currentOverrides) => ({
      ...currentOverrides,
      [String(storyId)]: {
        ...(currentOverrides[String(storyId)] ?? {}),
        ...nextPatch,
      },
    }));
  };

  const closeMoreOptions = () => {
    setIsMoreOptionVisible(false);
  };

  const handleCommentSubmit = async () => {
    const trimmedComment = comment.trim();

    if (!currentStory || !trimmedComment || isCommentSubmitting) {
      return;
    }

    setIsCommentSubmitting(true);

    try {
      await createComment(Number(currentStory.id), {
        text: trimmedComment,
      });
      setComment("");
    } catch (error) {
      Alert.alert(
        t("common_send_comment_failed"),
        error instanceof Error ? error.message : t("common_retry_message"),
      );
    } finally {
      setIsCommentSubmitting(false);
    }
  };

  const handleReactionPress = async () => {
    if (!currentStory || isReactionSubmitting) {
      return;
    }

    const previousReaction = currentStory.reaction ?? null;
    const nextReaction: ArticleReaction | null =
      previousReaction === null ? "like" : null;

    patchStoryOverride(currentStory.id, {
      reaction: nextReaction,
    });
    setIsReactionSubmitting(true);

    try {
      if (previousReaction === null) {
        await createContentReaction(Number(currentStory.id), "like");
      } else {
        await deleteContentReaction(Number(currentStory.id));
      }
    } catch (error) {
      patchStoryOverride(currentStory.id, {
        reaction: previousReaction,
      });
      Alert.alert(
        t("common_update_reaction_failed"),
        error instanceof Error ? error.message : t("common_retry_message"),
      );
    } finally {
      setIsReactionSubmitting(false);
    }
  };

  const handleMorePress = () => {
    if (!currentStory) {
      return;
    }

    setIsMoreOptionVisible(true);
  };

  const handleMoreOptionReport = () => {
    closeMoreOptions();
    Alert.alert(t("common_report_title"), t("common_report_unavailable"));
  };

  const handleMoreOptionBlock = async () => {
    if (!currentStory) {
      return;
    }

    closeMoreOptions();

    try {
      await blockUser(currentStory.user.username);
      onBack();
    } catch (error) {
      Alert.alert(
        t("common_block_user_failed"),
        error instanceof Error ? error.message : t("common_retry_message"),
      );
    }
  };

  const handleMoreOptionDelete = async () => {
    if (!currentStory) {
      return;
    }

    closeMoreOptions();

    try {
      await deleteContent(Number(currentStory.id));
      onBack();
    } catch (error) {
      Alert.alert(
        t("common_delete_content_failed"),
        error instanceof Error ? error.message : t("common_retry_message"),
      );
    }
  };

  const handleMoreOptionEdit = () => {
    closeMoreOptions();
    Alert.alert(t("common_edit"), t("profile_feature_unavailable"));
  };

  const handleMoreOptionPin = async () => {
    if (!currentStory || isPinSubmitting) {
      return;
    }

    closeMoreOptions();

    const previousPinnedState = Boolean(currentStory.isPinned);
    const nextPinnedState = !previousPinnedState;

    patchStoryOverride(currentStory.id, {
      isPinned: nextPinnedState,
    });
    setIsPinSubmitting(true);

    try {
      if (previousPinnedState) {
        await unpinContent(Number(currentStory.id));
      } else {
        await pinContent(Number(currentStory.id));
      }
    } catch (error) {
      patchStoryOverride(currentStory.id, {
        isPinned: previousPinnedState,
      });
      Alert.alert(
        previousPinnedState ? t("common_unpin_failed") : t("common_pin_failed"),
        error instanceof Error ? error.message : t("common_retry_message"),
      );
    } finally {
      setIsPinSubmitting(false);
    }
  };

  const handleOpenProfile = async () => {
    const trimmedUsername = currentStory?.user.username?.trim();

    if (!trimmedUsername) {
      return;
    }

    try {
      const ownUsername = (await getCurrentProfile()).username.trim();

      if (
        ownUsername &&
        ownUsername.toLowerCase() === trimmedUsername.toLowerCase()
      ) {
        onOpenOwnProfile?.();
        return;
      }

      const nextViewedProfile = await getProfileByUsername(trimmedUsername);
      onOpenViewedProfile?.(nextViewedProfile);
    } catch (error) {
      Alert.alert(
        t("common_open_profile_failed"),
        error instanceof Error ? error.message : t("common_retry_message"),
      );
    }
  };

  useEffect(() => {
    if (!activeUserSeed || !activeUserKey) {
      return;
    }

    const existingBucket = storyBuckets[activeUserKey];
    const nextStrategy = nextUserStrategyRef.current;
    const seededStories = dedupeStoriesById(
      providedStoriesByUser[activeUserKey] ?? [activeUserSeed],
    );

    if (existingBucket) {
      setCurrentStoryIndex(
        nextStrategy === "last-loaded"
          ? Math.max(existingBucket.stories.length - 1, 0)
          : nextStrategy === "match-seed"
            ? Math.max(
                existingBucket.stories.findIndex(
                  (item) => String(item.id) === String(activeUserSeed.id),
                ),
                0,
              )
            : 0,
      );
      nextUserStrategyRef.current = "first";
      return;
    }

    if (activeUserSeed.source === "pinned") {
      setStoryBuckets((currentBuckets) => ({
        ...currentBuckets,
        [activeUserKey]: {
          cursor: null,
          stories: seededStories,
        },
      }));
      setCurrentStoryIndex(
        nextStrategy === "last-loaded"
          ? Math.max(seededStories.length - 1, 0)
          : nextStrategy === "match-seed"
            ? Math.max(
                seededStories.findIndex(
                  (item) => String(item.id) === String(activeUserSeed.id),
                ),
                0,
              )
            : 0,
      );
      nextUserStrategyRef.current = "first";
      return;
    }

    let isCancelled = false;

    const loadStories = async () => {
      setIsLoadingStories(true);

      try {
        const result = await getOtherCurrentStories(
          activeUserSeed.user.username,
        );

        if (isCancelled) {
          return;
        }

        const fetchedStories =
          result.stories.length > 0
            ? dedupeStoriesById(result.stories.map(mapContentToStory))
            : seededStories;
        const nextIndex =
          nextUserStrategyRef.current === "last-loaded"
            ? Math.max(fetchedStories.length - 1, 0)
            : nextUserStrategyRef.current === "match-seed"
              ? Math.max(
                  fetchedStories.findIndex(
                    (item) => String(item.id) === String(activeUserSeed.id),
                  ),
                  0,
                )
              : 0;

        setStoryBuckets((currentBuckets) => ({
          ...currentBuckets,
          [activeUserKey]: {
            cursor: result.cursor,
            stories: fetchedStories,
          },
        }));
        setCurrentStoryIndex(nextIndex);
      } catch {
        if (!isCancelled) {
          setStoryBuckets((currentBuckets) => ({
            ...currentBuckets,
            [activeUserKey]: {
              cursor: null,
              stories: seededStories,
            },
          }));
          setCurrentStoryIndex(
            nextUserStrategyRef.current === "last-loaded"
              ? Math.max(seededStories.length - 1, 0)
              : nextUserStrategyRef.current === "match-seed"
                ? Math.max(
                    seededStories.findIndex(
                      (item) => String(item.id) === String(activeUserSeed.id),
                    ),
                    0,
                  )
                : 0,
          );
        }
      } finally {
        nextUserStrategyRef.current = "first";

        if (!isCancelled) {
          setIsLoadingStories(false);
        }
      }
    };

    void loadStories();

    return () => {
      isCancelled = true;
    };
  }, [activeUserKey, activeUserSeed, providedStoriesByUser, storyBuckets]);

  useEffect(() => {
    setCurrentProgress(0);
    setIsMoreOptionVisible(false);
  }, [currentStory?.id]);

  const handleStoryComplete = useRef(() => {
    void advanceToNextStoryRef.current();
  }).current;

  useEffect(() => {
    if (!currentMedia || !isImageMedia(currentMedia.type)) {
      return;
    }

    const durationMillis = 5000;
    const startedAt = Date.now();
    const intervalId = setInterval(() => {
      const progress = Math.min((Date.now() - startedAt) / durationMillis, 1);

      setCurrentProgress(progress);

      if (progress >= 1) {
        clearInterval(intervalId);
        void advanceToNextStory();
      }
    }, 50);

    return () => {
      clearInterval(intervalId);
    };
  }, [currentMedia?.id, currentMedia?.type]);

  if (!currentStory) {
    return null;
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={styles.screen}
    >
      <View style={styles.mediaViewport}>
        <StoryMedia
          mediaFile={currentMedia}
          onProgressChange={setCurrentProgress}
          onStoryComplete={handleStoryComplete}
        />
        <View style={styles.tapZones}>
          <Pressable onPress={goToPreviousStory} style={styles.tapZoneLeft} />
          <Pressable
            onPress={() => {
              void advanceToNextStory();
            }}
            style={styles.tapZoneRight}
          />
        </View>
        {trimmedText ? (
          <View style={styles.storyTextOverlay}>
            <Text numberOfLines={4} style={styles.storyText}>
              {trimmedText}
            </Text>
          </View>
        ) : null}
        {isLoadingStories ? (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator color={COLORS.white} size="small" />
          </View>
        ) : null}
      </View>

      <View style={styles.headerOverlay}>
        <StoryProgress
          activeIndex={currentStoryIndex}
          activeProgress={currentProgress}
          count={Math.max(activeStories.length, 1)}
        />

        <View style={styles.headerRow}>
          <Pressable
            onPress={() => {
              void handleOpenProfile();
            }}
            style={({ pressed }) => [
              styles.authorRow,
              pressed && styles.authorRowPressed,
            ]}
          >
            <View style={styles.avatarBorder}>
              {currentStory.user.avatarUrl ? (
                <Image
                  source={{ uri: currentStory.user.avatarUrl }}
                  style={styles.avatarImage}
                />
              ) : (
                <View style={styles.avatarFallback}>
                  <Text style={styles.avatarFallbackText}>
                    {initials || "ME"}
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.metaBlock}>
              <Text numberOfLines={1} style={styles.usernameText}>
                {displayName}
              </Text>
              <Text numberOfLines={1} style={styles.timeText}>
                {formatRelativeTime(currentStory.createdAt, t)}
              </Text>
            </View>
          </Pressable>

          <Pressable
            hitSlop={8}
            onPress={onBack}
            style={({ pressed }) => [
              styles.closeButton,
              pressed && styles.closeButtonPressed,
            ]}
          >
            <Ionicons color={COLORS.white} name="close" size={24} />
          </Pressable>
        </View>
      </View>

      {isMoreOptionVisible ? (
        <Pressable onPress={closeMoreOptions} style={styles.moreOptionBackdrop}>
          <Pressable onPress={() => {}} style={styles.moreOptionPopoverWrap}>
            <MoreOptionPopover
              isOwner={Boolean(currentStory.isOwner)}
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
                currentStory.isPinned
                  ? t("common_unpin_post")
                  : t("common_pin_post")
              }
              showPinAction={Boolean(currentStory.isOwner)}
            />
          </Pressable>
        </Pressable>
      ) : null}

      <View style={styles.footerOverlay}>
        <View style={styles.footerRow}>
          <View style={styles.commentInputWrap}>
            <TextInput
              placeholder={t("common_write_comment_placeholder")}
              blurOnSubmit={false}
              editable={!isCommentSubmitting}
              onSubmitEditing={() => {
                void handleCommentSubmit();
              }}
              placeholderTextColor="rgba(255,255,255,0.4)"
              returnKeyType="send"
              selectionColor={COLORS.white}
              style={styles.commentInput}
              value={comment}
              onChangeText={setComment}
            />
          </View>

          <View style={styles.footerActions}>
            <Pressable
              disabled={isReactionSubmitting}
              hitSlop={8}
              onPress={() => {
                void handleReactionPress();
              }}
              style={({ pressed }) => [
                styles.footerIconButton,
                hasReacted && styles.footerIconButtonActive,
                pressed && styles.footerIconButtonPressed,
              ]}
            >
              <Ionicons
                color={hasReacted ? "#F87171" : COLORS.white}
                name={hasReacted ? "heart" : "heart-outline"}
                size={28}
              />
            </Pressable>

            <Pressable
              hitSlop={8}
              onPress={handleMorePress}
              style={({ pressed }) => [
                styles.footerIconButton,
                pressed && styles.footerIconButtonPressed,
              ]}
            >
              <Ionicons
                color={COLORS.white}
                name="ellipsis-horizontal"
                size={22}
              />
            </Pressable>
          </View>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.black,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: COLORS.border,
  },
  mediaViewport: {
    flex: 1,
    justifyContent: "center",
    backgroundColor: COLORS.black,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.18)",
  },
  mediaCard: {
    width: "100%",
    overflow: "hidden",
    backgroundColor: "#121826",
  },
  mediaLayer: {
    width: "100%",
    height: "100%",
  },
  mediaFallback: {
    aspectRatio: 2560 / 1440,
    backgroundColor: "#121826",
  },
  audioFallback: {
    aspectRatio: 2560 / 1440,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    backgroundColor: "#121826",
  },
  audioBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  audioTitle: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: "700",
  },
  tapZones: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: "row",
  },
  tapZoneLeft: {
    flex: 1,
  },
  tapZoneRight: {
    flex: 1,
  },
  storyTextOverlay: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 24,
    zIndex: 5,
  },
  storyText: {
    color: COLORS.white,
    fontSize: 20,
    fontWeight: "700",
    textShadowColor: "rgba(0,0,0,0.35)",
    textShadowRadius: 10,
  },
  headerOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: 20,
    gap: 16,
  },
  moreOptionBackdrop: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 20,
    elevation: 20,
  },
  moreOptionPopoverWrap: {
    position: "absolute",
    right: 16,
    bottom: 56,
  },
  progressRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  progressTrack: {
    flex: 1,
    height: 2,
    borderRadius: 999,
    overflow: "hidden",
    backgroundColor: "rgba(255,255,255,0.3)",
  },
  progressFill: {
    height: "100%",
    backgroundColor: COLORS.white,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  authorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  authorRowPressed: {
    opacity: 0.82,
  },
  avatarBorder: {
    width: 36,
    height: 36,
    borderRadius: 18,
    padding: 1,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    overflow: "hidden",
  },
  avatarImage: {
    width: "100%",
    height: "100%",
    borderRadius: 17,
  },
  avatarFallback: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 17,
    backgroundColor: COLORS.panelAlt,
  },
  avatarFallbackText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "700",
  },
  metaBlock: {
    gap: 2,
  },
  usernameText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "700",
  },
  timeText: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 11,
  },
  closeButton: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
  },
  closeButtonPressed: {
    opacity: 0.72,
  },
  footerOverlay: {
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  commentInputWrap: {
    flex: 1,
    minHeight: 46,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    backgroundColor: "rgba(255,255,255,0.1)",
    paddingHorizontal: 20,
    justifyContent: "center",
  },
  commentInput: {
    color: COLORS.white,
    fontSize: 14,
    paddingVertical: 0,
    textAlignVertical: "center",
    includeFontPadding: false,
  },
  footerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  footerIconButton: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  footerIconButtonActive: {
    opacity: 1,
  },
  footerIconButtonPressed: {
    opacity: 0.72,
  },
});
