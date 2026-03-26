import * as SecureStore from "expo-secure-store";

const RECENT_SEARCHES_KEY = "threddit_recent_searches";
export const MAX_RECENT_SEARCHES = 10;

function normalizeRecentSearches(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  const uniqueValues = new Map<string, string>();

  for (const item of value) {
    if (typeof item !== "string") {
      continue;
    }

    const normalizedItem = item.trim();

    if (!normalizedItem) {
      continue;
    }

    const dedupeKey = normalizedItem.toLowerCase();

    if (uniqueValues.has(dedupeKey)) {
      continue;
    }

    uniqueValues.set(dedupeKey, normalizedItem);
  }

  return Array.from(uniqueValues.values()).slice(0, MAX_RECENT_SEARCHES);
}

export function buildRecentSearches(searchTerm: string, recentSearches: string[]) {
  const normalizedSearchTerm = searchTerm.trim();

  if (!normalizedSearchTerm) {
    return normalizeRecentSearches(recentSearches);
  }

  return normalizeRecentSearches([normalizedSearchTerm, ...recentSearches]);
}

export async function hydrateRecentSearches() {
  try {
    const value = await SecureStore.getItemAsync(RECENT_SEARCHES_KEY);

    if (!value) {
      return null;
    }

    return normalizeRecentSearches(JSON.parse(value));
  } catch {
    return null;
  }
}

export async function setStoredRecentSearches(recentSearches: string[]) {
  try {
    const normalizedRecentSearches = normalizeRecentSearches(recentSearches);
    await SecureStore.setItemAsync(
      RECENT_SEARCHES_KEY,
      JSON.stringify(normalizedRecentSearches),
    );
  } catch {
    // Ignore persistence failures so search stays usable in memory.
  }
}
