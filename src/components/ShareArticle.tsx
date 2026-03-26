import { Ionicons } from "@expo/vector-icons";
import type { StyleProp, ViewStyle } from "react-native";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { InteractionBar } from "./InteractionBar";
import { MoreOptionButton, type MoreOptionAnchor } from "./MoreOptionButton";
import { useAppLanguage } from "../i18n";
import { COLORS } from "../theme";
import { formatRelativeTime } from "../utils/format-time";
import type {
  ArticleCardProps,
  ArticleMediaFile,
  ArticleUser,
} from "./ArticleCard";

type ShareArticleProps = {
  article: Omit<ArticleCardProps, "style">;
  onArticleAuthorPress?: (author: ArticleUser) => void;
  shareId: number;
  sharedAt: string;
  onSharerPress?: (sharer: ArticleUser) => void;
  sharer: ArticleUser;
  shareMessage?: string | null;
  style?: StyleProp<ViewStyle>;
  onMorePress?: (id: number, anchor: MoreOptionAnchor) => void;
};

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

function getPrimaryMedia(mediaFiles: ArticleMediaFile[]) {
  return [...mediaFiles].sort(
    (left, right) => left.sortOrder - right.sortOrder,
  )[0];
}

export function ShareArticle({
  article,
  onArticleAuthorPress,
  shareId,
  sharedAt,
  onSharerPress,
  sharer,
  shareMessage,
  style,
  onMorePress,
}: ShareArticleProps) {
  const { t } = useAppLanguage();
  const primaryMedia = getPrimaryMedia(article.mediaFiles);
  const isImageMedia = primaryMedia?.type.toLowerCase().startsWith("image");
  const articleTime = formatRelativeTime(
    article.updatedAt || article.createdAt,
    t,
  );
  const shareTime = formatRelativeTime(sharedAt, t);

  return (
    <View style={[styles.card, style]}>
      <View style={styles.shareHeaderRow}>
        <Pressable
          disabled={!onSharerPress}
          onPress={() => onSharerPress?.(sharer)}
          style={({ pressed }) => [
            styles.shareAuthorBlock,
            pressed && styles.authorBlockPressed,
          ]}
        >
          <Avatar size={40} user={sharer} />

          <View style={styles.shareHeaderMeta}>
            <View style={styles.shareTopRow}>
              <Text numberOfLines={1} style={styles.shareDisplayName}>
                {sharer.displayName}
              </Text>
              <View style={styles.shareBadge}>
                <Ionicons
                  color={COLORS.subtle}
                  name="share-social-outline"
                  size={10}
                />
                <Text style={styles.shareBadgeText}>
                  {t("search_share_badge")}
                </Text>
              </View>
              <Text numberOfLines={1} style={styles.shareTimestamp}>
                • {shareTime}
              </Text>
            </View>
          </View>
        </Pressable>

        <MoreOptionButton
          onPress={(anchor) => onMorePress?.(shareId, anchor)}
          style={styles.moreButton}
        />
      </View>

      {shareMessage ? (
        <Text style={styles.sharedText}>{shareMessage}</Text>
      ) : null}

      <View style={styles.articleShell}>
        <View style={styles.articleInner}>
          <View style={styles.articleHeaderRow}>
            <Pressable
              disabled={!onArticleAuthorPress}
              onPress={() => onArticleAuthorPress?.(article.author)}
              style={({ pressed }) => [
                styles.articleAuthorBlock,
                pressed && styles.authorBlockPressed,
              ]}
            >
              <Avatar size={40} user={article.author} />

              <View style={styles.articleAuthorMeta}>
                <View style={styles.articleTopRow}>
                  <Text numberOfLines={1} style={styles.articleAuthorName}>
                    {article.author.displayName || article.author.username}
                  </Text>
                  <Text numberOfLines={1} style={styles.articleTimestamp}>
                    • {articleTime}
                  </Text>
                  <Ionicons
                    color={COLORS.muted}
                    name="time-outline"
                    size={11}
                  />
                  {article.isPinned && article.showPinnedBadge ? (
                    <View style={styles.pinnedBadge}>
                      <Ionicons color={COLORS.primary} name="pin" size={10} />
                      <Text style={styles.pinnedBadgeText}>
                        {t("article_pinned_badge")}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>
            </Pressable>

            <MoreOptionButton
              isOwner={article.isOwner}
              onPress={(anchor) => article.onMorePress?.(article.id, anchor)}
              style={styles.moreButton}
            />
          </View>

          {article.mentionedUsers.length > 0 ? (
            <View style={styles.tagsRow}>
              {article.mentionedUsers.map((user) => (
                <View key={user.username} style={styles.tagChip}>
                  <Avatar size={16} user={user} />
                  <Text numberOfLines={1} style={styles.tagText}>
                    {formatUsername(user.username)}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}

          {article.text ? (
            <Text numberOfLines={3} style={styles.articleText}>
              {article.text}
            </Text>
          ) : null}

          {primaryMedia ? (
            <Pressable
              disabled={!article.onMediaPress}
              onPress={() => article.onMediaPress?.(article.id, 0)}
              style={({ pressed }) => [
                styles.mediaFrame,
                pressed && article.onMediaPress && styles.mediaFramePressed,
              ]}
            >
              {isImageMedia ? (
                <Image
                  source={{ uri: primaryMedia.url }}
                  style={styles.mediaImage}
                />
              ) : (
                <View style={styles.videoPlaceholder}>
                  <Ionicons color={COLORS.primary} name="videocam" size={30} />
                  <Text style={styles.videoPlaceholderText}>
                    {t("common_video")}
                  </Text>
                </View>
              )}
            </Pressable>
          ) : null}

          <InteractionBar
            commentCount={article.commentNumber}
            isSaved={article.isSaved}
            isShared={article.isShared}
            reaction={article.reaction}
            reactionCount={article.reactionNumber}
            saveCount={article.saveNumber}
            shareCount={article.shareNumber}
            style={styles.metricsRow}
            onCommentPress={() => article.onCommentPress?.(article.id)}
            onReactionPickerVisibilityChange={
              article.onReactionPickerVisibilityChange
            }
            onReactionPress={() => article.onReactionPress?.(article.id)}
            onReactionSelect={(nextReaction) =>
              article.onReactionSelect?.(article.id, nextReaction)
            }
            onSavePress={() => article.onSavePress?.(article.id)}
            onSharePress={() => article.onSharePress?.(article.id)}
          />
        </View>
      </View>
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
  shareHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  shareAuthorBlock: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingRight: 12,
  },
  shareHeaderMeta: {
    flex: 1,
    justifyContent: "center",
  },
  authorBlockPressed: {
    opacity: 0.8,
  },
  shareTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  shareDisplayName: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 20,
  },
  shareBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 8,
    backgroundColor: "rgba(30, 41, 59, 0.5)",
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  shareBadgeText: {
    color: COLORS.subtle,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.5,
    lineHeight: 15,
    textTransform: "uppercase",
  },
  shareTimestamp: {
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 16,
  },
  moreButton: {
    marginTop: 2,
  },
  sharedText: {
    color: "#E2E8F0",
    fontSize: 14,
    lineHeight: 20,
  },
  articleShell: {
    overflow: "hidden",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#2D3748",
  },
  articleInner: {
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 0,
  },
  articleHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  articleAuthorBlock: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingRight: 12,
  },
  articleAuthorMeta: {
    flex: 1,
    justifyContent: "center",
  },
  articleTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  articleAuthorName: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 14,
  },
  articleTimestamp: {
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 12,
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
    lineHeight: 14,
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
    lineHeight: 15,
  },
  articleText: {
    color: COLORS.muted,
    fontSize: 12.5,
    lineHeight: 18,
  },
  mediaFrame: {
    overflow: "hidden",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#2D3748",
    backgroundColor: "#1E293B",
  },
  mediaFramePressed: {
    opacity: 0.96,
  },
  mediaImage: {
    width: "100%",
    aspectRatio: 2560 / 1440,
  },
  videoPlaceholder: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 40,
    gap: 8,
  },
  videoPlaceholderText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: "700",
  },
  metricsRow: {
    paddingTop: 8,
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
});
