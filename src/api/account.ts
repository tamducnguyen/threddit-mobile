import { ApiError } from "./auth";
import { requestAuthedJson } from "./client";
import { getAccessToken } from "./session";

type UpdatePasswordPayload = {
  confirmedNewPassword: string;
  newPassword: string;
  oldPassword: string;
};

export async function signOut() {
  if (!getAccessToken()) {
    return;
  }

  await requestAuthedJson("account/signout", {
    defaultErrorMessage: "Đăng xuất thất bại. Vui lòng thử lại.",
    method: "POST",
    notAuthenticatedMessage: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
    returnNullOnUnauthorized: true,
  });
}

export async function updateUsername(username: string) {
  const trimmedUsername = username.trim();

  if (!trimmedUsername) {
    throw new ApiError("Vui lòng nhập tên người dùng.");
  }

  const body = await requestAuthedJson<{ username?: string } | string>(
    "account/updateusername",
    {
      body: { username: trimmedUsername },
      defaultErrorMessage:
        "Không thể đổi tên người dùng. Vui lòng thử lại.",
      method: "POST",
      notAuthenticatedMessage: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
    },
  );

  const payload = body?.data;

  if (payload && typeof payload === "object") {
    const nextUsername = (payload as { username?: unknown }).username;

    if (typeof nextUsername === "string" && nextUsername.trim()) {
      return nextUsername.trim();
    }
  }

  if (typeof payload === "string" && payload.trim()) {
    return payload.trim();
  }

  return trimmedUsername;
}

export async function updatePassword({
  confirmedNewPassword,
  newPassword,
  oldPassword,
}: UpdatePasswordPayload) {
  if (
    !oldPassword.trim() ||
    !newPassword.trim() ||
    !confirmedNewPassword.trim()
  ) {
    throw new ApiError("Vui lòng nhập đầy đủ thông tin mật khẩu.");
  }

  await requestAuthedJson("account/updatepassword", {
    body: {
      confirmedNewPassword,
      newPassword,
      oldPassword,
    },
    defaultErrorMessage: "Không thể đổi mật khẩu. Vui lòng thử lại.",
    method: "POST",
    notAuthenticatedMessage: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
  });
}
