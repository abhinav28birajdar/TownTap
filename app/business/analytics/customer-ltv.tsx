import { Card, CardContent } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { Spacing } from '@/constants/spacing';
import { getThemeColors, useTheme } from '@/hooks/use-theme';
import { CustomerLTV, PredictionService } from '@/services/ai/prediction.service';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

export default function CustomerLTVScreen() {
    const { colorScheme } = useTheme();
    const colors = getThemeColors(colorScheme);
    const [customers, setCustomers] = useState<CustomerLTV[]>([]);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        const data = await PredictionService.getCustomerLTV('biz-123');
        setCustomers(data);
    };

    const getSegmentColor = (segment: string) => {
        switch (segment) {
            case 'High Value': return colors.primary;
            case 'At Risk': return colors.error;
            case 'Loyal': return colors.success;
            default: return colors.textSecondary;
        }
    };

    return (
        <ScrollView style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={styles.header}>
                <Text variant="headline-medium">Customer LTV</Text>
                <Text variant="body-medium" style={{ color: colors.textSecondary }}>
                    Lifetime Value predictions & churn risk.
                </Text>
            </View>

            {customers.map((customer) => (
                <Card key={customer.customerId} style={styles.card}>
                    <CardContent>
                        <View style={styles.row}>
                            <View>
                                <Text variant="title-medium">{customer.customerName}</Text>
                                <View style={[styles.badge, { backgroundColor: getSegmentColor(customer.segment) + '20' }]}>
                                    <Text variant="label-small" style={{ color: getSegmentColor(customer.segment) }}>
                                        {customer.segment}
                                    </Text>
                                </View>
                            </View>
                            <View style={{ alignItems: 'flex-end' }}>
                                <Text variant="body-small" style={{ color: colors.textTertiary }}>Predicted LTV</Text>
                                <Text variant="title-medium">${customer.predictedLTV}</Text>
                            </View>
                        </View>

                        <View style={styles.riskContainer}>
                            <Text variant="label-small">Churn Risk</Text>
                            <View style={styles.progressBar}>
                                <View
                                    style={[
                                        styles.progressFill,
                                        {
                                            width: `${customer.churnRisk * 100}%`,
                                            backgroundColor: customer.churnRisk > 0.5 ? colors.error : colors.success
                                        }
                                    ]}
                                />
                            </View>
                        </View>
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
        alignItems: 'flex-start',
        marginBottom: Spacing.md,
    },
    badge: {
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 4,
        alignSelf: 'flex-start',
        marginTop: 4,
    },
    riskContainer: {
        marginTop: Spacing.sm,
    },
    progressBar: {
        height: 6,
        backgroundColor: '#eee',
        borderRadius: 3,
        marginTop: 4,
        overflow: 'hidden',
    },
    progressFill: {
        height: '100%',
        borderRadius: 3,
    }
});
