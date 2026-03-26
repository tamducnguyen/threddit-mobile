import { createContent } from "../api/content";
import { useAppLanguage } from "../i18n";
import { requestContentUpload, uploadMediaFile } from "../api/storage";
import { ContentEditorScreen } from "./ContentEditorScreen";

type CreateContentScreenProps = {
  contentType?: "post" | "story";
  maxMediaFiles?: number;
  onBack: () => void;
  onCreated: () => void;
};

export function CreateContentScreen({
  contentType = "post",
  maxMediaFiles,
  onBack,
  onCreated,
}: CreateContentScreenProps) {
  const { t } = useAppLanguage();

  return (
    <ContentEditorScreen
      maxMediaFiles={maxMediaFiles}
      onBack={onBack}
      onSuccess={onCreated}
      onSubmit={async ({ localMediaFiles, mentionedUsers, text }) => {
        let uploadSessionId: string | undefined;

        if (localMediaFiles.length > 0) {
          const uploadRequest = await requestContentUpload(localMediaFiles.length);

          if (uploadRequest.presignedMediaUrls.length !== localMediaFiles.length) {
            throw new Error(t("create_content_failed"));
          }

          await Promise.all(
            localMediaFiles.map((mediaFile, index) =>
              uploadMediaFile(uploadRequest.presignedMediaUrls[index], mediaFile),
            ),
          );

          uploadSessionId = uploadRequest.uploadSessionId;
        }

        await createContent({
          mentionedUsers: mentionedUsers.length > 0 ? mentionedUsers : undefined,
          text: text || undefined,
          type: contentType,
          uploadSessionId,
        });
      }}
      submitAlertTitle={t("create_content_failed")}
      title={
        contentType === "story"
          ? t("create_story_title")
          : t("create_content_title")
      }
    />
  );
}
