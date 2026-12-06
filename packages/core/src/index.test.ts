import { describe, expect, it } from "vitest";
import { isRecommendationFeed, type RecommendationFeed } from "./index";

const validFeed: RecommendationFeed = {
  schemaVersion: 1,
  generatedAt: "2026-12-06T00:00:00.000Z",
  source: "youtube-data-api-v3",
  categories: [
    {
      id: "technology",
      title: "Technology",
      recommendations: [
        {
          videoId: "example",
          title: "Example video",
          channelTitle: "Example channel",
          description: "Test fixture",
          thumbnailUrl: "https://example.com/thumbnail.jpg",
          publishedAt: "2026-12-05T00:00:00.000Z",
          url: "https://www.youtube.com/watch?v=example"
        }
      ]
    }
  ]
};

describe("isRecommendationFeed", () => {
  it("accepts a complete feed", () => {
    expect(isRecommendationFeed(validFeed)).toBe(true);
  });

  it("rejects malformed category recommendations", () => {
    const malformed = {
      ...validFeed,
      categories: [{ id: "technology", title: "Technology", recommendations: [{ videoId: 7 }] }]
    };

    expect(isRecommendationFeed(malformed)).toBe(false);
  });
});
