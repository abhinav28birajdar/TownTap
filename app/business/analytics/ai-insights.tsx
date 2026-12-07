import { Card, CardContent } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { Spacing } from '@/constants/spacing';
import { getThemeColors, useTheme } from '@/hooks/use-theme';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

export default function AIInsightsScreen() {
    const router = useRouter();
    const { colorScheme } = useTheme();
    const colors = getThemeColors(colorScheme);

    const items = [
        {
            title: 'Demand Forecast',
            desc: 'Predict busy hours and staffing needs.',
            icon: 'calendar',
            color: colors.primary,
            route: '/business/analytics/demand-forecast'
        },
        {
            title: 'Smart Pricing',
            desc: 'Optimize prices based on market trends.',
            icon: 'pricetag',
            color: colors.success,
            route: '/business/analytics/pricing-recommendations'
        },
        {
            title: 'Customer LTV',
            desc: 'Identify high-value clients and churn risks.',
            icon: 'people',
            color: colors.info,
            route: '/business/analytics/customer-ltv'
        }
    ];

    return (
        <ScrollView style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={styles.header}>
                <Text variant="headline-medium">AI Insights</Text>
                <Text variant="body-medium" style={{ color: colors.textSecondary }}>
                    Leverage advanced analytics to grow your business.
                </Text>
            </View>

            <View style={styles.grid}>
                {items.map((item, index) => (
                    <Card
                        key={index}
                        style={styles.card}
                        pressable
                        onPress={() => router.push(item.route)}
                    >
                        <CardContent style={{ alignItems: 'center', padding: Spacing.lg }}>
                            <View style={[styles.iconContainer, { backgroundColor: item.color + '20' }]}>
                                <Ionicons name={item.icon as any} size={32} color={item.color} />
                            </View>
                            <Text variant="title-medium" style={{ marginTop: Spacing.md, textAlign: 'center' }}>
                                {item.title}
                            </Text>
                            <Text variant="body-small" style={{ textAlign: 'center', color: colors.textSecondary, marginTop: 4 }}>
                                {item.desc}
                            </Text>
                        </CardContent>
                    </Card>
                ))}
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
    grid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: Spacing.md,
    },
    card: {
        width: '47%', // roughly half width with gap
        marginBottom: Spacing.md,
    },
    iconContainer: {
        width: 60,
        height: 60,
        borderRadius: 30,
        justifyContent: 'center',
        alignItems: 'center',
    }
});
