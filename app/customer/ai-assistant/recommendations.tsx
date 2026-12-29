import { RecommendationCard } from '@/components/ai/RecommendationCard';
import { Text } from '@/components/ui/Text';
import { Spacing } from '@/constants/spacing';
import { getThemeColors, useTheme } from '@/hooks/use-theme';
import { useAI } from '@/hooks/useAI';
import { Recommendation } from '@/services/ai/recommendation.service';
import { useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

export default function RecommendationsScreen() {
    const router = useRouter();
    const { recommendations, isLoadingRecommendations, refreshRecommendations } = useAI();
    const { colorScheme } = useTheme();
    const colors = getThemeColors(colorScheme);

    // Hardcode a userId for demo purposes until Auth is fully linked
    const DEMO_USER_ID = 'user-123';

    useEffect(() => {
        refreshRecommendations(DEMO_USER_ID);
    }, [refreshRecommendations]);

    const handlePress = (rec: Recommendation) => {
        router.push(`/customer/service/${rec.serviceId}`);
    };

    return (
        <ScrollView style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={styles.header}>
                <Text variant="headline-medium">For You</Text>
                <Text variant="body-medium" style={{ color: colors.textSecondary }}>
                    Personalized picks based on your style and history.
                </Text>
            </View>

            {isLoadingRecommendations ? (
                <View style={styles.loading}>
                    <Text>Loading tailored suggestions...</Text>
                </View>
            ) : (
                <View style={styles.grid}>
                    {recommendations.map((rec) => (
                        <View key={rec.id} style={styles.cardWrapper}>
                            <RecommendationCard
                                recommendation={rec}
                                onPress={handlePress}
                                onBook={() => router.push(`/customer/booking/${rec.serviceId}`)}
                            />
                        </View>
                    ))}
                </View>
            )}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        padding: Spacing.md,
    },
    header: {
        marginBottom: Spacing.lg,
    },
    grid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: Spacing.md,
    },
    cardWrapper: {
        // In a real app we might want responsive grid logic
        marginBottom: Spacing.md,
    },
    loading: {
        padding: Spacing.xl,
        alignItems: 'center',
    }
});
