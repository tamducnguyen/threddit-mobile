import { ApiError } from "./auth";
import { requestAuthedJson } from "./client";
import { type ContentType } from "./content";
import {
  getAccessToken,
  handleUnauthorized,
  hydrateAccessToken,
} from "./session";

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL;

export type NotificationTarget =
  | {
      actorAvatarUrl: string;
      actorDisplayName: string;
      actorUsername: string;
      reactionId: number;
      contentId: number;
      type: "REACTION_CONTENT";
    }
  | {
      actorAvatarUrl: string;
      actorDisplayName: string;
      actorUsername: string;
      commentId: number;
      contentId: number;
      reactionId: number;
      type: "REACTION_COMMENT";
    }
  | {
      actorAvatarUrl: string;
      actorDisplayName: string;
      actorUsername: string;
      commentId: number;
      contentId: number;
      type: "COMMENT";
    }
  | {
      actorAvatarUrl: string;
      actorDisplayName: string;
      actorUsername: string;
      commentId: number;
      contentId: number;
      type: "REPLY_COMMENT";
    }
  | {
      actorAvatarUrl: string;
      actorDisplayName: string;
      actorUsername: string;
      contentId: number;
      contentType: ContentType;
      type: "FOLLOWING_CONTENT_CREATION";
    }
  | {
      actorAvatarUrl: string;
      actorDisplayName: string;
      actorUsername: string;
      contentId: number;
      contentType: ContentType;
      type: "FRIEND_CONTENT_CREATION";
    }
  | {
      actorAvatarUrl: string;
      actorDisplayName: string;
      actorUsername: string;
      contentId: number;
      contentType: ContentType;
      type: "MENTION_IN_CONTENT";
    }
  | {
      actorAvatarUrl: string;
      actorDisplayName: string;
      actorUsername: string;
      type: "FOLLOW";
    }
  | {
      actorAvatarUrl: string;
      actorDisplayName: string;
      actorUsername: string;
      commentId: number;
      contentId: number;
      type: "MENTION_IN_COMMENT";
    }
  | {
      actorAvatarUrl: string;
      actorDisplayName: string;
      actorUsername: string;
      type: "FRIEND_REQUEST";
    }
  | {
      actorAvatarUrl: string;
      actorDisplayName: string;
      actorUsername: string;
      type: "FRIEND_ACCEPTED";
    };

type NotificationType = Lowercase<NotificationTarget["type"]>;

export type Notification = {
  createdAt: string;
  id: number;
  isRead: boolean;
  target: NotificationTarget;
  type: NotificationType;
};

type GetNotificationData = {
  cursor: string | null;
  notifications: Notification[];
};

type GetUnreadNotificationData = {
  cursor: string | null;
  unreadNotifications: Notification[];
};

type ListenNotificationsOptions = {
  onError?: (error: ApiError) => void;
  onNotification?: (notification: Notification) => void;
};

const NOT_AUTHENTICATED_MESSAGE = "Bạn cần đăng nhập để tải thông báo.";

function parseSseEventBlock(block: string) {
  const normalizedBlock = block.replace(/\r\n/g, "\n").trim();

  if (!normalizedBlock) {
    return null;
  }

  const eventPayload: {
    data: string;
    id: string;
  } = {
    data: "",
    id: "",
  };

  normalizedBlock.split("\n").forEach((line) => {
    if (!line || line.startsWith(":")) {
      return;
    }

    const separatorIndex = line.indexOf(":");

    if (separatorIndex < 0) {
      return;
    }

    const field = line.slice(0, separatorIndex).trim();
    const value = line.slice(separatorIndex + 1).trimStart();

    if (field === "id") {
      eventPayload.id = value;
      return;
    }

    if (field === "data") {
      eventPayload.data = eventPayload.data
        ? `${eventPayload.data}\n${value}`
        : value;
    }
  });

  if (!eventPayload.data.trim()) {
    return null;
  }

  return eventPayload;
}

export async function getNotifications(cursor?: string | null) {
  const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
  const body = await requestAuthedJson<GetNotificationData>(
    `notification${query}`,
    {
      defaultErrorMessage: "Không thể tải thông báo. Vui lòng thử lại.",
      notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
    },
  );

  return {
    cursor: body?.data?.cursor ?? null,
    notifications: body?.data?.notifications ?? [],
  };
}

export async function getUnreadNotificationCount() {
  const body = await requestAuthedJson<number>("notification/count/unread", {
    defaultErrorMessage:
      "Không thể tải số lượng thông báo chưa đọc. Vui lòng thử lại.",
    notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
  });

  return typeof body?.data === "number" ? body.data : 0;
}

