import * as SecureStore from "expo-secure-store";

const ACCESS_TOKEN_KEY = "threddit_access_token";

let accessToken: string | null = null;
let hasHandledUnauthorized = false;
let hydrateAccessTokenPromise: Promise<string | null> | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function getAccessToken() {
  return accessToken;
}

function normalizeAccessToken(token: string | null | undefined) {
  return typeof token === "string" && token.trim() ? token.trim() : null;
}

export async function hydrateAccessToken() {
  if (accessToken) {
    return accessToken;
  }

  if (hydrateAccessTokenPromise) {
    return hydrateAccessTokenPromise;
  }

  hydrateAccessTokenPromise = (async () => {
    try {
      accessToken = normalizeAccessToken(
        await SecureStore.getItemAsync(ACCESS_TOKEN_KEY),
      );
      return accessToken;
    } catch {
      accessToken = null;
      return null;
    } finally {
      hydrateAccessTokenPromise = null;
    }
  })();

  return hydrateAccessTokenPromise;
}

export async function setAccessToken(token: string | null | undefined) {
  accessToken = normalizeAccessToken(token);
  hasHandledUnauthorized = false;

  try {
    if (accessToken) {
      await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, accessToken);
      return;
    }

    await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY);
  } catch {
    // Keep the in-memory token usable even if persistence fails.
  }
}

export async function clearAccessToken() {
  accessToken = null;

  try {
    await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY);
  } catch {
    // Ignore persistence cleanup failures.
  }
}

export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

export function handleUnauthorized() {
  if (hasHandledUnauthorized) {
    return;
  }

  hasHandledUnauthorized = true;
  void clearAccessToken();
  unauthorizedHandler?.();
}
