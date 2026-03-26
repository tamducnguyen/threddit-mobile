import type { ArticleUser } from "../components";
import { requestAuthedJson, withQuery } from "./client";

type FriendshipStatus = "accepted" | "pending_received" | "pending_sent" | null;

type FriendListItem = {
  avatarUrl: string;
  displayName: string;
  friendshipId: number;
  friendshipStatus: FriendshipStatus;
  username: string;
};

type ReceivedFriendRequestItem = {
  createdAt: string;
  friendshipId: number;
  requester: ArticleUser;
};

type MutualFriendItem = {
  createdAt?: string;
  friend: ArticleUser;
  friendshipId: number;
};

type GetFriendsData = {
  cursor: string | null;
  friendList: FriendListItem[];
};

type GetReceivedFriendRequestsData = {
  cursor: string | null;
  receivedFriendRequestList: ReceivedFriendRequestItem[];
};

type GetReceivedFriendRequestCountData =
  | number
  | {
      receivedCount: number;
    };

type GetFriendCountData = {
  friendCount: number;
};

type GetMutualFriendsData = {
  cursor: string | null;
  mutualFriendList: MutualFriendItem[];
};

export type SearchFriendsOptions = {
  cursor?: string | null;
  key?: string;
  username?: string;
};

export type SearchFriendsResult = GetFriendsData;
export type ReceivedFriendRequestsResult = GetReceivedFriendRequestsData;
export type MutualFriendsResult = GetMutualFriendsData;

const NOT_AUTHENTICATED_MESSAGE = "Bạn cần đăng nhập để tìm bạn bè.";

export async function searchFriends({
  cursor,
  key,
  username,
}: SearchFriendsOptions = {}): Promise<SearchFriendsResult> {
  const trimmedUsername = username?.trim();
  const path = trimmedUsername
    ? `friendship/${encodeURIComponent(trimmedUsername)}/friend`
    : "friendship/friend";
  const body = await requestAuthedJson<GetFriendsData>(
    withQuery(path, { cursor, key }),
    { notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE },
  );

  return {
    cursor: body?.data?.cursor ?? null,
    friendList: body?.data?.friendList ?? [],
  };
}

export async function getReceivedFriendRequests({
  cursor,
  key,
}: SearchFriendsOptions = {}): Promise<ReceivedFriendRequestsResult> {
  const body = await requestAuthedJson<GetReceivedFriendRequestsData>(
    withQuery("friendship/request/received", { cursor, key }),
    { notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE },
  );

  return {
    cursor: body?.data?.cursor ?? null,
    receivedFriendRequestList: body?.data?.receivedFriendRequestList ?? [],
  };
}

export async function getReceivedFriendRequestCount(): Promise<number> {
  const body = await requestAuthedJson<GetReceivedFriendRequestCountData>(
    "friendship/request/received/count",
    {
      defaultErrorMessage:
        "Không thể tải số lượng lời mời kết bạn. Vui lòng thử lại.",
      notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
    },
  );

  if (typeof body?.data === "number") {
    return body.data;
  }

  return body?.data?.receivedCount ?? 0;
}

export async function getFriendCount(): Promise<number> {
  const body = await requestAuthedJson<GetFriendCountData>(
    "friendship/friend/count",
    {
      defaultErrorMessage:
        "Không thể tải số lượng bạn bè. Vui lòng thử lại.",
      notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
    },
  );

  return body?.data?.friendCount ?? 0;
}

export async function getFriendCountByUsername(username: string): Promise<number> {
  const body = await requestAuthedJson<GetFriendCountData>(
    `friendship/${encodeURIComponent(username.trim())}/friend/count`,
    {
      defaultErrorMessage:
        "Không thể tải số lượng bạn bè. Vui lòng thử lại.",
      notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
    },
  );

  return body?.data?.friendCount ?? 0;
}

export async function getMutualFriends({
  cursor,
  username,
}: SearchFriendsOptions = {}): Promise<MutualFriendsResult> {
  const trimmedUsername = username?.trim();

  if (!trimmedUsername) {
    return {
      cursor: null,
      mutualFriendList: [],
    };
  }

  const body = await requestAuthedJson<GetMutualFriendsData>(
    withQuery(
      `friendship/${encodeURIComponent(trimmedUsername)}/friend/mutual`,
      { cursor },
    ),
    {
      defaultErrorMessage:
        "Không thể tải danh sách bạn chung. Vui lòng thử lại.",
      notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
    },
  );

  return {
    cursor: body?.data?.cursor ?? null,
    mutualFriendList: body?.data?.mutualFriendList ?? [],
  };
}

export async function acceptFriendRequest(username: string) {
  await requestAuthedJson(
    `friendship/request/${encodeURIComponent(username.trim())}/accept`,
    {
      defaultErrorMessage:
        "Không thể chấp nhận lời mời kết bạn. Vui lòng thử lại.",
      method: "POST",
      notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
    },
  );
}

export async function sendFriendRequest(username: string) {
  await requestAuthedJson(
    `friendship/request/${encodeURIComponent(username.trim())}`,
    {
      defaultErrorMessage:
        "Không thể gửi lời mời kết bạn. Vui lòng thử lại.",
      method: "POST",
      notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
    },
  );
}

export async function rejectFriendRequest(username: string) {
  await requestAuthedJson(
    `friendship/request/${encodeURIComponent(username.trim())}/reject`,
    {
      defaultErrorMessage:
        "Không thể xóa lời mời kết bạn. Vui lòng thử lại.",
      method: "POST",
      notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
    },
  );
}

export async function revokeFriendRequest(username: string) {
  await requestAuthedJson(
    `friendship/request/${encodeURIComponent(username.trim())}/cancel`,
    {
      defaultErrorMessage:
        "Không thể thu hồi lời mời kết bạn. Vui lòng thử lại.",
      method: "POST",
      notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
    },
  );
}

export async function unfriend(username: string) {
  await requestAuthedJson(`friendship/${encodeURIComponent(username.trim())}`, {
    defaultErrorMessage: "Không thể hủy kết bạn. Vui lòng thử lại.",
    method: "DELETE",
    notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
  });
}
