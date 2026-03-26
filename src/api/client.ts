import {
  ApiError,
  createApiErrorFromPayload,
  type ApiResponseBody,
} from "./auth";
import { getAccessToken, handleUnauthorized } from "./session";

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL;

type ApiMethod = "DELETE" | "GET" | "PATCH" | "POST" | "PUT";

type RequestAuthedJsonOptions = {
  body?: unknown;
  defaultErrorMessage?: string;
  headers?: HeadersInit;
  method?: ApiMethod;
  networkErrorMessage?: string;
  notAuthenticatedMessage?: string;
  returnNullOnUnauthorized?: boolean;
  unauthorizedMessage?: string;
};

function serializeBody(body: unknown) {
  if (body === undefined) {
    return undefined;
  }

  return typeof body === "string" ? body : JSON.stringify(body);
}

async function parseJsonResponse<TData>(response: Response) {
  const rawBody = await response.text();

  if (!rawBody) {
    return null;
  }

  try {
    return JSON.parse(rawBody) as ApiResponseBody<TData>;
  } catch {
    return null;
  }
}

export function buildQueryString(
  params: Record<string, string | null | undefined>,
) {
  const searchParams = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    const trimmedValue = typeof value === "string" ? value.trim() : "";

    if (!trimmedValue) {
      return;
    }

    searchParams.set(key, trimmedValue);
  });

  return searchParams.toString();
}

export function withQuery(
  path: string,
  params: Record<string, string | null | undefined>,
) {
  const query = buildQueryString(params);
  return query ? `${path}?${query}` : path;
}

export async function requestAuthedJson<TData = unknown>(
  path: string,
  options: RequestAuthedJsonOptions = {},
): Promise<ApiResponseBody<TData> | null> {
  const accessToken = getAccessToken();

  if (!accessToken) {
    handleUnauthorized();
    throw new ApiError(
      options.notAuthenticatedMessage ?? "Bạn cần đăng nhập để tiếp tục.",
    );
  }

  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}/${path}`, {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${accessToken}`,
        ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(options.headers ?? {}),
      },
      body: serializeBody(options.body),
      method: options.method ?? "GET",
    });
  } catch {
    throw new ApiError(
      options.networkErrorMessage ??
        "Không thể kết nối tới máy chủ. Vui lòng thử lại.",
    );
  }

  const parsedBody = await parseJsonResponse<TData>(response);

  if (response.status === 401) {
    handleUnauthorized();

    if (options.returnNullOnUnauthorized) {
      return null;
    }

    throw new ApiError(
      options.unauthorizedMessage ??
        "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
    );
  }

  if (!response.ok) {
    throw createApiErrorFromPayload(
      parsedBody,
      options.defaultErrorMessage ?? "Yêu cầu thất bại. Vui lòng thử lại.",
    );
  }

  return (
    parsedBody ?? {
      message: "",
      statusCode: response.status,
    }
  );
}
