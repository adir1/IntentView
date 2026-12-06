import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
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
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>IntentView</Text>
      <Text style={styles.subtitle}>Intentional YouTube curation.</Text>
      {loading && <ActivityIndicator accessibilityLabel="Loading recommendations" />}
      {error && <Text accessibilityRole="alert">{error}</Text>}
      {feed && (
        <>
          <Text>Updated {new Date(feed.generatedAt).toLocaleString()}</Text>
          {feed.categories.map((category) => (
            <View key={category.id} style={styles.category}>
              <Text style={styles.categoryTitle}>{category.title}</Text>
              {category.recommendations.length === 0 ? (
                <Text>No recommendations in this category yet.</Text>
              ) : (
                category.recommendations.map((video) => (
                  <Pressable
                    key={video.videoId}
                    accessibilityRole="link"
                    onPress={() => void Linking.openURL(video.url)}
                    style={styles.video}
                  >
                    <Text style={styles.videoTitle}>{video.title}</Text>
                    <Text>{video.channelTitle}</Text>
                    <Text>{video.description}</Text>
                  </Pressable>
                ))
              )}
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 24,
    paddingTop: 64
  },
  title: {
    fontSize: 28,
    fontWeight: "700"
  },
  subtitle: {
    marginBottom: 24
  },
  category: {
    marginTop: 24
  },
  categoryTitle: {
    fontSize: 20,
    fontWeight: "600",
    marginBottom: 12
  },
  video: {
    marginBottom: 20
  },
  videoTitle: {
    fontWeight: "600",
    marginBottom: 4
  }
});
