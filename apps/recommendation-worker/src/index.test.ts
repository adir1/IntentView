import { describe, expect, it } from "vitest";
import {
  buildRecommendationFeed,
  publishRecommendations,
  type WorkerEnv
} from "./index";

function youtubeResponse(videoId: string) {
  return new Response(
    JSON.stringify({
      items: [
        {
          id: { videoId },
          snippet: {
            title: `Video ${videoId}`,
            channelTitle: "Example channel",
            description: "Example description",
            publishedAt: "2026-12-05T00:00:00Z",
            thumbnails: { medium: { url: "https://example.com/thumbnail.jpg" } }
          }
        }
      ]
    }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
}

describe("recommendation publisher", () => {
  it("builds category feeds from YouTube search results", async () => {
    let requestCount = 0;
    const fetcher: typeof fetch = async (input) => {
      requestCount += 1;
      const requestUrl = new URL(String(input));
      expect(requestUrl.origin).toBe("https://www.googleapis.com");
      expect(requestUrl.searchParams.get("key")).toBe("test-key");
      return youtubeResponse(`video-${requestUrl.searchParams.get("q")}`);
    };

    const feed = await buildRecommendationFeed("test-key", fetcher);

    expect(requestCount).toBe(3);
    expect(feed.categories.map((category) => category.id)).toEqual([
      "technology",
      "learning",
      "culture"
    ]);
    expect(feed.categories[0]?.recommendations[0]?.url).toContain("youtube.com/watch?v=");
  });

  it("writes the feed as one cacheable R2 object", async () => {
    const writes: { key: string; value: string; options: unknown }[] = [];
    const env: WorkerEnv = {
      YOUTUBE_API_KEY: "test-key",
      RECOMMENDATIONS_BUCKET: {
        put: async (key, value, options) => {
          writes.push({ key, value, options });
        }
      }
    };
    const fetcher: typeof fetch = async () => youtubeResponse("published-video");

    await publishRecommendations(env, fetcher);

    const written = writes[0];
    if (!written) throw new Error("Expected the publisher to write the feed.");
    expect(written.key).toBe("recommendations.json");
    expect(written.options).toEqual({
      httpMetadata: {
        contentType: "application/json; charset=utf-8",
        cacheControl: "public, max-age=300"
      }
    });
    expect(JSON.parse(written.value).categories).toHaveLength(3);
  });

  it("does not publish when YouTube rejects a category request", async () => {
    let writeCount = 0;
    const env: WorkerEnv = {
      YOUTUBE_API_KEY: "test-key",
      RECOMMENDATIONS_BUCKET: {
        put: async () => {
          writeCount += 1;
        }
      }
    };
    const fetcher: typeof fetch = async () => new Response("quota exceeded", { status: 403 });

    await expect(publishRecommendations(env, fetcher)).rejects.toThrow("HTTP 403");
    expect(writeCount).toBe(0);
  });
});
