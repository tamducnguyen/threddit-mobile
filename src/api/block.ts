import type { ArticleUser } from "../components";
import { type ApiResponseBody } from "./auth";
import { requestAuthedJson, withQuery } from "./client";

type BlockedUserProfile = ArticleUser & {
  backgroundImageUrl: string;
  dateOfBirth: string;
  email: string;
  gender: "female" | "male" | "other";
};

type BlockedUserItem = {
  blockedUser: BlockedUserProfile;
  createdAt: string;
};

type GetBlockedUsersOptions = {
  cursor?: string | null;
  key?: string;
};

type GetBlockedUsersData = {
  blockedList: BlockedUserItem[];
  cursor: string | null;
};

export function blockUser(username: string) {
  return requestAuthedJson(
    `block/${encodeURIComponent(username.trim())}`,
    {
      defaultErrorMessage: "Không thể chặn người dùng. Vui lòng thử lại.",
      method: "POST",
      notAuthenticatedMessage: "Bạn cần đăng nhập để thực hiện hành động này.",
    },
  );
}

export function unblockUser(username: string) {
  return requestAuthedJson(
    `block/${encodeURIComponent(username.trim())}`,
    {
      defaultErrorMessage:
        "Không thể hủy chặn người dùng. Vui lòng thử lại.",
      method: "DELETE",
      notAuthenticatedMessage: "Bạn cần đăng nhập để thực hiện hành động này.",
    },
  );
}

export async function getBlockedUserCount() {
  const body = await requestAuthedJson<number>("block/count", {
    defaultErrorMessage:
      "Không thể tải số lượng người dùng đã chặn. Vui lòng thử lại.",
    notAuthenticatedMessage: "Bạn cần đăng nhập để thực hiện hành động này.",
  });

  return typeof body?.data === "number" ? body.data : 0;
}

export async function getBlockedUsers({
  cursor,
  key,
}: GetBlockedUsersOptions = {}) {
  const body = await requestAuthedJson<GetBlockedUsersData>(
    withQuery("block", { cursor, key }),
    {
      defaultErrorMessage: "Không thể tải danh sách chặn. Vui lòng thử lại.",
      notAuthenticatedMessage: "Bạn cần đăng nhập để thực hiện hành động này.",
    },
  );

  return {
    blockedUserList: Array.isArray(body?.data?.blockedList)
      ? body.data.blockedList
      : [],
    cursor: body?.data?.cursor ?? null,
  };
}

export type { BlockedUserItem, GetBlockedUsersOptions };
