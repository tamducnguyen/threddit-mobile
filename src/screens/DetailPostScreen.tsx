import { useEffect, useMemo, useRef, useState } from "react";
import * as ImagePicker from "expo-image-picker";
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { blockUser } from "../api/block";
import {
  createComment,
  deleteComment,
  getCommentDetail,
  updateComment,
} from "../api/comment";
import {
  createContentReaction,
  deleteContent,
  deleteContentReaction,
  getContentDetail,
  saveContent,
  unshareContent,
  unsaveContent,
  updateContentReaction,
} from "../api/content";
import {
  searchFriends,
  type SearchFriendsResult,
} from "../api/friendship";
import {
  requestContentUpload,
  uploadMediaFile,
  type LocalUploadMediaFile,
} from "../api/storage";
import {
  ArticleCard,
  BackButton,
  CommentComposer,
  CommentFlatList,
  MoreOptionPopover,
  SharePopup,
  type ArticleCardProps,
  type ArticleReaction,
  type ArticleUser,
  type CommentCardProps,
  type CommentComposerAttachment,
  type CommentComposerMentionUser,
  type MoreOptionAnchor,
} from "../components";
import { useContentComments } from "../hooks/useContentComments";
import { useSharePopup } from "../hooks/useSharePopup";
import { useAppLanguage } from "../i18n";
import { COLORS, TITLE_FONT } from "../theme";

type DetailPostScreenProps = {
  article: Omit<ArticleCardProps, "style">;
  initialCommentId?: number | null;
  onBack: () => void;
  onOpenEditContent: (payload: {
    article: Omit<ArticleCardProps, "style">;
    contentId: number;
    initialText?: string | null;
  }) => void;
  onOpenMediaViewer: (payload: {
    author: ArticleCardProps["author"];
    createdAt: string;
    initialIndex: number;
    mediaFiles: ArticleCardProps["mediaFiles"];
    updatedAt: string;
  }) => void;
};

type ComposerMode =
  | { type: "create" }
  | { comment: CommentCardProps; type: "edit" }
  | { comment: CommentCardProps; type: "reply" };

type ActiveMoreOption =
  | { anchor: MoreOptionAnchor; source: "article" }
  | { anchor: MoreOptionAnchor; comment: CommentCardProps; source: "comment" }
  | null;

type ActiveShareTarget = {
  contentId: number;
} | null;

function normalizeLocalMediaType(asset: ImagePicker.ImagePickerAsset) {
  if (asset.mimeType?.trim()) {
    return asset.mimeType.trim().toLowerCase();
  }

  if (asset.type?.trim()) {
    return asset.type.trim().toLowerCase();
  }

  return "image";
}

function mapAttachmentType(
  mimeType: string,
): CommentComposerAttachment["type"] {
  if (mimeType.startsWith("video")) {
    return "video";
  }

  if (mimeType.startsWith("audio")) {
    return "audio";
  }

  return "image";
}

function toComposerMentionUser(user: ArticleUser): CommentComposerMentionUser {
  return {
    avatarUrl: user.avatarUrl,
    displayName: user.displayName,
    username: user.username,
  };
}

function toComposerMentionUserFromFriendItem(
  item: SearchFriendsResult["friendList"][number],
): CommentComposerMentionUser {
  return {
    avatarUrl: typeof item.avatarUrl === "string" ? item.avatarUrl : "",
    displayName: typeof item.displayName === "string" ? item.displayName : "",
    username: typeof item.username === "string" ? item.username : "",
  };
}

function getAttachmentFromComment(
  comment: CommentCardProps,
): CommentComposerAttachment | null {
  const mediaFile = [...comment.mediaFiles].sort(
    (left, right) => left.sortOrder - right.sortOrder,
  )[0];

  if (!mediaFile) {
    return null;
  }

  return {
    isRemote: true,
    type: mediaFile.type,
    uri: mediaFile.url,
  };
}

function dedupeMentionResults(items: CommentComposerMentionUser[]) {
  const seenUsernames = new Set<string>();

  return items.filter((item) => {
    const usernameKey = item.username.trim().toLowerCase();

    if (seenUsernames.has(usernameKey)) {
      return false;
    }

    seenUsernames.add(usernameKey);
    return true;
  });
}

function getMentionUsersFromComment(comment: CommentCardProps) {
  return comment.mentionedUsers.map((user) => ({
    avatarUrl: user.avatarUrl,
    displayName: user.displayName || user.username,
    username: user.username,
  }));
}

