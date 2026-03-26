import { useEffect, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import type { StyleProp, ViewStyle } from "react-native";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { ArticleMediaGallery } from "./ArticleMediaGallery";
import { InteractionBar } from "./InteractionBar";
import { MoreOptionButton, type MoreOptionAnchor } from "./MoreOptionButton";
import { useAppLanguage } from "../i18n";
import { COLORS } from "../theme";
import { formatRelativeTime } from "../utils/format-time";
export type ArticleReaction =
  | "love"
  | "haha"
  | "wow"
  | "sad"
  | "angry"
  | "like";

export type ArticleUser = {
  username: string;
  displayName: string;
  avatarUrl: string;
};

export type ArticleMediaFile = {
  url: string;
  type: string;
  id: number;
  sortOrder: number;
};

export type ArticleCardProps = {
  author: ArticleUser;
  createdAt: string;
  id: number;
  isMediaVisible?: boolean;
  isPinned?: boolean;
  showPinnedBadge?: boolean;
  text: string | null;
  isOwner: boolean;
  mentionedUsers: ArticleUser[];
  mediaFiles: ArticleMediaFile[];
  commentNumber: number;
  saveNumber: number;
  shareNumber: number;
  reactionNumber: number;
  isSaved: boolean;
  isShared: boolean;
  reaction: ArticleReaction | null;
  updatedAt: string;
  style?: StyleProp<ViewStyle>;
  onAuthorPress?: (author: ArticleUser) => void;
  onCommentPress?: (id: number) => void;
  onMediaPress?: (id: number, mediaIndex: number) => void;
  onMorePress?: (id: number, anchor: MoreOptionAnchor) => void;
  onReactionPickerVisibilityChange?: (visible: boolean) => void;
  onReactionPress?: (id: number) => void;
  onReactionSelect?: (id: number, reaction: ArticleReaction) => void;
  onSavePress?: (id: number) => void;
  onSharePress?: (id: number) => void;
};

const GALLERY_GAP = 2;
const MAX_COLLAPSED_TEXT_LINES = 5;

function isUpdatedAfterCreated(createdAt: string, updatedAt: string) {
  const createdAtValue = new Date(createdAt).getTime();
  const updatedAtValue = new Date(updatedAt).getTime();

  if (Number.isNaN(createdAtValue) || Number.isNaN(updatedAtValue)) {
    return false;
  }

  return updatedAtValue > createdAtValue;
}

function formatUsername(username: string) {
  return username.startsWith("@") ? username : `@${username}`;
}

function getInitials(value: string) {
  const words = value.split(/[_\s-]+/).filter(Boolean);

  return words
    .slice(0, 2)
    .map((item) => item[0]?.toUpperCase() ?? "")
    .join("");
}

function Avatar({ user, size }: { size: number; user: ArticleUser }) {
  return (
    <View
      style={[
        styles.avatarBorder,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
        },
      ]}
    >
      {user.avatarUrl ? (
        <Image
          source={{ uri: user.avatarUrl }}
          style={{
            width: size - 2,
            height: size - 2,
            borderRadius: (size - 2) / 2,
          }}
        />
      ) : (
        <View
          style={[
            styles.avatarFallback,
            {
              width: size - 2,
              height: size - 2,
              borderRadius: (size - 2) / 2,
            },
          ]}
        >
          <Text style={styles.avatarInitials}>
            {getInitials(user.displayName || user.username)}
          </Text>
        </View>
      )}
    </View>
  );
}

