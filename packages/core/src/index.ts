export interface RecommendationCategoryDefinition {
  id: string;
  title: string;
  query: string;
}

export interface VideoRecommendation {
  videoId: string;
  title: string;
  channelTitle: string;
  description: string;
  thumbnailUrl: string;
  publishedAt: string;
  url: string;
}

export interface CategoryRecommendations {
  id: string;
  title: string;
  recommendations: VideoRecommendation[];
}

export interface RecommendationFeed {
  schemaVersion: 1;
  generatedAt: string;
  source: "youtube-data-api-v3";
  categories: CategoryRecommendations[];
}

export const RECOMMENDATION_CATEGORIES: RecommendationCategoryDefinition[] = [
  { id: "technology", title: "Technology", query: "technology explained" },
  { id: "learning", title: "Learning", query: "educational science" },
  { id: "culture", title: "Culture", query: "art and culture" }
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isVideoRecommendation(value: unknown): value is VideoRecommendation {
  return (
    isRecord(value) &&
    typeof value.videoId === "string" &&
    typeof value.title === "string" &&
    typeof value.channelTitle === "string" &&
    typeof value.description === "string" &&
    typeof value.thumbnailUrl === "string" &&
    typeof value.publishedAt === "string" &&
    typeof value.url === "string"
  );
}

function isCategoryRecommendations(value: unknown): value is CategoryRecommendations {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    Array.isArray(value.recommendations) &&
    value.recommendations.every(isVideoRecommendation)
  );
}

export function isRecommendationFeed(value: unknown): value is RecommendationFeed {
  return (
    isRecord(value) &&
    value.schemaVersion === 1 &&
    typeof value.generatedAt === "string" &&
    typeof value.source === "string" &&
    value.source === "youtube-data-api-v3" &&
    Array.isArray(value.categories) &&
    value.categories.every(isCategoryRecommendations)
  );
}

export async function fetchRecommendationFeed(url: string): Promise<RecommendationFeed> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Recommendation feed request failed: HTTP ${response.status}`);
  }

  const payload: unknown = await response.json();
  if (!isRecommendationFeed(payload)) {
    throw new Error("Recommendation feed has an unsupported or invalid format.");
  }

  return payload;
}
