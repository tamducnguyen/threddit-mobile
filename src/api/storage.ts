import { ApiError } from "./auth";
import { requestAuthedJson } from "./client";

type RequestUploadData = {
  presignedMediaUrls: string[];
  uploadSessionId: string;
};

type RequestUpdateUploadData = {
  mediaKeys: string[];
  presignedUrls: string[];
  uploadSessionId: string;
};

export type LocalUploadMediaFile = {
  assetUri: string;
  mimeType?: string | null;
};

const NOT_AUTHENTICATED_MESSAGE = "Bạn cần đăng nhập để tải media lên.";

export async function requestContentUpload(mediaFileNumber: number) {
  const body = await requestAuthedJson<RequestUploadData>(
    "storage/request/upload",
    {
      body: { mediaFileNumber },
      method: "POST",
      notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
      defaultErrorMessage: "Không thể xử lý media. Vui lòng thử lại.",
    },
  );

  return body?.data as RequestUploadData;
}

export async function requestContentUpdateUpload(
  contentId: number,
  mediaFileNumber: number,
) {
  const body = await requestAuthedJson<RequestUpdateUploadData>(
    `storage/request/upload/${contentId}`,
    {
      body: { mediaFileNumber },
      method: "PATCH",
      notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
      defaultErrorMessage: "Không thể xử lý media. Vui lòng thử lại.",
    },
  );

  return body?.data as RequestUpdateUploadData;
}

export async function uploadMediaFile(
  presignedUrl: string,
  mediaFile: LocalUploadMediaFile,
) {
  let fileBlob: Blob;

  try {
    const fileResponse = await fetch(mediaFile.assetUri);
    fileBlob = await fileResponse.blob();
  } catch {
    throw new ApiError("Không thể đọc file media đã chọn.");
  }

  let response: Response;

  try {
    response = await fetch(presignedUrl, {
      body: fileBlob,
      headers: mediaFile.mimeType
        ? {
            "Content-Type": mediaFile.mimeType,
          }
        : undefined,
      method: "PUT",
    });
  } catch {
    throw new ApiError("Không thể tải media lên máy chủ.");
  }

  if (!response.ok) {
    throw new ApiError("Tải media lên máy chủ thất bại.");
  }
}