export function ArticleCard({
  author,
  createdAt,
  id,
  isMediaVisible = true,
  isPinned = false,
  showPinnedBadge = false,
  text,
  isOwner,
  mentionedUsers,
  mediaFiles,
  commentNumber,
  saveNumber,
  shareNumber,
  reactionNumber,
  isSaved,
  isShared,
  reaction,
  updatedAt,
  style,
  onAuthorPress,
  onCommentPress,
  onMediaPress,
  onMorePress,
  onReactionPickerVisibilityChange,
  onReactionPress,
  onReactionSelect,
  onSavePress,
  onSharePress,
}: ArticleCardProps) {
  const { t } = useAppLanguage();
  const hasBeenUpdated = isUpdatedAfterCreated(createdAt, updatedAt);
  const displayTime = formatRelativeTime(
    hasBeenUpdated ? updatedAt : createdAt,
    t,
  );
  const [hasMeasuredText, setHasMeasuredText] = useState(false);
  const [hasOverflowingText, setHasOverflowingText] = useState(false);
  const [isTextExpanded, setIsTextExpanded] = useState(false);

  useEffect(() => {
    setHasMeasuredText(false);
    setHasOverflowingText(false);
    setIsTextExpanded(false);
  }, [id, text]);

  return (
    <View style={[styles.card, style]}>
      <View style={styles.headerRow}>
        <Pressable
          disabled={!onAuthorPress}
          onPress={() => onAuthorPress?.(author)}
          style={({ pressed }) => [
            styles.authorBlock,
            pressed && styles.authorBlockPressed,
          ]}
        >
          <Avatar size={40} user={author} />

          <View style={styles.authorMeta}>
            <Text numberOfLines={1} style={styles.displayName}>
              {author.displayName}
            </Text>
            <Text numberOfLines={1} style={styles.timestamp}>
              • {displayTime}
            </Text>
            {hasBeenUpdated ? (
              <Ionicons color={COLORS.muted} name="time-outline" size={11} />
            ) : null}
            {isOwner ? (
              <View style={styles.ownerBadge}>
                <Text style={styles.ownerBadgeText}>
                  {t("article_owner_badge")}
                </Text>
              </View>
            ) : null}
            {isPinned && showPinnedBadge ? (
              <View style={styles.pinnedBadge}>
                <Ionicons color={COLORS.primary} name="pin" size={10} />
                <Text style={styles.pinnedBadgeText}>
                  {t("article_pinned_badge")}
                </Text>
              </View>
            ) : null}
          </View>
        </Pressable>

        <MoreOptionButton
          isOwner={isOwner}
          onPress={(anchor) => onMorePress?.(id, anchor)}
          style={styles.moreButton}
        />
      </View>

      {mentionedUsers.length > 0 ? (
        <View style={styles.tagsRow}>
          {mentionedUsers.map((user) => (
            <View key={user.username} style={styles.tagChip}>
              <Avatar size={16} user={user} />
              <Text numberOfLines={1} style={styles.tagText}>
                {formatUsername(user.username)}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {text ? (
        <View>
          <Text
            numberOfLines={
              hasMeasuredText && hasOverflowingText && !isTextExpanded
                ? MAX_COLLAPSED_TEXT_LINES
                : undefined
            }
            onTextLayout={(event) => {
              if (hasMeasuredText) {
                return;
              }

              setHasOverflowingText(
                event.nativeEvent.lines.length > MAX_COLLAPSED_TEXT_LINES,
              );
              setHasMeasuredText(true);
            }}
            style={styles.bodyText}
          >
            {text}
          </Text>

          {hasMeasuredText && hasOverflowingText && !isTextExpanded ? (
            <Pressable
              onPress={() => setIsTextExpanded(true)}
              style={({ pressed }) => [
                styles.readMoreButton,
                pressed && styles.readMoreButtonPressed,
              ]}
            >
              <Text style={styles.readMoreText}>{t("article_read_more")}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <ArticleMediaGallery
        isMediaVisible={isMediaVisible}
        mediaFiles={mediaFiles}
        onMediaPress={(mediaIndex) => onMediaPress?.(id, mediaIndex)}
      />

      <InteractionBar
        commentCount={commentNumber}
        isSaved={isSaved}
        isShared={isShared}
        reaction={reaction}
        reactionCount={reactionNumber}
        saveCount={saveNumber}
        shareCount={shareNumber}
        style={styles.metricsRow}
        onCommentPress={() => onCommentPress?.(id)}
        onReactionPickerVisibilityChange={onReactionPickerVisibilityChange}
        onReactionPress={() => onReactionPress?.(id)}
        onReactionSelect={(nextReaction) =>
          onReactionSelect?.(id, nextReaction)
        }
        onSavePress={() => onSavePress?.(id)}
        onSharePress={() => onSharePress?.(id)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#2D3748",
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 17,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  authorBlock: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingRight: 12,
  },
  authorBlockPressed: {
    opacity: 0.8,
  },
  avatarBorder: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(59, 130, 246, 0.3)",
    backgroundColor: "rgba(59, 130, 246, 0.2)",
  },
  avatarFallback: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#11456A",
  },
  avatarInitials: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
  },
  authorMeta: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  displayName: {
    color: COLORS.primary,
    fontSize: 16,
    fontWeight: "700",
    flexShrink: 1,
  },
  timestamp: {
    color: COLORS.muted,
    fontSize: 12,
    flexShrink: 1,
  },
  ownerBadge: {
    borderRadius: 999,
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  ownerBadgeText: {
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: "700",
  },
  pinnedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 999,
    backgroundColor: "rgba(59, 130, 246, 0.12)",
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  pinnedBadgeText: {
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: "700",
  },
  moreButton: {
    marginTop: 2,
  },
  tagsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingVertical: 4,
  },
  tagChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#2D3748",
    backgroundColor: "#1B2331",
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  tagText: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "500",
  },
  bodyText: {
    color: COLORS.muted,
    fontSize: 14,
    textAlign: "justify",
    fontFamily: "SpaceGrotesk-Regular",
  },
  readMoreButton: {
    alignSelf: "flex-start",
    marginTop: 4,
  },
  readMoreButtonPressed: {
    opacity: 0.72,
  },
  readMoreText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: "700",
  },
  mediaFrame: {
    overflow: "hidden",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#2D3748",
    backgroundColor: "#0B1220",
    padding: GALLERY_GAP,
  },
  mediaRow: {
    flex: 1,
    flexDirection: "row",
    gap: GALLERY_GAP,
  },
  mediaColumn: {
    flex: 1,
    gap: GALLERY_GAP,
  },
  mediaTile: {
    overflow: "hidden",
    borderRadius: 20,
    backgroundColor: "#1E293B",
  },
  mediaTilePressed: {
    opacity: 0.96,
  },
  mediaImage: {
    width: "100%",
    height: "100%",
  },
  videoControls: {
    position: "absolute",
    right: 12,
    bottom: 12,
    flexDirection: "row",
    gap: 8,
  },
  mediaControlButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(15, 23, 42, 0.62)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.14)",
  },
  mediaControlButtonPressed: {
    opacity: 0.78,
  },
  videoPlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: "#091321",
  },
  audioPlaceholder: {
    flex: 1,
    justifyContent: "space-between",
    backgroundColor: "#111827",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 14,
  },
  singleAudioFrame: {
    minHeight: 128,
  },
  singleAudioTile: {
    flex: 1,
  },
  audioHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  audioLabelGroup: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  audioTitle: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "700",
  },
  audioSubtitle: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 2,
  },
  audioPlayButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primary,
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
  videoPlaceholderText: {
    color: COLORS.muted,
    fontSize: 14,
    fontWeight: "600",
  },
  mediaOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(15, 23, 35, 0.62)",
  },
  mediaOverlayText: {
    color: COLORS.white,
    fontSize: 24,
    fontWeight: "700",
  },
  metricsRow: {
    paddingTop: 8,
  },
});
