import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { Spacing } from '@/constants/spacing';
import { getThemeColors, useTheme } from '@/hooks/use-theme';
import { PredictionService, PricingRecommendation } from '@/services/ai/prediction.service';
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

export default function PricingRecommendationsScreen() {
    const { colorScheme } = useTheme();
    const colors = getThemeColors(colorScheme);
    const [recommendations, setRecommendations] = useState<PricingRecommendation[]>([]);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        const data = await PredictionService.getPricingRecommendations('biz-123');
        setRecommendations(data);
    };

    return (
        <ScrollView style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={styles.header}>
                <Text variant="headline-medium">Smart Pricing</Text>
                <Text variant="body-medium" style={{ color: colors.textSecondary }}>
                    AI-driven suggestions to optimize your revenue.
                </Text>
            </View>

            {recommendations.map((rec) => (
                <Card key={rec.serviceId} style={styles.card}>
                    <CardContent>
                        <View style={styles.row}>
                            <View style={{ flex: 1 }}>
                                <Text variant="title-medium">{rec.serviceName}</Text>
                                <Text variant="body-small" style={{ color: colors.textSecondary }}>
                                    Current: <Text style={{ textDecorationLine: 'line-through' }}>${rec.currentPrice}</Text>
                                </Text>
                            </View>
                            <View style={styles.priceTag}>
                                <Text variant="headline-small" style={{ color: colors.primary }}>
                                    ${rec.recommendedPrice}
                                </Text>
                            </View>
                        </View>

                        <View style={[styles.reasonBox, { backgroundColor: colors.surfaceSecondary }]}>
                            <Ionicons name="trending-up" size={16} color={colors.success} style={{ marginRight: 8 }} />
                            <Text variant="body-small" style={{ flex: 1 }}>{rec.reason}</Text>
                        </View>

                        <View style={styles.actions}>
                            <Button
                                title="Apply Price"
                                size="sm"
                                leftIcon={<Ionicons name="checkmark" size={16} color="white" />}
                            />
                            <Button title="Ignore" size="sm" variant="ghost" />
                        </View>

                        <Text variant="label-small" style={{ color: colors.success, marginTop: 8 }}>
                            Potential +${rec.potentialRevenueIncrease} revenue/week
                        </Text>
                    </CardContent>
                </Card>
            ))}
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
    card: {
        marginBottom: Spacing.md,
    },
    row: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: Spacing.sm,
    },
    priceTag: {
        alignItems: 'flex-end',
    },
    reasonBox: {
        padding: Spacing.sm,
        borderRadius: 8,
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: Spacing.md,
    },
    actions: {
        flexDirection: 'row',
        gap: Spacing.sm,
    }
});
