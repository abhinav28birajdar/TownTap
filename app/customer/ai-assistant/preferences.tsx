import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/Text';
import { Spacing } from '@/constants/spacing';
import { getThemeColors, useTheme } from '@/hooks/use-theme';
import { useAI } from '@/hooks/useAI';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';

export default function PreferencesScreen() {
    const router = useRouter();
    const { userPreferences, updatePreferences } = useAI();
    const { colorScheme } = useTheme();
    const colors = getThemeColors(colorScheme);

    const [priceRange, setPriceRange] = useState(userPreferences?.preferredPriceRange?.max || 100);
    const [notifications, setNotifications] = useState(true);

    const handleSave = async () => {
        await updatePreferences({
            preferredPriceRange: { min: 0, max: priceRange },
            // ... other fields
        });
        router.back();
    };

    return (
        <ScrollView style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={styles.header}>
                <Text variant="headline-medium">Preferences</Text>
                <Text variant="body-medium" style={{ color: colors.textSecondary }}>
                    Teach the AI what you like.
                </Text>
            </View>

            <View style={[styles.section, { backgroundColor: colors.card }]}>
                <Text variant="title-medium" style={{ marginBottom: Spacing.md }}>Budget</Text>
                <Text>Max Price: ${priceRange}</Text>
                {/* Fallback slider simulation if Slider component is complex or missing */}
                <View style={styles.sliderContainer}>
                    <View style={{ height: 4, backgroundColor: colors.border, flex: 1, borderRadius: 2 }}>
                        <View style={{ width: `${(priceRange / 200) * 100}%`, height: '100%', backgroundColor: colors.primary }} />
                    </View>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
                        <Button title="-" size="sm" variant="outline" onPress={() => setPriceRange(Math.max(0, priceRange - 10))} />
                        <Button title="+" size="sm" variant="outline" onPress={() => setPriceRange(Math.min(500, priceRange + 10))} />
                    </View>
                </View>
            </View>

            <View style={[styles.section, { backgroundColor: colors.card }]}>
                <Text variant="title-medium" style={{ marginBottom: Spacing.md }}>AI Features</Text>
                <View style={styles.row}>
                    <Text>Personalized Notifications</Text>
                    <Switch
                        value={notifications}
                        onValueChange={setNotifications}
                        trackColor={{ true: colors.primary }}
                    />
                </View>
            </View>

            <Button title="Save Preferences" onPress={handleSave} size="lg" fullWidth style={{ marginTop: Spacing.xl }} />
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
    section: {
        padding: Spacing.md,
        borderRadius: 12,
        marginBottom: Spacing.md,
    },
    row: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    sliderContainer: {
        marginTop: Spacing.md,
    }
});
