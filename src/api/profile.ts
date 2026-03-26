import { ApiError } from "./auth";
import { requestAuthedJson, withQuery } from "./client";

type CurrentProfile = {
  avatarUrl: string;
  backgroundImageUrl: string;
  dateOfBirth: string | null;
  displayName: string;
  educationalLevel: string | null;
  email: string;
  followerNumber: number;
  followingNumber: number;
  friendNumber: number;
  gender: string | null;
  relationshipStatus: string | null;
  username: string;
};

type SearchProfile = {
  avatarUrl: string;
  backgroundImageUrl: string;
  dateOfBirth: string | null;
  displayName: string;
  educationalLevel: string | null;
  email: string;
  followerNumber: number;
  followingNumber: number;
  friendNumber: number;
  friendshipStatus: string | null;
  gender: string | null;
  isFollowing: boolean;
  mutualFriendNumber: number;
  relationshipStatus: string | null;
  username: string;
};

type SearchProfilesData = {
  cursor: string | null;
  searchProfiles: SearchProfile[];
};

type SearchProfilesOptions = {
  cursor?: string | null;
  key: string;
};

type ProfilePresignPayload = {
  contentLength: number;
  contentType: string;
};

type ProfilePresignData = {
  bucket: string;
  key: string;
  singedUrl: string;
};

type UpdateProfilePayload = {
  dateOfBirth?: string | null;
  displayName: string;
  educationalLevel?:
    | "bachelor"
    | "college"
    | "doctorate"
    | "high_school"
    | "master"
    | null;
  gender?: "female" | "male" | "other" | null;
};

const NOT_AUTHENTICATED_MESSAGE =
  "Bạn cần đăng nhập để tải thông tin tài khoản.";

export async function getCurrentProfile() {
  const body = await requestAuthedJson<CurrentProfile>("profile", {
    notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
  });

  return body?.data as CurrentProfile;
}

export async function searchProfiles({ cursor, key }: SearchProfilesOptions) {
  const body = await requestAuthedJson<SearchProfilesData>(
    withQuery("profile/search", { cursor, key }),
    { notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE },
  );

  return {
    cursor: body?.data?.cursor ?? null,
    searchProfiles: body?.data?.searchProfiles ?? [],
  };
}

export async function getProfileByUsername(
  username: string,
): Promise<SearchProfile> {
  const trimmedUsername = username.trim();

  if (!trimmedUsername) {
    throw new ApiError("Không tìm thấy tên người dùng hợp lệ.");
  }

  const body = await requestAuthedJson<SearchProfile>(
    `profile/${encodeURIComponent(trimmedUsername)}`,
    { notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE },
  );

  return body?.data as SearchProfile;
}

export async function updateProfile(payload: UpdateProfilePayload) {
  const body = await requestAuthedJson<CurrentProfile>("profile/info", {
    body: payload,
    defaultErrorMessage: "Không thể cập nhật hồ sơ. Vui lòng thử lại.",
    method: "PATCH",
    notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
  });

  return body?.data as CurrentProfile;
}

export async function requestAvatarPresign(payload: ProfilePresignPayload) {
  const body = await requestAuthedJson<ProfilePresignData>(
    "profile/avatar/presign",
    {
      body: payload,
      defaultErrorMessage:
        "Không thể tạo liên kết tải ảnh đại diện. Vui lòng thử lại.",
      method: "POST",
      notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
    },
  );

  return body?.data as ProfilePresignData;
}

export async function confirmAvatarUpload(key: string) {
  const body = await requestAuthedJson<CurrentProfile>(
    "profile/avatar/confirm",
    {
      body: { key },
      defaultErrorMessage:
        "Không thể cập nhật ảnh đại diện. Vui lòng thử lại.",
      method: "POST",
      notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
    },
  );

  return body?.data as CurrentProfile;
}

export async function requestBackgroundPresign(payload: ProfilePresignPayload) {
  const body = await requestAuthedJson<ProfilePresignData>(
    "profile/background/presign",
    {
      body: payload,
      defaultErrorMessage:
        "Không thể tạo liên kết tải ảnh bìa. Vui lòng thử lại.",
      method: "POST",
      notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
    },
  );

  return body?.data as ProfilePresignData;
}

export async function confirmBackgroundUpload(key: string) {
  const body = await requestAuthedJson<CurrentProfile>(
    "profile/background/confirm",
    {
      body: { key },
      defaultErrorMessage: "Không thể cập nhật ảnh bìa. Vui lòng thử lại.",
      method: "POST",
      notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
    },
  );

  return body?.data as CurrentProfile;
}

export type {
  CurrentProfile,
  ProfilePresignPayload,
  SearchProfile,
  SearchProfilesOptions,
  UpdateProfilePayload,
};
