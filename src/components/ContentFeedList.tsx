import {
  FlatList,
  type FlatListProps,
  type StyleProp,
  type ViewStyle,
  type ViewToken,
  type ViewabilityConfig,
} from "react-native";
import type { ArticleReaction } from "./ArticleCard";
import {
  ArticleCard,
  type ArticleCardProps,
  type ArticleUser,
} from "./ArticleCard";
import { ShareArticle } from "./ShareArticle";
import type { MoreOptionAnchor } from "./MoreOptionButton";
import type { ContentFeedEntry } from "../utils/content-feed";

type ContentFeedListProps = {
  bounces?: boolean;
  contentContainerStyle?: StyleProp<ViewStyle>;
  entries: ContentFeedEntry[];
  ListEmptyComponent?: FlatListProps<ContentFeedEntry>["ListEmptyComponent"];
  ListFooterComponent?: FlatListProps<ContentFeedEntry>["ListFooterComponent"];
  ListHeaderComponent?: FlatListProps<ContentFeedEntry>["ListHeaderComponent"];
  onArticleMorePress?: (
    entry: ContentFeedEntry,
    anchor: MoreOptionAnchor,
  ) => void;
  onAuthorPress?: (author: ArticleUser, entry: ContentFeedEntry) => void;
  onCommentPress?: (entry: ContentFeedEntry) => void;
  onMediaPress?: (entry: ContentFeedEntry, mediaIndex: number) => void;
  onEndReached?: () => void;
  onEntryReactionPress?: (entry: ContentFeedEntry) => void;
  onEntryReactionSelect?: (
    entry: ContentFeedEntry,
    reaction: ArticleReaction,
  ) => void;
  onEntrySavePress?: (entry: ContentFeedEntry) => void;
  onEntrySharePress?: (entry: ContentFeedEntry) => void;
  onEntryPickerVisibilityChange?: (visible: boolean) => void;
  onShareEntryMorePress?: (
    entry: Extract<ContentFeedEntry, { kind: "share" }>,
    anchor: MoreOptionAnchor,
  ) => void;
  onViewableItemsChanged?: ({
    viewableItems,
  }: {
    viewableItems: Array<ViewToken>;
  }) => void;
  scrollEnabled?: boolean;
  showPinnedBadge?: boolean;
  showsVerticalScrollIndicator?: boolean;
  style?: StyleProp<ViewStyle>;
  viewabilityConfig?: ViewabilityConfig;
  visibleEntryIds?: Set<string>;
};

export function ContentFeedList({
  bounces = false,
  contentContainerStyle,
  entries,
  ListEmptyComponent,
  ListFooterComponent,
  ListHeaderComponent,
  onArticleMorePress,
  onAuthorPress,
  onCommentPress,
  onMediaPress,
  onEndReached,
  onEntryReactionPress,
  onEntryReactionSelect,
  onEntrySavePress,
  onEntrySharePress,
  onEntryPickerVisibilityChange,
  onShareEntryMorePress,
  onViewableItemsChanged,
  scrollEnabled = true,
  showPinnedBadge = false,
  showsVerticalScrollIndicator = false,
  style,
  viewabilityConfig,
  visibleEntryIds = new Set<string>(),
}: ContentFeedListProps) {
  return (
    <FlatList
      ListEmptyComponent={ListEmptyComponent}
      ListFooterComponent={ListFooterComponent}
      ListHeaderComponent={ListHeaderComponent}
      bounces={bounces}
      contentContainerStyle={contentContainerStyle}
      data={entries}
      keyExtractor={(item) => item.id}
      onEndReached={onEndReached}
      onEndReachedThreshold={0.6}
      onViewableItemsChanged={onViewableItemsChanged}
      renderItem={({ item }) =>
        item.kind === "article" ? (
          <ArticleCard
            {...item.article}
            isMediaVisible={visibleEntryIds.has(item.id)}
            showPinnedBadge={showPinnedBadge}
            onAuthorPress={(author) => onAuthorPress?.(author, item)}
            onCommentPress={() => onCommentPress?.(item)}
            onMediaPress={(_, mediaIndex) => onMediaPress?.(item, mediaIndex)}
            onMorePress={(_, anchor) => onArticleMorePress?.(item, anchor)}
            onReactionPickerVisibilityChange={onEntryPickerVisibilityChange}
            onReactionPress={() => onEntryReactionPress?.(item)}
            onReactionSelect={(_, reaction) =>
              onEntryReactionSelect?.(item, reaction)
            }
            onSavePress={() => onEntrySavePress?.(item)}
            onSharePress={() => onEntrySharePress?.(item)}
          />
        ) : (
          <ShareArticle
            article={{
              ...item.article,
              showPinnedBadge,
              onCommentPress: () => onCommentPress?.(item),
              onMediaPress: (_, mediaIndex) => onMediaPress?.(item, mediaIndex),
              onMorePress: (_, anchor) => onArticleMorePress?.(item, anchor),
              onReactionPickerVisibilityChange: onEntryPickerVisibilityChange,
              onReactionPress: () => onEntryReactionPress?.(item),
              onReactionSelect: (_, reaction) =>
                onEntryReactionSelect?.(item, reaction),
              onSavePress: () => onEntrySavePress?.(item),
              onSharePress: () => onEntrySharePress?.(item),
            }}
            onArticleAuthorPress={(author) => onAuthorPress?.(author, item)}
            onMorePress={(_, anchor) => onShareEntryMorePress?.(item, anchor)}
            onSharerPress={(author) => onAuthorPress?.(author, item)}
            shareId={item.shareId}
            shareMessage={item.shareMessage}
            sharedAt={item.sharedAt}
            sharer={item.sharer}
          />
        )
      }
      scrollEnabled={scrollEnabled}
      showsVerticalScrollIndicator={showsVerticalScrollIndicator}
      style={style}
      viewabilityConfig={viewabilityConfig}
    />
  );
}
