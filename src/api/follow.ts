import { requestAuthedJson, withQuery } from "./client";

type FollowUser = {
  avatarUrl: string;
  backgroundImageUrl: string;
  dateOfBirth: string;
  displayName: string;
  email: string;
  gender: "female" | "male" | "other";
  username: string;
};

type FollowCountData = {
  followerNumber: number;
  followingNumber: number;
};

type GetFollowersOptions = {
  cursor?: string | null;
  key?: string;
  username?: string;
};

type GetFollowersData = {
  cursor: string | null;
  followerList: Array<{
    canFollow?: boolean | null;
    createdAt: string;
    follower: FollowUser;
  }>;
};

type GetFollowingOptions = {
  cursor?: string | null;
  key?: string;
  username?: string;
};

type GetFollowingData = {
  cursor: string | null;
  followingList: Array<{
    canFollow?: boolean | null;
    createdAt: string;
    followee: FollowUser;
  }>;
};

const NOT_AUTHENTICATED_MESSAGE =
  "Bạn cần đăng nhập để tải danh sách người theo dõi.";

export async function getFollowerCount() {
  const body = await requestAuthedJson<FollowCountData>("follow/count", {
    defaultErrorMessage:
      "Không thể tải số lượng người theo dõi. Vui lòng thử lại.",
    notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
  });

  return body?.data?.followerNumber ?? 0;
}

export async function getFollowingCount() {
  const body = await requestAuthedJson<FollowCountData>("follow/count", {
    defaultErrorMessage:
      "Không thể tải số lượng người đang theo dõi. Vui lòng thử lại.",
    notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
  });

  return body?.data?.followingNumber ?? 0;
}

export async function getFollowers({
  cursor,
  key,
  username,
}: GetFollowersOptions = {}) {
  const trimmedUsername = username?.trim();
  const path = trimmedUsername
    ? `follow/${encodeURIComponent(trimmedUsername)}/followers`
    : "follow/followers";
  const body = await requestAuthedJson<GetFollowersData>(
    withQuery(path, { cursor, key }),
    {
      defaultErrorMessage:
        "Không thể tải danh sách người theo dõi. Vui lòng thử lại.",
      notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
    },
  );

  return {
    cursor: body?.data?.cursor ?? null,
    followerList: body?.data?.followerList ?? [],
  };
}

export async function getFollowings({
  cursor,
  key,
  username,
}: GetFollowingOptions = {}) {
  const trimmedUsername = username?.trim();
  const path = trimmedUsername
    ? `follow/${encodeURIComponent(trimmedUsername)}/followings`
    : "follow/followings";
  const body = await requestAuthedJson<GetFollowingData>(
    withQuery(path, { cursor, key }),
    {
      defaultErrorMessage:
        "Không thể tải danh sách người đang theo dõi. Vui lòng thử lại.",
      notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
    },
  );

  return {
    cursor: body?.data?.cursor ?? null,
    followingList: body?.data?.followingList ?? [],
  };
}

export async function getFollowerCountByUsername(username: string) {
  const body = await requestAuthedJson<FollowCountData>(
    `follow/${encodeURIComponent(username.trim())}/count`,
    {
      defaultErrorMessage:
        "Không thể tải số lượng người theo dõi. Vui lòng thử lại.",
      notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
    },
  );

  return body?.data?.followerNumber ?? 0;
}

export async function getFollowingCountByUsername(username: string) {
  const body = await requestAuthedJson<FollowCountData>(
    `follow/${encodeURIComponent(username.trim())}/count`,
    {
      defaultErrorMessage:
        "Không thể tải số lượng người đang theo dõi. Vui lòng thử lại.",
      notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
    },
  );

  return body?.data?.followingNumber ?? 0;
}

export async function followUser(username: string) {
  await requestAuthedJson(`follow/${encodeURIComponent(username.trim())}`, {
    defaultErrorMessage:
      "Không thể theo dõi người dùng. Vui lòng thử lại.",
    method: "POST",
    notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
  });
}

export async function unfollowUser(username: string) {
  await requestAuthedJson(`follow/${encodeURIComponent(username.trim())}`, {
    defaultErrorMessage:
      "Không thể hủy theo dõi người dùng. Vui lòng thử lại.",
    method: "DELETE",
    notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
  });
}

export type { GetFollowersOptions, GetFollowingOptions };