function areUsernameListsEqual(left: string[], right: string[]) {
  if (left.length !== right.length) {
    return false;
  }

  const sortedLeft = [...left].sort();
  const sortedRight = [...right].sort();

  return sortedLeft.every((value, index) => value === sortedRight[index]);
}

function areAttachmentsEqual(
  left: CommentComposerAttachment | null,
  right: CommentComposerAttachment | null,
) {
  if (!left && !right) {
    return true;
  }

  if (!left || !right) {
    return false;
  }

  return (
    left.isRemote === right.isRemote &&
    left.type === right.type &&
    left.uri === right.uri
  );
}

export function DetailPostScreen({
  article,
  initialCommentId = null,
  onBack,
  onOpenEditContent,
  onOpenMediaViewer,
}: DetailPostScreenProps) {
  const { t } = useAppLanguage();
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  const isMountedRef = useRef(true);
  const loadingMoreMentionsRef = useRef(false);
  const createDraftRef = useRef<{
    attachment: CommentComposerAttachment | null;
    mentionedUsers: CommentComposerMentionUser[];
    text: string;
  }>({
    attachment: null,
    mentionedUsers: [],
    text: "",
  });

  const [currentArticle, setCurrentArticle] = useState(article);
  const [commentDraft, setCommentDraft] = useState("");
  const [composerAttachment, setComposerAttachment] =
    useState<CommentComposerAttachment | null>(null);
  const [composerMode, setComposerMode] = useState<ComposerMode>({
    type: "create",
  });
  const [activeComposerPanel, setActiveComposerPanel] = useState<
    "emoji" | "mentions" | null
  >(null);
  const [mentionedUsers, setMentionedUsers] = useState<
    CommentComposerMentionUser[]
  >([]);
  const [mentionQuery, setMentionQuery] = useState("");
  const [mentionResults, setMentionResults] = useState<
    CommentComposerMentionUser[]
  >([]);
  const [mentionCursor, setMentionCursor] = useState<string | null>(null);
  const [mentionError, setMentionError] = useState<string | null>(null);
  const [isLoadingMoreMentions, setIsLoadingMoreMentions] = useState(false);
  const [isMentionLoading, setIsMentionLoading] = useState(false);
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [activeMoreOption, setActiveMoreOption] =
    useState<ActiveMoreOption>(null);

  useEffect(() => {
    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    setCurrentArticle(article);
  }, [article]);

  useEffect(() => {
    if (composerMode.type === "create") {
      createDraftRef.current = {
        attachment: composerAttachment,
        mentionedUsers,
        text: commentDraft,
      };
    }
  }, [commentDraft, composerAttachment, composerMode, mentionedUsers]);

  const resetMentionState = () => {
    setMentionCursor(null);
    setMentionError(null);
    setMentionQuery("");
    setMentionResults([]);
  };

  const restoreCreateDraft = () => {
    setComposerMode({ type: "create" });
    setCommentDraft(createDraftRef.current.text);
    setComposerAttachment(createDraftRef.current.attachment);
    setMentionedUsers(createDraftRef.current.mentionedUsers);
    setActiveComposerPanel(null);
    resetMentionState();
  };

  const clearComposer = () => {
    createDraftRef.current = {
      attachment: null,
      mentionedUsers: [],
      text: "",
    };
    setComposerMode({ type: "create" });
    setCommentDraft("");
    setComposerAttachment(null);
    setMentionedUsers([]);
    setActiveComposerPanel(null);
    resetMentionState();
  };

  const enterReplyMode = (comment: CommentCardProps) => {
    setComposerMode({
      comment,
      type: "reply",
    });
    setCommentDraft("");
    setComposerAttachment(null);
    setMentionedUsers([]);
    setActiveComposerPanel(null);
    resetMentionState();
  };

  const enterEditMode = (comment: CommentCardProps) => {
    setComposerMode({
      comment,
      type: "edit",
    });
    setCommentDraft(comment.text ?? "");
    setComposerAttachment(getAttachmentFromComment(comment));
    setMentionedUsers(getMentionUsersFromComment(comment));
    setActiveComposerPanel(null);
    resetMentionState();
  };

  const {
    activeShareTarget,
    closeSharePopup,
    isShareSubmitting,
    openSharePopup,
    setShareMessage,
    shareMessage,
    submitShare,
  } = useSharePopup<Exclude<ActiveShareTarget, null>>({
    onError: (error) => {
      Alert.alert(
        t("common_share_failed"),
        error instanceof Error ? error.message : t("common_retry_message"),
      );
    },
    onSuccess: () => {
      setCurrentArticle((currentValue) => ({
        ...currentValue,
        isShared: true,
        shareNumber: currentValue.shareNumber + 1,
      }));
    },
  });

  const {
    currentProfile,
    findComment,
    flatComments,
    isInitialLoading,
    isListScrollEnabled,
    isLoadingMore,
    isRefreshing,
    insertComment,
    loadMoreComments,
    refresh,
    removeComment,
    replaceComment,
    upsertComment,
  } = useContentComments({
    contentId: article.id,
    onCommentCountChange: (delta) => {
      setCurrentArticle((currentValue) => ({
        ...currentValue,
        commentNumber: Math.max(0, currentValue.commentNumber + delta),
      }));
    },
    onCommentMorePress: (comment, anchor) => {
      Keyboard.dismiss();
      setActiveMoreOption({
        anchor,
        comment,
        source: "comment",
      });
    },
    onReplyPress: (comment) => {
      enterReplyMode(comment);
    },
  });

  const refreshArticleDetail = async (showError = true) => {
    try {
      const detail = await getContentDetail(article.id);

      if (!isMountedRef.current) {
        return false;
      }

      setCurrentArticle(detail);
      return true;
    } catch (error) {
      if (showError) {
        Alert.alert(
          t("detail_load_post_failed"),
          error instanceof Error ? error.message : t("common_retry_message"),
        );
      }
      return false;
    }
  };

  useEffect(() => {
    void refreshArticleDetail();
  }, [article.id]);

  useEffect(() => {
    if (!initialCommentId) {
      return;
    }

    let isCancelled = false;

    const loadTargetComment = async () => {
      try {
        const targetComment = await getCommentDetail(initialCommentId);

        if (!isMountedRef.current || isCancelled) {
          return;
        }

        const commentChain: Array<typeof targetComment> = [];
        let currentComment: typeof targetComment | null = targetComment;

        while (currentComment) {
          commentChain.unshift(currentComment);
          currentComment = currentComment.parentComment;
        }

        commentChain.forEach((comment) => {
          const existingComment = findComment(comment.id);

          if (existingComment) {
            replaceComment(comment);
            return;
          }

          upsertComment(comment);
        });
      } catch (error) {
        if (!isMountedRef.current || isCancelled) {
          return;
        }

        Alert.alert(
          t("detail_load_comments_failed"),
          error instanceof Error ? error.message : t("common_retry_message"),
        );
      }
    };

    void loadTargetComment();

    return () => {
      isCancelled = true;
    };
  }, [findComment, initialCommentId, replaceComment, upsertComment]);

  useEffect(() => {
    if (activeComposerPanel !== "mentions") {
      return;
    }

    let isCancelled = false;

    const timeoutId = setTimeout(async () => {
      if (!isMountedRef.current || isCancelled) {
        return;
      }

      setIsMentionLoading(true);
      setMentionError(null);

      try {
        const response = await searchFriends({ key: mentionQuery });

        if (!isMountedRef.current || isCancelled) {
          return;
        }

        setMentionResults(
          dedupeMentionResults(
            response.friendList.map((item) =>
              toComposerMentionUserFromFriendItem(item),
            ),
          ),
        );
        setMentionCursor(response.cursor);
      } catch (error) {
        if (!isMountedRef.current || isCancelled) {
          return;
        }

        setMentionResults([]);
        setMentionCursor(null);
        setMentionError(
          error instanceof Error ? error.message : t("common_load_suggestions_failed"),
        );
      } finally {
        if (isMountedRef.current && !isCancelled) {
          setIsMentionLoading(false);
        }
      }
    }, 500);

    return () => {
      isCancelled = true;
      clearTimeout(timeoutId);
    };
  }, [activeComposerPanel, mentionQuery]);

  const composerModeLabel =
    composerMode.type === "reply"
      ? t("common_reply_to", {
          name: composerMode.comment.commenter.displayName,
        })
      : composerMode.type === "edit"
        ? t("common_edit_comment")
        : null;

  const currentShareUser = useMemo(
    () => ({
      avatarUrl: currentProfile?.avatarUrl ?? "",
      displayName: currentProfile?.displayName || t("common_you"),
    }),
    [currentProfile, t],
  );

  const handleRefresh = async () => {
    const [articleRefresh, commentsRefresh] = await Promise.allSettled([
      refreshArticleDetail(false),
      refresh(),
    ]);

    if (
      articleRefresh.status === "rejected" &&
      commentsRefresh.status !== "rejected"
    ) {
      Alert.alert(
        t("detail_refresh_post_failed"),
        articleRefresh.reason instanceof Error
          ? articleRefresh.reason.message
          : t("common_retry_message"),
      );
    }
  };

  const loadMoreMentions = async () => {
    if (
      activeComposerPanel !== "mentions" ||
      !mentionCursor ||
      loadingMoreMentionsRef.current
    ) {
      return;
    }

    loadingMoreMentionsRef.current = true;
    setIsLoadingMoreMentions(true);

    try {
      const response = await searchFriends({
        cursor: mentionCursor,
        key: mentionQuery,
      });

      if (!isMountedRef.current) {
        return;
      }

      setMentionResults((currentResults) =>
        dedupeMentionResults([
          ...currentResults,
          ...response.friendList.map((item) =>
            toComposerMentionUserFromFriendItem(item),
          ),
        ]),
      );
      setMentionCursor(response.cursor);
    } catch (error) {
      if (isMountedRef.current) {
        setMentionError(
          error instanceof Error
            ? error.message
            : t("common_load_suggestions_failed"),
        );
      }
    } finally {
      loadingMoreMentionsRef.current = false;

      if (isMountedRef.current) {
        setIsLoadingMoreMentions(false);
      }
    }
  };

  const handleComposerMentionSelect = (user: CommentComposerMentionUser) => {
    if (mentionedUsers.some((item) => item.username === user.username)) {
      setActiveComposerPanel(null);
      return;
    }

    if (mentionedUsers.length >= 10) {
      Alert.alert(
        t("common_max_mentions_reached"),
        t("common_max_mentions_body"),
      );
      return;
    }

    setMentionedUsers((currentUsers) => [...currentUsers, user]);
    setActiveComposerPanel(null);
    resetMentionState();
  };

  const handlePickAsset = (asset: ImagePicker.ImagePickerAsset) => {
    const mimeType = normalizeLocalMediaType(asset);

    setComposerAttachment({
      mimeType,
      type: mapAttachmentType(mimeType),
      uri: asset.uri,
    });
    setActiveComposerPanel(null);
  };

  const handleCameraPress = async () => {
    Keyboard.dismiss();
    setActiveComposerPanel(null);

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
      handlePickAsset(result.assets[0]);
    }
  };

  const handleGalleryPress = async () => {
    Keyboard.dismiss();
    setActiveComposerPanel(null);

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      Alert.alert(
        t("common_open_library_failed"),
        t("common_open_library_permission_body"),
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      allowsMultipleSelection: false,
      mediaTypes: ["images", "videos"],
      quality: 1,
      selectionLimit: 1,
    });

    if (!result.canceled && result.assets.length > 0) {
      handlePickAsset(result.assets[0]);
    }
  };

  const handleMentionToggle = () => {
    Keyboard.dismiss();
    setActiveComposerPanel((currentPanel) =>
      currentPanel === "mentions" ? null : "mentions",
    );
  };

  const handleEmojiToggle = () => {
    Keyboard.dismiss();
    setActiveComposerPanel((currentPanel) =>
      currentPanel === "emoji" ? null : "emoji",
    );
  };

  const uploadComposerAttachment = async () => {
    if (!composerAttachment || composerAttachment.isRemote) {
      return null;
    }

    const uploadRequest = await requestContentUpload(1);
    const localMediaFile: LocalUploadMediaFile = {
      assetUri: composerAttachment.uri,
      mimeType: composerAttachment.mimeType,
    };

    await uploadMediaFile(uploadRequest.presignedMediaUrls[0], localMediaFile);
    return uploadRequest.uploadSessionId;
  };

  const handleSubmitComment = async () => {
    const trimmedText = commentDraft.trim();
    const mentionedUsernames = mentionedUsers.map((user) => user.username);

    if (!trimmedText && !composerAttachment) {
      return;
    }

    if (isSubmittingComment) {
      return;
    }

    setIsSubmittingComment(true);

    try {
      const uploadSessionId = await uploadComposerAttachment();

      if (composerMode.type === "edit") {
        const originalAttachment = getAttachmentFromComment(
          composerMode.comment,
        );
        const updatedComment = await updateComment(composerMode.comment.id, {
          mentionedUsers: mentionedUsernames,
          removeMedia: Boolean(originalAttachment) && !composerAttachment,
          text: trimmedText || undefined,
          uploadSessionId: uploadSessionId ?? undefined,
        });

        replaceComment(updatedComment);
        restoreCreateDraft();
      } else {
        const createdComment = await createComment(article.id, {
          mentionedUsers: mentionedUsernames,
          parentCommentId:
            composerMode.type === "reply" ? composerMode.comment.id : undefined,
          text: trimmedText || undefined,
          uploadSessionId: uploadSessionId ?? undefined,
        });

        insertComment(createdComment);
        clearComposer();
      }
    } catch (error) {
      Alert.alert(
        composerMode.type === "edit"
          ? t("common_update_comment_failed")
          : t("common_send_comment_failed"),
        error instanceof Error ? error.message : t("common_retry_message"),
      );
    } finally {
      if (isMountedRef.current) {
        setIsSubmittingComment(false);
      }
    }
  };

  const closeMoreOptions = () => {
    setActiveMoreOption(null);
  };

  const handleArticleReactionPress = async () => {
    const previousReaction = currentArticle.reaction;
    const nextReaction: ArticleReaction | null =
      previousReaction === null ? "like" : null;
    const countDelta = previousReaction === null ? 1 : -1;

    setCurrentArticle((currentValue) => ({
      ...currentValue,
      reaction: nextReaction,
      reactionNumber: Math.max(0, currentValue.reactionNumber + countDelta),
    }));

    try {
      if (previousReaction === null) {
        await createContentReaction(currentArticle.id, "like");
      } else {
        await deleteContentReaction(currentArticle.id);
      }
    } catch (error) {
      if (!isMountedRef.current) {
        return;
      }

      setCurrentArticle((currentValue) => ({
        ...currentValue,
        reaction: previousReaction,
        reactionNumber: Math.max(0, currentValue.reactionNumber - countDelta),
      }));
      Alert.alert(
        t("common_update_reaction_failed"),
        error instanceof Error ? error.message : t("common_retry_message"),
      );
    }
  };

  const handleArticleReactionSelect = async (reaction: ArticleReaction) => {
    if (currentArticle.reaction === reaction) {
      return;
    }

    const previousReaction = currentArticle.reaction;
    const countDelta = previousReaction === null ? 1 : 0;

    setCurrentArticle((currentValue) => ({
      ...currentValue,
      reaction,
      reactionNumber: currentValue.reactionNumber + countDelta,
    }));

    try {
      if (previousReaction === null) {
        await createContentReaction(currentArticle.id, reaction);
      } else {
        await updateContentReaction(currentArticle.id, reaction);
      }
    } catch (error) {
      if (!isMountedRef.current) {
        return;
      }

      setCurrentArticle((currentValue) => ({
        ...currentValue,
        reaction: previousReaction,
        reactionNumber: Math.max(0, currentValue.reactionNumber - countDelta),
      }));
      Alert.alert(
        t("common_update_reaction_failed"),
        error instanceof Error ? error.message : t("common_retry_message"),
      );
    }
  };

  const handleSavePress = async () => {
    const previousIsSaved = currentArticle.isSaved;
    const nextIsSaved = !previousIsSaved;
    const countDelta = nextIsSaved ? 1 : -1;

    setCurrentArticle((currentValue) => ({
      ...currentValue,
      isSaved: nextIsSaved,
      saveNumber: Math.max(0, currentValue.saveNumber + countDelta),
    }));

    try {
      if (previousIsSaved) {
        await unsaveContent(currentArticle.id);
      } else {
        await saveContent(currentArticle.id);
      }
    } catch (error) {
      if (!isMountedRef.current) {
        return;
      }

      setCurrentArticle((currentValue) => ({
        ...currentValue,
        isSaved: previousIsSaved,
        saveNumber: Math.max(0, currentValue.saveNumber - countDelta),
      }));
      Alert.alert(
        previousIsSaved ? t("common_unsave_failed") : t("common_save_failed"),
        error instanceof Error ? error.message : t("common_retry_message"),
      );
    }
  };

  const handleSharePress = async () => {
    if (currentArticle.isShared) {
      try {
        await unshareContent(currentArticle.id);
        setCurrentArticle((currentValue) => ({
          ...currentValue,
          isShared: false,
          shareNumber: Math.max(0, currentValue.shareNumber - 1),
        }));
      } catch (error) {
        Alert.alert(
          t("common_unshare_failed"),
          error instanceof Error ? error.message : t("common_retry_message"),
        );
      }
      return;
    }

    openSharePopup({ contentId: currentArticle.id });
  };

  const handleMoreOptionDelete = async () => {
    if (!activeMoreOption) {
      return;
    }

    if (activeMoreOption.source === "article") {
      closeMoreOptions();

      try {
        await deleteContent(currentArticle.id);
        onBack();
      } catch (error) {
        Alert.alert(
          t("common_delete_content_failed"),
          error instanceof Error ? error.message : t("common_retry_message"),
        );
      }

      return;
    }

    const targetComment = activeMoreOption.comment;
    closeMoreOptions();
    removeComment(targetComment);

    try {
      await deleteComment(targetComment.id);
      void refreshArticleDetail(false);
    } catch (error) {
      if (isMountedRef.current) {
        await Promise.allSettled([refresh(), refreshArticleDetail(false)]);
      }

      Alert.alert(
        t("common_delete_comment_failed"),
        error instanceof Error ? error.message : t("common_retry_message"),
      );
    }
  };

  const handleMoreOptionEdit = () => {
    if (!activeMoreOption) {
      return;
    }

    if (activeMoreOption.source === "article") {
      closeMoreOptions();
      onOpenEditContent({
        article: currentArticle,
        contentId: currentArticle.id,
        initialText: currentArticle.text,
      });
      return;
    }

    const targetComment = activeMoreOption.comment;
    closeMoreOptions();
    enterEditMode(targetComment);
  };

  const handleMoreOptionReport = () => {
    closeMoreOptions();
    Alert.alert(t("common_report_title"), t("common_report_unavailable"));
  };

  const handleMoreOptionBlock = async () => {
    if (!activeMoreOption) {
      return;
    }

    const activeOption = activeMoreOption;
    const username =
      activeOption.source === "article"
        ? currentArticle.author.username
        : activeOption.comment.commenter.username;

    closeMoreOptions();

    try {
      await blockUser(username);

      if (activeOption.source === "article") {
        onBack();
        return;
      }

      await Promise.allSettled([refresh(), refreshArticleDetail(false)]);
    } catch (error) {
      Alert.alert(
        t("common_block_user_failed"),
        error instanceof Error ? error.message : t("common_retry_message"),
      );
    }
  };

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

  const originalEditedAttachment =
    composerMode.type === "edit"
      ? getAttachmentFromComment(composerMode.comment)
      : null;
  const originalEditedMentions =
    composerMode.type === "edit"
      ? composerMode.comment.mentionedUsers.map((user) => user.username)
      : [];
  const canSubmitComposer =
    composerMode.type === "edit"
      ? (commentDraft.trim().length > 0 || Boolean(composerAttachment)) &&
        !isSubmittingComment &&
        (!areAttachmentsEqual(composerAttachment, originalEditedAttachment) ||
          !areUsernameListsEqual(
            mentionedUsers.map((user) => user.username),
            originalEditedMentions,
          ) ||
          commentDraft.trim() !== (composerMode.comment.text ?? "").trim())
      : (commentDraft.trim().length > 0 || Boolean(composerAttachment)) &&
        !isSubmittingComment;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
      style={styles.screen}
    >
      <View style={styles.header}>
        <BackButton onPress={onBack} />
        <Text style={styles.headerTitle}>{t("detail_post_title")}</Text>
        <View style={styles.headerSpacer} />
      </View>

      <CommentFlatList
        commentContainerStyle={styles.commentItem}
        comments={flatComments}
        contentContainerStyle={styles.listContent}
        emptyText={
          isInitialLoading ? t("common_loading_comments") : t("common_no_comments")
        }
        isLoadingMore={isLoadingMore}
        ListHeaderComponent={
          <ArticleCard
            {...currentArticle}
            onMediaPress={(_, mediaIndex) => {
              onOpenMediaViewer({
                author: currentArticle.author,
                createdAt: currentArticle.createdAt,
                initialIndex: mediaIndex,
                mediaFiles: currentArticle.mediaFiles,
                updatedAt: currentArticle.updatedAt,
              });
            }}
            onMorePress={(_, anchor) => {
              Keyboard.dismiss();
              setActiveMoreOption({
                anchor,
                source: "article",
              });
            }}
            onReactionPickerVisibilityChange={() => {
              // ArticleCard already handles its own picker/scroll relationship in the list.
            }}
            onReactionPress={handleArticleReactionPress}
            onReactionSelect={(_, reaction) => {
              void handleArticleReactionSelect(reaction);
            }}
            onSavePress={handleSavePress}
            onSharePress={() => {
              void handleSharePress();
            }}
          />
        }
        refreshing={isRefreshing}
        scrollEnabled={isListScrollEnabled}
        showsVerticalScrollIndicator={false}
        style={styles.list}
        onEndReached={() => {
          void loadMoreComments();
        }}
        onRefresh={() => {
          void handleRefresh();
        }}
      />

      <CommentComposer
        activePanel={activeComposerPanel}
        attachment={composerAttachment}
        avatarUrl={currentProfile?.avatarUrl}
        canSubmit={canSubmitComposer}
        displayName={currentProfile?.displayName}
        isLoadingMoreMentions={isLoadingMoreMentions}
        isMentionLoading={isMentionLoading}
        isSubmitting={isSubmittingComment}
        mentionError={mentionError}
        mentionQuery={mentionQuery}
        mentionResults={mentionResults}
        mentionedUsers={mentionedUsers}
        modeLabel={composerModeLabel}
        value={commentDraft}
        onAtPress={handleMentionToggle}
        onCameraPress={() => {
          void handleCameraPress();
        }}
        onCancelMode={restoreCreateDraft}
        onChangeText={setCommentDraft}
        onEmojiPress={handleEmojiToggle}
        onFocus={() => setActiveComposerPanel(null)}
        onImagePress={() => {
          void handleGalleryPress();
        }}
        onMentionEndReached={() => {
          void loadMoreMentions();
        }}
        onMentionQueryChange={setMentionQuery}
        onMentionSelect={handleComposerMentionSelect}
        onRemoveAttachment={() => setComposerAttachment(null)}
        onRemoveMention={(username) =>
          setMentionedUsers((currentUsers) =>
            currentUsers.filter((user) => user.username !== username),
          )
        }
        onSubmit={() => {
          void handleSubmitComment();
        }}
      />

      <Modal
        animationType="fade"
        transparent
        visible={activeMoreOption !== null}
        onRequestClose={closeMoreOptions}
      >
        <View style={styles.modalOverlay}>
          <Pressable onPress={closeMoreOptions} style={styles.modalBackdrop} />
          {activeMoreOption ? (
            <MoreOptionPopover
              isOwner={
                activeMoreOption.source === "article"
                  ? currentArticle.isOwner
                  : activeMoreOption.comment.isCommenter
              }
              style={getMoreOptionPopoverStyle()}
              onBlockPress={() => {
                void handleMoreOptionBlock();
              }}
              onDeletePress={() => {
                void handleMoreOptionDelete();
              }}
              onEditPress={handleMoreOptionEdit}
              onReportPress={handleMoreOptionReport}
            />
          ) : null}
        </View>
      </Modal>

      <Modal
        animationType="slide"
        transparent
        visible={activeShareTarget !== null}
        onRequestClose={closeSharePopup}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          keyboardVerticalOffset={Platform.OS === "ios" ? 24 : 0}
          style={styles.shareModalOverlay}
        >
          <Pressable
            onPress={closeSharePopup}
            style={styles.sharePopupBackdrop}
          />
          <SharePopup
            isSubmitting={isShareSubmitting}
            message={shareMessage}
            style={styles.sharePopup}
            user={currentShareUser}
            onChangeMessage={setShareMessage}
            onSharePress={() => {
              void submitShare();
            }}
          />
        </KeyboardAvoidingView>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.page,
  },
  header: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: 16,
  },
  headerTitle: {
    color: COLORS.white,
    fontSize: 20,
    fontFamily: TITLE_FONT,
  },
  headerSpacer: {
    width: 40,
    height: 40,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 24,
  },
  commentItem: {
    paddingHorizontal: 16,
  },
  modalOverlay: {
    flex: 1,
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(2, 6, 23, 0.34)",
  },
  moreOptionPopover: {
    position: "absolute",
  },
  shareModalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  sharePopupBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(2, 6, 23, 0.38)",
  },
  sharePopup: {
    marginTop: "auto",
  },
});



