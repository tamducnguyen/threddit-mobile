import { getLocalizedErrorMessageByCode } from "./error-codes";

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL;

export type ApiResponseBody<TData = unknown> = {
  data?: TData;
  errorCode?: string;
  message: string;
  statusCode: number;
};

export class ApiError extends Error {
  errorCode?: string;

  constructor(
    message: string,
    options?: { errorCode?: number | string | null },
  ) {
    super(message);
    this.name = "ApiError";
    if (options?.errorCode !== undefined && options.errorCode !== null) {
      const normalizedErrorCode = `${options.errorCode}`.trim();
      this.errorCode = normalizedErrorCode || undefined;
    }
  }
}

type SignInPayload = {
  email: string;
  password: string;
};

export type SignInResponse = ApiResponseBody & {
  data: {
    AUTH_METHOD: "credential" | "google";
    THREDDIT_AUTH: string;
  };
};

type SignUpPayload = {
  email: string;
  password: string;
  confirmedPassword: string;
  username: string;
  displayName: string;
  dateOfBirth?: string;
  gender?: "male" | "female" | "other";
};

type VerifyAccountPayload = {
  email: string;
  verificationCode: string;
};

type ResetPasswordPayload = {
  email: string;
};

type VerifyResetPasswordPayload = {
  email: string;
  verificationCode: string;
  newPassword: string;
  confirmedNewPassword: string;
};

function getApiMessage(payload: ApiResponseBody | null, fallback: string) {
  if (!payload) {
    return fallback;
  }

  if (typeof payload.message === "string" && payload.message.trim()) {
    return payload.message;
  }

  return fallback;
}

export function createApiErrorFromPayload(
  payload: ApiResponseBody | null,
  fallback: string,
) {
  const translatedMessage = getLocalizedErrorMessageByCode(payload?.errorCode);

  return new ApiError(translatedMessage ?? getApiMessage(payload, fallback), {
    errorCode: payload?.errorCode,
  });
}

async function post<
  TPayload extends Record<string, unknown>,
  TResponse = ApiResponseBody,
>(path: string, payload: TPayload) {
  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}/${path}`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
  } catch (error) {
    throw new ApiError("Không thể kết nối tới máy chủ. Vui lòng thử lại.");
  }

  const rawBody = await response.text();
  let parsedBody: ApiResponseBody | null = null;

  if (rawBody) {
    try {
      parsedBody = JSON.parse(rawBody) as ApiResponseBody;
    } catch {
      parsedBody = null;
    }
  }

  if (!response.ok) {
    throw createApiErrorFromPayload(
      parsedBody,
      "Yêu cầu thất bại. Vui lòng thử lại.",
    );
  }

  return (parsedBody as TResponse | null) ?? ({} as TResponse);
}

export function signIn(payload: SignInPayload) {
  return post<SignInPayload, SignInResponse>("auth/signin", payload);
}

export function signUp(payload: SignUpPayload) {
  return post("auth/signup", payload);
}

export function verifyAccount(payload: VerifyAccountPayload) {
  return post("auth/verifyaccount", payload);
}

export function resendVerify(payload: ResetPasswordPayload) {
  return post("auth/resendverify", payload);
}

export function requestPasswordReset(payload: ResetPasswordPayload) {
  return post("auth/resetpassword", payload);
}

export function verifyResetPassword(payload: VerifyResetPasswordPayload) {
  return post("auth/verifyresetpassword", payload);
}

export function getErrorMessage(error: unknown) {
  if (error instanceof ApiError) {
    const translatedMessage = getLocalizedErrorMessageByCode(error.errorCode);

    if (translatedMessage) {
      return translatedMessage;
    }

    return error.message;
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return "Đã có lỗi xảy ra vui lòng thử lại";
}
