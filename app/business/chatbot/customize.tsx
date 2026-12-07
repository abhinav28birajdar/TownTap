import { Button } from '@/components/ui/button';
import { Input, TextArea } from '@/components/ui/input'; // Assuming TextArea created or exported from Input file
import { Text } from '@/components/ui/Text';
import { Spacing } from '@/constants/spacing';
import { getThemeColors, useTheme } from '@/hooks/use-theme';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

export default function CustomizeChatbotScreen() {
    const { colorScheme } = useTheme();
    const colors = getThemeColors(colorScheme);

    const [welcomeMessage, setWelcomeMessage] = useState("Hi! How can I help you?");
    const [tone, setTone] = useState("Friendly");

    return (
        <ScrollView style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={styles.header}>
                <Text variant="headline-medium">Customize Bot</Text>
                <Text variant="body-medium" style={{ color: colors.textSecondary }}>
                    Adjust how the AI represents your business.
                </Text>
            </View>

            <View style={styles.section}>
                <Text variant="title-medium" style={{ marginBottom: Spacing.sm }}>Persona</Text>
                <Input
                    label="Bot Name"
                    placeholder="e.g. TownTap Assistant"
                    defaultValue="TownTap Assistant"
                />

                <Text variant="label-medium" style={{ marginTop: Spacing.md, marginBottom: Spacing.xs }}>Tone of Voice</Text>
                <View style={styles.toneOptions}>
                    {['Professional', 'Friendly', 'Casual', 'Luxury'].map((t) => (
                        <Button
                            key={t}
                            title={t}
                            size="sm"
                            variant={tone === t ? "primary" : "outline"}
                            onPress={() => setTone(t)}
                            style={{ marginRight: 8, marginBottom: 8 }}
                        />
                    ))}
                </View>
            </View>

            <View style={styles.section}>
                <Text variant="title-medium" style={{ marginBottom: Spacing.sm }}>Responses</Text>
                <TextArea
                    label="Welcome Message"
                    value={welcomeMessage}
                    onChangeText={setWelcomeMessage}
                    rows={3}
                />
            </View>

            <Button title="Save Changes" fullWidth size="lg" style={{ marginTop: Spacing.xl }} />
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
        marginBottom: Spacing.xl,
    },
    toneOptions: {
        flexDirection: 'row',
        flexWrap: 'wrap',
    }
});
