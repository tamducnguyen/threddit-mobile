import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { CreateStoryItem } from "./CreateStoryItem";
import { StoryItem, type StoryUser } from "./StoryItem";
import type { ArticleMediaFile, ArticleReaction } from "./ArticleCard";

export type StoryRailItem = {
  active?: boolean;
  createdAt: string;
  id: number | string;
  isOwner?: boolean;
  isPinned?: boolean;
  mediaFiles: ArticleMediaFile[];
  onPress?: () => void;
  reaction?: ArticleReaction | null;
  source?: "current" | "pinned";
  text?: string | null;
  user: StoryUser;
};

type StoriesRailProps = {
  createLabel?: string;
  dedupeByUser?: boolean;
  isLoadingMore?: boolean;
  onCreatePress?: () => void;
  onEndReached?: () => void;
  showCreateItem?: boolean;
  stories: StoryRailItem[];
  style?: StyleProp<ViewStyle>;
};

type StoriesRailListItem =
  | {
      id: string;
      kind: "create";
    }
  | ({
      kind: "story";
    } & StoryRailItem);

export function StoriesRail({
  createLabel,
  dedupeByUser = true,
  isLoadingMore = false,
  onCreatePress,
  onEndReached,
  showCreateItem = true,
  stories,
  style,
}: StoriesRailProps) {
  const seen = new Set<string>();
  const storyItems = stories.reduce<StoriesRailListItem[]>((acc, story) => {
    if (dedupeByUser) {
      const username = story.user.username;

      if (seen.has(username)) {
        return acc;
      }

      seen.add(username);
    }

    acc.push({
      ...story,
      kind: "story",
    });

    return acc;
  }, []);

  const data: StoriesRailListItem[] = showCreateItem
    ? [{ id: "__create__", kind: "create" }, ...storyItems]
    : storyItems;

  return (
    <View style={style}>
      <FlatList
        data={data}
        horizontal
        contentContainerStyle={styles.content}
        keyExtractor={(item) => `${item.kind}-${item.id}`}
        onEndReached={onEndReached}
        onEndReachedThreshold={0.8}
        ListFooterComponent={
          isLoadingMore ? (
            <View style={styles.loaderWrap}>
              <ActivityIndicator color="#3B82F6" size="small" />
            </View>
          ) : null
        }
        renderItem={({ item }) =>
          item.kind === "create" ? (
            <CreateStoryItem label={createLabel} onPress={onCreatePress} />
          ) : (
            <StoryItem
              active={item.active}
              createdAt={item.createdAt}
              mediaFiles={item.mediaFiles}
              text={item.text}
              user={item.user}
              onPress={item.onPress}
            />
          )
        }
        ItemSeparatorComponent={Separator}
        showsHorizontalScrollIndicator={false}
      />
    </View>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  content: {
    alignItems: "center",
    paddingHorizontal: 16,
  },
  separator: {
    width: 12,
  },
  loaderWrap: {
    width: 40,
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
  },
});
