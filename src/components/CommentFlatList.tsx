import type { ReactElement } from "react";
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  View,
  type FlatListProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useAppLanguage } from "../i18n";
import { COLORS } from "../theme";
import { CommentCard, type CommentCardProps } from "./CommentCard";

type CommentFlatListProps = {
  comments: CommentCardProps[];
  commentContainerStyle?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  emptyText?: string;
  isLoadingMore?: boolean;
  ListFooterComponent?: FlatListProps<CommentCardProps>["ListFooterComponent"];
  ListHeaderComponent?: FlatListProps<CommentCardProps>["ListHeaderComponent"];
  onEndReached?: () => void;
  onRefresh?: () => void;
  refreshing?: boolean;
  scrollEnabled?: boolean;
  showsVerticalScrollIndicator?: boolean;
  style?: StyleProp<ViewStyle>;
};

function EmptyState({ text }: { text: string }) {
  return (
    <View style={styles.emptyState}>
      <Text style={styles.emptyStateText}>{text}</Text>
    </View>
  );
}

function LoadingFooter() {
  return (
    <View style={styles.loadingFooter}>
      <ActivityIndicator color={COLORS.primary} size="small" />
    </View>
  );
}

export function CommentFlatList({
  comments,
  commentContainerStyle,
  contentContainerStyle,
  emptyText,
  isLoadingMore = false,
  ListFooterComponent,
  ListHeaderComponent,
  onEndReached,
  onRefresh,
  refreshing = false,
  scrollEnabled = true,
  showsVerticalScrollIndicator = false,
  style,
}: CommentFlatListProps) {
  const { t } = useAppLanguage();
  const resolvedEmptyText = emptyText ?? t("common_no_comments");
  const resolvedFooterComponent = isLoadingMore ? (
    <LoadingFooter />
  ) : (
    (ListFooterComponent as ReactElement | null)
  );

  return (
    <FlatList
      contentContainerStyle={[styles.contentContainer, contentContainerStyle]}
      data={comments}
      keyExtractor={(item) => `${item.id}`}
      keyboardShouldPersistTaps="handled"
      ListEmptyComponent={<EmptyState text={resolvedEmptyText} />}
      ListFooterComponent={resolvedFooterComponent}
      ListHeaderComponent={ListHeaderComponent}
      refreshing={refreshing}
      renderItem={({ item }) => (
        <View style={commentContainerStyle}>
          <CommentCard {...item} />
        </View>
      )}
      scrollEnabled={scrollEnabled}
      showsVerticalScrollIndicator={showsVerticalScrollIndicator}
      style={style}
      onEndReached={onEndReached}
      onEndReachedThreshold={0.8}
      onRefresh={onRefresh}
    />
  );
}

const styles = StyleSheet.create({
  contentContainer: {
    flexGrow: 1,
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  emptyStateText: {
    color: COLORS.subtle,
    fontSize: 14,
    textAlign: "center",
  },
  loadingFooter: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 12,
    paddingBottom: 24,
  },
});
