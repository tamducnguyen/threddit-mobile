import type { ArticleCardProps } from "../components";
import { updateContentPayload } from "../api/content";
import { useAppLanguage } from "../i18n";
import {
  requestContentUpdateUpload,
  uploadMediaFile,
} from "../api/storage";
import { ContentEditorScreen } from "./ContentEditorScreen";

function getMediaKeyFromUrl(url: string) {
  try {
    const parsedUrl = new URL(url);
    return parsedUrl.pathname.replace(/^\/+/, "");
  } catch {
    return url.replace(/^https?:\/\/[^/]+\//i, "").replace(/^\/+/, "");
  }
}

function buildMediaFilesPayload(
  remoteMediaFiles: ArticleCardProps["mediaFiles"],
  uploadedMediaKeys: string[] = [],
  localMediaFiles: {
    sortOrder: number;
  }[] = [],
) {
  const remotePayload = remoteMediaFiles.map((mediaFile) => ({
    mediaKey: getMediaKeyFromUrl(mediaFile.url),
    sortOrder: mediaFile.sortOrder,
  }));
  const uploadedPayload = localMediaFiles
    .slice()
    .sort((left, right) => left.sortOrder - right.sortOrder)
    .map((mediaFile, index) => ({
      mediaKey: uploadedMediaKeys[index],
      sortOrder: mediaFile.sortOrder,
    }));

  return [...remotePayload, ...uploadedPayload]
    .sort((left, right) => left.sortOrder - right.sortOrder)
    .map((mediaFile, index) => ({
      mediaKey: mediaFile.mediaKey,
      sortOrder: index + 1,
    }));
}

type EditContentScreenProps = {
  article: Omit<ArticleCardProps, "style">;
  contentId: number;
  initialText?: string | null;
  onBack: () => void;
  onSaved: () => void;
};

export function EditContentScreen({
  article,
  contentId,
  initialText,
  onBack,
  onSaved,
}: EditContentScreenProps) {
  const { t } = useAppLanguage();

  return (
    <ContentEditorScreen
      initialMediaFiles={article.mediaFiles}
      initialMentionedUsers={article.mentionedUsers}
      initialText={initialText ?? article.text}
      onSuccess={onSaved}
      submitAlertTitle={t("edit_content_failed")}
      title={t("edit_content_title")}
      onBack={onBack}
      onSubmit={async ({
        localMediaFiles,
        mentionedUsers,
        remoteMediaFiles,
        text,
      }) => {
        const remainingRemoteMediaFiles = [...remoteMediaFiles].sort(
          (left, right) => left.sortOrder - right.sortOrder,
        );

        if (localMediaFiles.length > 0) {
          const uploadRequest = await requestContentUpdateUpload(
            contentId,
            localMediaFiles.length,
          );

          if (uploadRequest.presignedUrls.length !== localMediaFiles.length) {
            throw new Error(t("edit_content_failed"));
          }

          await Promise.all(
            localMediaFiles.map((mediaFile, index) =>
              uploadMediaFile(uploadRequest.presignedUrls[index], mediaFile),
            ),
          );

          await updateContentPayload(contentId, {
            mediaFiles: buildMediaFilesPayload(
              remainingRemoteMediaFiles,
              uploadRequest.mediaKeys,
              localMediaFiles,
            ),
            mentionedUsers,
            text,
            uploadSessionId: uploadRequest.uploadSessionId,
          });
          return;
        }

        await updateContentPayload(contentId, {
          mediaFiles: buildMediaFilesPayload(remainingRemoteMediaFiles),
          mentionedUsers,
          text,
        });
      }}
    />
  );
}
