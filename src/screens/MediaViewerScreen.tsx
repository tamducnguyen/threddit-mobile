import { useEffect, useMemo, useRef, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import {
  Audio,
  InterruptionModeAndroid,
  InterruptionModeIOS,
  ResizeMode,
  Video,
  type AVPlaybackStatus,
} from "expo-av";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { useAppLanguage } from "../i18n";
import { ANDROID_TOP_INSET, COLORS } from "../theme";
import {
  type ArticleMediaFile,
  type ArticleUser,
} from "../components/ArticleCard";
import { formatRelativeTime } from "../utils/format-time";

type MediaViewerScreenProps = {
  author: ArticleUser;
  createdAt: string;
  initialIndex: number;
  mediaFiles: ArticleMediaFile[];
  onBack: () => void;
  updatedAt: string;
};

const CHROME_AUTO_HIDE_DELAY_MS = 3000;

let playbackAudioModeConfigured = false;

function getInitials(value: string) {
  return value
    .trim()
    .split(/[\s_-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((item) => item[0]?.toUpperCase() ?? "")
    .join("");
}

function isUpdatedAfterCreated(createdAt: string, updatedAt: string) {
  const createdAtValue = new Date(createdAt).getTime();
  const updatedAtValue = new Date(updatedAt).getTime();

  if (Number.isNaN(createdAtValue) || Number.isNaN(updatedAtValue)) {
    return false;
  }

  return updatedAtValue > createdAtValue;
}

function isImageMedia(type: string) {
  return type.toLowerCase().startsWith("image");
}

function isVideoMedia(type: string) {
  return type.toLowerCase().startsWith("video");
}

function isAudioMedia(type: string) {
  return type.toLowerCase().startsWith("audio");
}

function formatMediaDuration(durationMillis?: number) {
  const totalSeconds = Math.max(Math.floor((durationMillis ?? 0) / 1000), 0);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}:${`${minutes}`.padStart(2, "0")}:${`${seconds}`.padStart(2, "0")}`;
  }

  return `${minutes}:${`${seconds}`.padStart(2, "0")}`;
}

async function ensurePlaybackAudioModeAsync() {
  if (playbackAudioModeConfigured) {
    return;
  }

  await Audio.setAudioModeAsync({
    allowsRecordingIOS: false,
    interruptionModeAndroid: InterruptionModeAndroid.DuckOthers,
    interruptionModeIOS: InterruptionModeIOS.DuckOthers,
    playThroughEarpieceAndroid: false,
    playsInSilentModeIOS: true,
    shouldDuckAndroid: true,
    staysActiveInBackground: false,
  });
  playbackAudioModeConfigured = true;
}

function ViewerAvatar({ user }: { user: ArticleUser }) {
  const initials = getInitials(user.displayName || user.username);

  return (
    <View style={styles.avatarWrap}>
      {user.avatarUrl ? (
        <Image source={{ uri: user.avatarUrl }} style={styles.avatarImage} />
      ) : (
        <View style={styles.avatarFallback}>
          <Text style={styles.avatarFallbackText}>{initials}</Text>
        </View>
      )}
    </View>
  );
}

function VideoSlide({
  height,
  isActive,
  mediaFile,
  onToggleChrome,
  width,
}: {
  height: number;
  isActive: boolean;
  mediaFile: ArticleMediaFile;
  onToggleChrome: () => void;
  width: number;
}) {
  const [isMuted, setIsMuted] = useState(true);
  const [isPaused, setIsPaused] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!isActive) {
      setIsPaused(false);
      setIsLoading(true);
    }
  }, [isActive, mediaFile.id]);

  const shouldPlay = isActive && !isPaused;

  return (
    <Pressable
      onPress={onToggleChrome}
      style={[styles.slidePressable, { height, width }]}
    >
      <Video
        isLooping
        isMuted={isMuted}
        onError={() => {
          setIsLoading(false);
        }}
        onLoadStart={() => {
          setIsLoading(true);
        }}
        onReadyForDisplay={() => {
          setIsLoading(false);
        }}
        resizeMode={ResizeMode.CONTAIN}
        shouldPlay={shouldPlay}
        source={{ uri: mediaFile.url }}
        style={styles.viewerMedia}
        useNativeControls={false}
      />

      {isLoading ? (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator color={COLORS.white} size="small" />
        </View>
      ) : null}

      {!shouldPlay ? (
        <View style={styles.centerOverlay}>
          <View style={styles.centerOverlayButton}>
            <Ionicons color={COLORS.white} name="play" size={34} />
          </View>
        </View>
      ) : null}

      <View style={styles.videoControls}>
        <Pressable
          onPress={() => {
            void ensurePlaybackAudioModeAsync();
            setIsPaused((currentValue) => !currentValue);
          }}
          style={({ pressed }) => [
            styles.videoControlButton,
            pressed && styles.videoControlButtonPressed,
          ]}
        >
          <Ionicons
            color={COLORS.white}
            name={shouldPlay ? "pause" : "play"}
            size={20}
          />
        </Pressable>

        <Pressable
          onPress={() => {
            void ensurePlaybackAudioModeAsync();
            setIsMuted((currentValue) => !currentValue);
          }}
          style={({ pressed }) => [
            styles.videoControlButton,
            pressed && styles.videoControlButtonPressed,
          ]}
        >
          <Ionicons
            color={COLORS.white}
            name={isMuted ? "volume-mute" : "volume-high"}
            size={20}
          />
        </Pressable>
      </View>
    </Pressable>
  );
}

function AudioSlide({
  height,
  isActive,
  mediaFile,
  onToggleChrome,
  width,
}: {
  height: number;
  isActive: boolean;
  mediaFile: ArticleMediaFile;
  onToggleChrome: () => void;
  width: number;
}) {
  const { t } = useAppLanguage();
  const soundRef = useRef<Audio.Sound | null>(null);
  const [durationMillis, setDurationMillis] = useState(0);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [positionMillis, setPositionMillis] = useState(0);

  useEffect(() => {
    return () => {
      if (soundRef.current) {
        void soundRef.current.unloadAsync();
        soundRef.current = null;
      }
    };
  }, [mediaFile.id]);

  useEffect(() => {
    if (isActive || !soundRef.current) {
      return;
    }

    const pauseAudio = async () => {
      const status = await soundRef.current?.getStatusAsync();

      if (!status || !status.isLoaded || !status.isPlaying) {
        return;
      }

      await soundRef.current?.pauseAsync();
      setIsPlayingAudio(false);
    };

    void pauseAudio();
  }, [isActive, mediaFile.id]);

  const handlePlaybackStatusUpdate = (status: AVPlaybackStatus) => {
    if (!status.isLoaded) {
      return;
    }

    setDurationMillis(status.durationMillis ?? 0);
    setIsPlayingAudio(status.isPlaying);
    setPositionMillis(status.didJustFinish ? 0 : status.positionMillis);
  };

  const handleToggleAudioPlayback = async () => {
    setIsLoadingAudio(true);

    try {
      await ensurePlaybackAudioModeAsync();

      if (!soundRef.current) {
        const { sound } = await Audio.Sound.createAsync(
          { uri: mediaFile.url },
          {
            isLooping: false,
            progressUpdateIntervalMillis: 250,
            shouldPlay: true,
          },
          handlePlaybackStatusUpdate,
        );

        soundRef.current = sound;
        return;
      }

      const status = await soundRef.current.getStatusAsync();

      if (!status.isLoaded) {
        return;
      }

      if (status.didJustFinish) {
        await soundRef.current.setPositionAsync(0);
      }

      if (status.isPlaying) {
        await soundRef.current.pauseAsync();
      } else {
        await soundRef.current.playAsync();
      }
    } finally {
      setIsLoadingAudio(false);
    }
  };

  const progress =
    durationMillis > 0 ? Math.min(positionMillis / durationMillis, 1) : 0;

  return (
    <Pressable
      onPress={onToggleChrome}
      style={[styles.audioSlideWrap, { height, width }]}
    >
      <View style={styles.audioCard}>
        <View style={styles.audioHeader}>
          <View style={styles.audioLabelGroup}>
            <View style={styles.audioIconWrap}>
              <Ionicons color={COLORS.primary} name="musical-notes" size={24} />
            </View>
            <View style={styles.audioMeta}>
              <Text style={styles.audioTitle}>{t("common_audio")}</Text>
              <Text style={styles.audioSubtitle}>{t("common_audio_tap_to_play")}</Text>
            </View>
          </View>

          <Pressable
            onPress={() => {
              void handleToggleAudioPlayback();
            }}
            style={({ pressed }) => [
              styles.audioPlayButton,
              pressed && styles.audioPlayButtonPressed,
            ]}
          >
            {isLoadingAudio ? (
              <ActivityIndicator color={COLORS.white} size="small" />
            ) : (
              <Ionicons
                color={COLORS.white}
                name={isPlayingAudio ? "pause" : "play"}
                size={20}
              />
            )}
          </Pressable>
        </View>

        <View style={styles.audioProgressTrack}>
          <View
            style={[styles.audioProgressFill, { width: `${progress * 100}%` }]}
          />
        </View>

        <View style={styles.audioTimeRow}>
          <Text style={styles.audioTimeText}>
            {formatMediaDuration(positionMillis)}
          </Text>
          <Text style={styles.audioTimeText}>
            {formatMediaDuration(durationMillis)}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

function MediaSlide({
  height,
  isActive,
  mediaFile,
  onToggleChrome,
  width,
}: {
  height: number;
  isActive: boolean;
  mediaFile: ArticleMediaFile;
  onToggleChrome: () => void;
  width: number;
}) {
  const { t } = useAppLanguage();
  if (isImageMedia(mediaFile.type)) {
    return (
      <Pressable
        onPress={onToggleChrome}
        style={[styles.slideWrap, { height, width }]}
      >
        <Image
          resizeMode="contain"
          source={{ uri: mediaFile.url }}
          style={styles.viewerMedia}
        />
      </Pressable>
    );
  }

  if (isVideoMedia(mediaFile.type)) {
    return (
      <VideoSlide
        height={height}
        isActive={isActive}
        mediaFile={mediaFile}
        onToggleChrome={onToggleChrome}
        width={width}
      />
    );
  }

  if (isAudioMedia(mediaFile.type)) {
    return (
      <AudioSlide
        height={height}
        isActive={isActive}
        mediaFile={mediaFile}
        onToggleChrome={onToggleChrome}
        width={width}
      />
    );
  }

  return (
    <Pressable
      onPress={onToggleChrome}
      style={[styles.slideWrap, { height, width }]}
    >
      <View style={styles.unsupportedCard}>
        <Ionicons
          color={COLORS.primary}
          name="document-attach-outline"
          size={34}
        />
        <Text style={styles.unsupportedText}>{t("common_preview_not_supported")}</Text>
      </View>
    </Pressable>
  );
}

export function MediaViewerScreen({
  author,
  createdAt,
  initialIndex,
  mediaFiles,
  onBack,
  updatedAt,
}: MediaViewerScreenProps) {
  const { t } = useAppLanguage();
  const { height, width } = useWindowDimensions();
  const listRef = useRef<FlatList<ArticleMediaFile>>(null);
  const chromeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sortedMediaFiles = useMemo(
    () =>
      [...mediaFiles].sort((left, right) => left.sortOrder - right.sortOrder),
    [mediaFiles],
  );
  const initialMediaIndex =
    sortedMediaFiles.length === 0
      ? 0
      : Math.min(Math.max(initialIndex, 0), sortedMediaFiles.length - 1);
  const [currentIndex, setCurrentIndex] = useState(initialMediaIndex);
  const [areChromeVisible, setAreChromeVisible] = useState(false);
  const [contentHeight, setContentHeight] = useState(height);
  const footerTime = formatRelativeTime(
    isUpdatedAfterCreated(createdAt, updatedAt) ? updatedAt : createdAt,
    t,
  );
  const headerSpacerWidth = 40;

  const clearChromeTimeout = () => {
    if (chromeTimeoutRef.current) {
      clearTimeout(chromeTimeoutRef.current);
      chromeTimeoutRef.current = null;
    }
  };

  const scheduleHideChrome = () => {
    clearChromeTimeout();
    chromeTimeoutRef.current = setTimeout(() => {
      setAreChromeVisible(false);
      chromeTimeoutRef.current = null;
    }, CHROME_AUTO_HIDE_DELAY_MS);
  };

  useEffect(() => {
    setCurrentIndex(initialMediaIndex);

    requestAnimationFrame(() => {
      listRef.current?.scrollToOffset({
        animated: false,
        offset: width * initialMediaIndex,
      });
    });
  }, [initialMediaIndex, width]);

  useEffect(() => {
    if (!areChromeVisible) {
      clearChromeTimeout();
      return;
    }

    scheduleHideChrome();

    return () => {
      clearChromeTimeout();
    };
  }, [areChromeVisible]);

  useEffect(() => {
    return () => {
      clearChromeTimeout();
    };
  }, []);

  const handleMomentumScrollEnd = (
    event: NativeSyntheticEvent<NativeScrollEvent>,
  ) => {
    const nextIndex = Math.round(event.nativeEvent.contentOffset.x / width);
    setCurrentIndex(
      Math.min(
        Math.max(nextIndex, 0),
        Math.max(sortedMediaFiles.length - 1, 0),
      ),
    );
  };

  const handleToggleChrome = () => {
    setAreChromeVisible((currentValue) => {
      const nextValue = !currentValue;

      if (nextValue) {
        scheduleHideChrome();
      } else {
        clearChromeTimeout();
      }

      return nextValue;
    });
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View
        onLayout={(event) => {
          setContentHeight(Math.max(event.nativeEvent.layout.height, 280));
        }}
        style={styles.listWrap}
      >
        <FlatList
          ref={listRef}
          data={sortedMediaFiles}
          getItemLayout={(_, index) => ({
            index,
            length: width,
            offset: width * index,
          })}
          horizontal
          initialNumToRender={1}
          initialScrollIndex={initialMediaIndex}
          keyExtractor={(item) => `${item.id}`}
          onMomentumScrollEnd={handleMomentumScrollEnd}
          pagingEnabled
          renderItem={({ index, item }) => (
            <MediaSlide
              height={contentHeight}
              isActive={index === currentIndex}
              mediaFile={item}
              onToggleChrome={handleToggleChrome}
              width={width}
            />
          )}
          showsHorizontalScrollIndicator={false}
          style={styles.list}
        />
      </View>

      {areChromeVisible ? (
        <>
          <SafeAreaView pointerEvents="box-none" style={styles.headerSafeArea}>
            <View style={styles.header}>
              <Pressable
                hitSlop={8}
                onPress={onBack}
                style={({ pressed }) => [
                  styles.headerButton,
                  pressed && styles.headerButtonPressed,
                ]}
              >
                <Ionicons color={COLORS.white} name="close" size={40} />
              </Pressable>

              <Text style={styles.headerCounter}>
                {sortedMediaFiles.length === 0
                  ? "0/0"
                  : `${currentIndex + 1}/${sortedMediaFiles.length}`}
              </Text>

              <View style={{ width: headerSpacerWidth }} />
            </View>
          </SafeAreaView>

          <SafeAreaView pointerEvents="box-none" style={styles.footerSafeArea}>
            <View style={styles.footer}>
              <ViewerAvatar user={author} />

              <View style={styles.footerMeta}>
                <Text numberOfLines={1} style={styles.footerDisplayName}>
                  {author.displayName || author.username}
                </Text>
                <Text numberOfLines={1} style={styles.footerTime}>
                  {footerTime}
                </Text>
              </View>
            </View>
          </SafeAreaView>
        </>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.black,
  },
  headerSafeArea: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 2,
  },
  header: {
    minHeight: 56,
    paddingTop: ANDROID_TOP_INSET,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  headerButtonPressed: {
    opacity: 0.72,
  },
  headerCounter: {
    color: COLORS.white,
    fontSize: 25,
    fontWeight: "500",
    textShadowColor: "rgba(0, 0, 0, 0.42)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  list: {
    flex: 1,
  },
  listWrap: {
    flex: 1,
  },
  slideWrap: {
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  slidePressable: {
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  viewerMedia: {
    width: "100%",
    height: "100%",
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0, 0, 0, 0.18)",
  },
  centerOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
  centerOverlayButton: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(2, 6, 23, 0.64)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
  },
  videoControls: {
    position: "absolute",
    right: 28,
    bottom: 16,
    flexDirection: "row",
    gap: 10,
  },
  videoControlButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(2, 6, 23, 0.64)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
  },
  videoControlButtonPressed: {
    opacity: 0.72,
  },
  audioSlideWrap: {
    paddingHorizontal: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  audioCard: {
    width: "100%",
    maxWidth: 420,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "#111827",
    paddingHorizontal: 20,
    paddingVertical: 18,
    gap: 18,
  },
  audioHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
  },
  audioLabelGroup: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  audioIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(59, 130, 246, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(59, 130, 246, 0.24)",
  },
  audioMeta: {
    flex: 1,
  },
  audioTitle: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: "700",
  },
  audioSubtitle: {
    color: COLORS.muted,
    fontSize: 13,
    marginTop: 2,
  },
  audioPlayButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primary,
  },
  audioPlayButtonPressed: {
    opacity: 0.82,
  },
  audioProgressTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: "rgba(148, 163, 184, 0.18)",
    overflow: "hidden",
  },
  audioProgressFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: COLORS.primary,
  },
  audioTimeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  audioTimeText: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: "500",
  },
  unsupportedCard: {
    width: "100%",
    maxWidth: 420,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "#111827",
    paddingHorizontal: 24,
    paddingVertical: 28,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  unsupportedText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
  },
  footerSafeArea: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 2,
  },
  footer: {
    minHeight: 84,
    paddingHorizontal: 16,
    paddingBottom: 20,
    paddingTop: Math.max(12, ANDROID_TOP_INSET),
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatarWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: "hidden",
    backgroundColor: "rgba(59, 130, 246, 0.18)",
    borderWidth: 1,
    borderColor: "rgba(59, 130, 246, 0.24)",
  },
  avatarImage: {
    width: "100%",
    height: "100%",
  },
  avatarFallback: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#0F1723",
  },
  avatarFallbackText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "700",
  },
  footerMeta: {
    flex: 1,
    gap: 4,
  },
  footerDisplayName: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "700",
    textShadowColor: "rgba(0, 0, 0, 0.42)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  footerTime: {
    color: COLORS.muted,
    fontSize: 12,
    textShadowColor: "rgba(0, 0, 0, 0.42)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
});