export async function getUnreadNotifications(cursor?: string | null) {
  const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
  const body = await requestAuthedJson<GetUnreadNotificationData>(
    `notification/unread${query}`,
    {
      defaultErrorMessage:
        "Không thể tải thông báo chưa đọc. Vui lòng thử lại.",
      notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
    },
  );

  return {
    cursor: body?.data?.cursor ?? null,
    notifications: body?.data?.unreadNotifications ?? [],
  };
}

export async function markNotificationAsRead(notificationId: number) {
  await requestAuthedJson(`notification/${notificationId}/read`, {
    defaultErrorMessage: "Không thể đánh dấu thông báo là đã đọc.",
    method: "POST",
    notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
  });
}

export async function markAllNotificationsAsRead() {
  await requestAuthedJson("notification/readall", {
    defaultErrorMessage: "Không thể đánh dấu tất cả là đã đọc.",
    method: "POST",
    notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
  });
}

export async function deleteNotification(notificationId: number) {
  await requestAuthedJson(`notification/${notificationId}`, {
    defaultErrorMessage: "Không thể xóa thông báo.",
    method: "DELETE",
    notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
  });
}

export function listenNotifications({
  onError,
  onNotification,
}: ListenNotificationsOptions) {
  let xhr: XMLHttpRequest | null = null;
  let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
  let isClosed = false;
  let buffer = "";
  let lastProcessedLength = 0;
  let hasHandledTerminalState = false;

  const clearReconnectTimeout = () => {
    if (!reconnectTimeout) {
      return;
    }

    clearTimeout(reconnectTimeout);
    reconnectTimeout = null;
  };

  const emitError = (message: string) => {
    onError?.(new ApiError(message));
  };

  const scheduleReconnect = () => {
    if (isClosed || reconnectTimeout) {
      return;
    }

    reconnectTimeout = setTimeout(() => {
      reconnectTimeout = null;
      void openConnection();
    }, 2000);
  };

  const processChunk = (chunk: string) => {
    if (!chunk) {
      return;
    }

    buffer += chunk.replace(/\r\n/g, "\n");

    while (true) {
      const separatorIndex = buffer.indexOf("\n\n");

      if (separatorIndex < 0) {
        break;
      }

      const block = buffer.slice(0, separatorIndex);
      buffer = buffer.slice(separatorIndex + 2);

      const eventPayload = parseSseEventBlock(block);

      if (!eventPayload) {
        continue;
      }

      try {
        const notification = JSON.parse(eventPayload.data) as Notification;
        onNotification?.(notification);
      } catch {
        // Ignore malformed SSE payloads and keep the stream alive.
      }
    }
  };

  const close = () => {
    isClosed = true;
    clearReconnectTimeout();
    hasHandledTerminalState = true;

    if (!xhr) {
      return;
    }

    xhr.abort();
    xhr = null;
  };

  const openConnection = async () => {
    const accessToken = getAccessToken() ?? (await hydrateAccessToken());

    if (!accessToken || isClosed) {
      return;
    }

    buffer = "";
    lastProcessedLength = 0;
    hasHandledTerminalState = false;
    xhr = new XMLHttpRequest();
    xhr.open("GET", `${API_BASE_URL}/notification/listen`, true);
    xhr.setRequestHeader("Accept", "text/event-stream");
    xhr.setRequestHeader("Authorization", `Bearer ${accessToken}`);
    xhr.setRequestHeader("Cache-Control", "no-cache");
    xhr.timeout = 0;

    xhr.onreadystatechange = () => {
      if (!xhr || isClosed) {
        return;
      }

      if (xhr.readyState === XMLHttpRequest.HEADERS_RECEIVED) {
        if (xhr.status === 401) {
          hasHandledTerminalState = true;
          handleUnauthorized();
          emitError("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
          close();
          return;
        }

        if (xhr.status >= 400) {
          hasHandledTerminalState = true;
          emitError("Không thể kết nối kênh thông báo.");
          scheduleReconnect();
          return;
        }
      }

      if (xhr.readyState === XMLHttpRequest.DONE && !hasHandledTerminalState) {
        scheduleReconnect();
      }
    };

    xhr.onprogress = () => {
      if (!xhr || isClosed) {
        return;
      }

      const nextChunk = xhr.responseText.slice(lastProcessedLength);
      lastProcessedLength = xhr.responseText.length;
      processChunk(nextChunk);
    };

    xhr.onerror = () => {
      if (isClosed || hasHandledTerminalState) {
        return;
      }

      emitError("Không thể kết nối kênh thông báo.");
      scheduleReconnect();
    };

    xhr.onloadend = () => {
      if (isClosed || hasHandledTerminalState) {
        return;
      }

      scheduleReconnect();
    };

    xhr.send();
  };

  void openConnection();

  return close;
}
