import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  Text,
  View
} from "react-native";
import {
  fetchRecommendationFeed,
  type RecommendationFeed
} from "@intentview/core";

const feedUrl = process.env.EXPO_PUBLIC_RECOMMENDATIONS_URL;

export default function App() {
  const [feed, setFeed] = useState<RecommendationFeed | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!feedUrl) {
      setError("Set EXPO_PUBLIC_RECOMMENDATIONS_URL to the public recommendations.json URL.");
      setLoading(false);
      return;
    }

    let active = true;
    fetchRecommendationFeed(feedUrl)
      .then((result) => {
        if (active) setFeed(result);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Could not load recommendations.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <ScrollView className="flex-1 bg-white">
      <View className="p-6 pt-16">
        <Text className="text-3xl font-bold text-slate-900">IntentView</Text>
        <Text className="mb-6 text-slate-600">Intentional YouTube curation.</Text>
        {loading && <ActivityIndicator accessibilityLabel="Loading recommendations" />}
        {error && (
          <Text className="rounded-lg bg-red-50 p-4 text-red-700" accessibilityRole="alert">
            {error}
          </Text>
        )}
        {feed && (
          <>
            <Text className="text-sm text-slate-500">
              Updated {new Date(feed.generatedAt).toLocaleString()}
            </Text>
            {feed.categories.map((category) => (
              <View key={category.id} className="mt-6">
                <Text className="mb-3 text-xl font-semibold text-slate-900">
                  {category.title}
                </Text>
                {category.recommendations.length === 0 ? (
                  <Text className="text-slate-600">
                    No recommendations in this category yet.
                  </Text>
                ) : (
                  category.recommendations.map((video) => (
                    <Pressable
                      key={video.videoId}
                      accessibilityRole="link"
                      onPress={() => void Linking.openURL(video.url)}
                      className="mb-5 rounded-xl border border-slate-200 p-4"
                    >
                      <Text className="font-semibold text-blue-700">{video.title}</Text>
                      <Text className="mt-1 text-sm text-slate-600">{video.channelTitle}</Text>
                      <Text className="mt-3 text-sm leading-5 text-slate-700">
                        {video.description}
                      </Text>
                    </Pressable>
                  ))
                )}
              </View>
            ))}
          </>
        )}
      </View>
    </ScrollView>
  );
}
