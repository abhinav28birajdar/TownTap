import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { Spacing } from '@/constants/spacing';
import { getThemeColors, useTheme } from '@/hooks/use-theme';
import { DemandForecast, PredictionService } from '@/services/ai/prediction.service';
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Dimensions, ScrollView, StyleSheet, View } from 'react-native';

export default function DemandForecastScreen() {
    const { colorScheme } = useTheme();
    const colors = getThemeColors(colorScheme);
    const [forecasts, setForecasts] = useState<DemandForecast[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        setLoading(true);
        // Mock business ID
        const data = await PredictionService.getDemandForecast('biz-123');
        setForecasts(data);
        setLoading(false);
    };

    const maxBookings = Math.max(...forecasts.map(f => f.predictedBookings), 1);
    const screenWidth = Dimensions.get('window').width;

    return (
        <ScrollView style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={styles.header}>
                <Text variant="headline-medium">Demand Forecast</Text>
                <Text variant="body-medium" style={{ color: colors.textSecondary }}>
                    Predicted bookings for the next 7 days.
                </Text>
            </View>

            {loading ? (
                <Text style={{ padding: 20 }}>Loading AI predictions...</Text>
            ) : (
                <Card style={styles.chartCard}>
                    <CardHeader title="Next 7 Days" subtitle="AI Confidence Score: High" />
                    <CardContent>
                        <View style={styles.chartContainer}>
                            {forecasts.map((day, index) => (
                                <View key={index} style={styles.barGroup}>
                                    <View style={styles.barContainer}>
                                        <View
                                            style={[
                                                styles.bar,
                                                {
                                                    height: `${(day.predictedBookings / maxBookings) * 100}%`,
                                                    backgroundColor: day.confidence > 0.85 ? colors.primary : colors.secondary
                                                }
                                            ]}
                                        />
                                    </View>
                                    <Text variant="label-small" style={{ marginTop: 4 }}>
                                        {new Date(day.date).getDate()}
                                    </Text>
                                    <Text variant="label-small" style={{ color: colors.textTertiary }}>
                                        {['S', 'M', 'T', 'W', 'T', 'F', 'S'][new Date(day.date).getDay()]}
                                    </Text>
                                </View>
                            ))}
                        </View>
                    </CardContent>
                </Card>
            )}

            <View style={styles.insights}>
                <Text variant="title-medium" style={{ marginBottom: Spacing.md }}>Key Insights</Text>
                {forecasts.some(f => f.predictedBookings > 20) && (
                    <Card style={{ marginBottom: Spacing.sm }}>
                        <CardContent style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <Ionicons name="alert-circle" size={24} color={colors.warning} style={{ marginRight: 12 }} />
                            <View style={{ flex: 1 }}>
                                <Text variant="title-small">High Demand Alert</Text>
                                <Text variant="body-small">Consider adding extra staff for the upcoming weekend.</Text>
                            </View>
                        </CardContent>
                    </Card>
                )}
            </View>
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
    chartCard: {
        marginBottom: Spacing.lg,
        height: 300,
    },
    chartContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-end',
        height: 200,
        paddingTop: 20,
    },
    barGroup: {
        alignItems: 'center',
        flex: 1,
    },
    barContainer: {
        height: '100%',
        width: 12,
        backgroundColor: '#f0f0f0',
        borderRadius: 6,
        justifyContent: 'flex-end',
        overflow: 'hidden',
    },
    bar: {
        width: '100%',
        borderRadius: 6,
    },
    insights: {
        marginTop: Spacing.md,
    }
});
