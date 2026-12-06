import {
  RECOMMENDATION_CATEGORIES,
  type CategoryRecommendations,
  type RecommendationFeed
} from "@intentview/core";

interface R2BucketLike {
  put(
    key: string,
    value: string,
    options: {
      httpMetadata: {
        contentType: string;
        cacheControl: string;
      };
    }
  ): Promise<unknown>;
}

export interface WorkerEnv {
  YOUTUBE_API_KEY: string;
  RECOMMENDATIONS_BUCKET: R2BucketLike;
}

interface ScheduleController {
  cron: string;
  scheduledTime: number;
}

interface ExecutionContextLike {
  waitUntil(promise: Promise<unknown>): void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function getThumbnailUrl(value: unknown): string | null {
  if (!isRecord(value)) return null;
  for (const size of ["medium", "high", "default"]) {
    const thumbnail = value[size];
    if (isRecord(thumbnail) && typeof thumbnail.url === "string") {
      return thumbnail.url;
    }
  }
  return null;
}

async function fetchCategory(
  category: (typeof RECOMMENDATION_CATEGORIES)[number],
  apiKey: string,
  fetcher: typeof fetch
): Promise<CategoryRecommendations> {
  const params = new URLSearchParams({
    part: "snippet",
    type: "video",
    order: "viewCount",
    maxResults: "10",
    q: category.query,
    key: apiKey
  });
  const response = await fetcher(
    `https://www.googleapis.com/youtube/v3/search?${params.toString()}`
  );
  if (!response.ok) {
    throw new Error(`YouTube search failed for "${category.id}": HTTP ${response.status}`);
  }

  const payload: unknown = await response.json();
  if (!isRecord(payload) || !Array.isArray(payload.items)) {
    throw new Error(`YouTube returned an invalid search response for "${category.id}".`);
  }

  const recommendations = payload.items.flatMap((item) => {
    if (!isRecord(item) || !isRecord(item.id) || !isRecord(item.snippet)) return [];

    const videoId = asString(item.id.videoId);
    const title = asString(item.snippet.title);
    const channelTitle = asString(item.snippet.channelTitle);
    const description = asString(item.snippet.description);
    const publishedAt = asString(item.snippet.publishedAt);
    const thumbnailUrl = getThumbnailUrl(item.snippet.thumbnails);
    if (
      videoId === null ||
      title === null ||
      channelTitle === null ||
      description === null ||
      publishedAt === null ||
      thumbnailUrl === null
    ) {
      return [];
    }

    return [
      {
        videoId,
        title,
        channelTitle,
        description,
        thumbnailUrl,
        publishedAt,
        url: `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`
      }
    ];
  });

  return { id: category.id, title: category.title, recommendations };
}

export async function buildRecommendationFeed(
  apiKey: string,
  fetcher: typeof fetch = fetch
): Promise<RecommendationFeed> {
  const categories = await Promise.all(
    RECOMMENDATION_CATEGORIES.map((category) => fetchCategory(category, apiKey, fetcher))
  );
  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    source: "youtube-data-api-v3",
    categories
  };
}

export async function publishRecommendations(
  env: WorkerEnv,
  fetcher: typeof fetch = fetch
): Promise<void> {
  const feed = await buildRecommendationFeed(env.YOUTUBE_API_KEY, fetcher);
  await env.RECOMMENDATIONS_BUCKET.put("recommendations.json", JSON.stringify(feed), {
    httpMetadata: {
      contentType: "application/json; charset=utf-8",
      cacheControl: "public, max-age=300"
    }
  });
}

export default {
  scheduled(
    _controller: ScheduleController,
    env: WorkerEnv,
    context: ExecutionContextLike
  ): void {
    context.waitUntil(publishRecommendations(env));
  }
};
