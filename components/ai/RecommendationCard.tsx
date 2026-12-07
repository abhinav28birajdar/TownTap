import { Button } from '@/components/ui/button';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Spacing } from '../../constants/spacing';
import { getThemeColors, useTheme } from '../../hooks/use-theme';
import { Recommendation } from '../../services/ai/recommendation.service';
import { Card, CardContent, CardFooter } from '../ui/Card';
import { Text } from '../ui/Text';

interface RecommendationCardProps {
    recommendation: Recommendation;
    onPress?: (rec: Recommendation) => void;
    onBook?: (rec: Recommendation) => void;
}

export const RecommendationCard: React.FC<RecommendationCardProps> = ({
    recommendation,
    onPress,
    onBook,
}) => {
    const { colorScheme } = useTheme();
    const colors = getThemeColors(colorScheme);

    return (
        <Card
            style={styles.card}
            onPress={() => onPress?.(recommendation)}
            pressable
        >
            <Image
                source={{ uri: recommendation.imageUrl }}
                style={styles.image}
            />
            <View style={styles.reasonContainer}>
                <Ionicons name="sparkles" size={12} color="#FFFFFF" style={{ marginRight: 4 }} />
                <Text style={styles.reasonText} numberOfLines={1}>
                    {recommendation.reason}
                </Text>
            </View>

            <CardContent style={styles.content}>
                <Text variant="title-medium" numberOfLines={1} style={{ marginBottom: 4 }}>
                    {recommendation.title}
                </Text>
                <Text variant="body-small" style={{ color: colors.textSecondary }} numberOfLines={2}>
                    {recommendation.description}
                </Text>

                <View style={styles.priceContainer}>
                    {recommendation.discountedPrice ? (
                        <>
                            <Text variant="title-medium" style={{ color: colors.primary, marginRight: 8 }}>
                                ${recommendation.discountedPrice}
                            </Text>
                            <Text
                                variant="body-medium"
                                style={{
                                    color: colors.textTertiary,
                                    textDecorationLine: 'line-through'
                                }}
                            >
                                ${recommendation.price}
                            </Text>
                        </>
                    ) : (
                        <Text variant="title-medium" style={{ color: colors.primary }}>
                            ${recommendation.price}
                        </Text>
                    )}
                </View>
            </CardContent>

            <CardFooter style={styles.footer}>
                <Button
                    title="Book Now"
                    size="sm"
                    fullWidth
                    onPress={() => onBook?.(recommendation)}
                />
            </CardFooter>
        </Card>
    );
};

const styles = StyleSheet.create({
    card: {
        width: 220,
        marginRight: Spacing.md,
    },
    image: {
        width: '100%',
        height: 120,
        borderRadius: 8,
    },
    content: {
        padding: Spacing.sm,
    },
    footer: {
        paddingHorizontal: Spacing.sm,
        paddingBottom: Spacing.sm,
    },
    reasonContainer: {
        position: 'absolute',
        top: 8,
        left: 8,
        backgroundColor: 'rgba(99, 102, 241, 0.9)', // Indigo with opacity
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 12,
        flexDirection: 'row',
        alignItems: 'center',
    },
    reasonText: {
        color: '#FFFFFF',
        fontSize: 10,
        fontWeight: 'bold',
    },
    priceContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: Spacing.xs,
    }
});
