import { useAppLanguage } from "../i18n";

export function formatRelativeTime(
  input: string,
  t: ReturnType<typeof useAppLanguage>["t"],
) {
  const timestamp = new Date(input);

  if (Number.isNaN(timestamp.getTime())) {
    return input;
  }

  const diffMs = Date.now() - timestamp.getTime();
  const diffMinutes = Math.max(Math.floor(diffMs / (1000 * 60)), 0);
  if (diffMinutes < 1) {
    return `${t("just_now")}`;
  }

  if (diffMinutes < 60) {
    return `${diffMinutes}` + `${t("minute_ago")}`;
  }

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return `${diffHours}` + `${t("hour_ago")}`;
  }

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) {
    return `${diffDays}` + `${t("day_ago")}`;
  }

  return timestamp.toLocaleDateString("vi-VN");
}
