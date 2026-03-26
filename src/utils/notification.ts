import type { Notification } from "../api/notification";
import { useAppLanguage } from "../i18n";

export function mapMessageNotification(
  notification: Notification,
  t: ReturnType<typeof useAppLanguage>["t"],
) {
  let message: string;
  const contentType =
    "contentType" in notification.target
      ? notification.target.contentType === "post"
        ? t("post")
        : t("story")
      : null;

  switch (notification.type) {
    case "follow":
      message = t("follow_notification_message");
      break;
    case "friend_content_creation":
      message = t("friend_content_creation_notification_message", {
        contentType: contentType ?? t("post"),
      });
      break;
    case "following_content_creation":
      message = t("following_content_creation_notification_message", {
        contentType: contentType ?? t("post"),
      });
      break;
    case "friend_request":
      message = t("friend_request_notification_message");
      break;
    case "friend_accepted":
      message = t("friend_accepted_notification_message");
      break;
    case "comment":
      message = t("comment_notification_message");
      break;
    case "reply_comment":
      message = t("reply_comment_notification_message");
      break;
    case "mention_in_comment":
      message = t("mention_in_comment_notification_message");
      break;
    case "mention_in_content":
      message = t("mention_in_content_notification_message");
      break;
    case "reaction_content":
      message = t("reaction_content_notification_message");
      break;
    case "reaction_comment":
      message = t("reaction_comment_notification_message");
      break;
    default:
      message = "";
  }
  return message;
}
