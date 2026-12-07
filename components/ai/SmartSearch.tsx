import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Spacing } from '../../constants/spacing';
import { BorderRadius, Shadows } from '../../constants/theme';
import { getThemeColors, useTheme } from '../../hooks/use-theme';
import { Input } from '../ui/Input';
import { Text } from '../ui/Text';

interface SmartSearchProps {
    onSearch: (query: string) => void;
    suggestions?: string[];
}

export const SmartSearch: React.FC<SmartSearchProps> = ({ onSearch, suggestions = [] }) => {
    const { colorScheme } = useTheme();
    const colors = getThemeColors(colorScheme);
    const [query, setQuery] = useState('');
    const [isFocused, setIsFocused] = useState(false);

    const handleSearch = () => {
        onSearch(query);
        setIsFocused(false);
    };

    const commonSearches = [
        "Haircut near downtown",
        "Massage under $50",
        "Open now",
        "Car wash on weekend"
    ];

    return (
        <View style={styles.container}>
            <Input
                value={query}
                onChangeText={setQuery}
                placeholder="Try 'Haircut near me under $30'..."
                leftIcon="search"
                rightIcon={query ? "arrow-forward" : "mic"}
                onRightIconPress={query ? handleSearch : () => console.log('Voice Search Triggered')}
                onFocus={() => setIsFocused(true)}
                onBlur={() => {
                    // Delay blur to allow clicks on predictions
                    setTimeout(() => setIsFocused(false), 200);
                }}
                containerStyle={styles.input}
            />

            {isFocused && (query.length === 0 || suggestions.length > 0) && (
                <View style={[styles.predictionsContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <ScrollView keyboardShouldPersistTaps="handled">
                        {query.length === 0 ? (
                            <>
                                <Text variant="label-small" style={{ padding: Spacing.sm, color: colors.textSecondary }}>
                                    Popular Searches
                                </Text>
                                {commonSearches.map((item, index) => (
                                    <TouchableOpacity
                                        key={index}
                                        style={[styles.predictionItem, { borderBottomColor: colors.border }]}
                                        onPress={() => {
                                            setQuery(item);
                                            onSearch(item);
                                            setIsFocused(false);
                                        }}
                                    >
                                        <Ionicons name="trending-up" size={16} color={colors.primary} style={{ marginRight: 8 }} />
                                        <Text>{item}</Text>
                                    </TouchableOpacity>
                                ))}
                            </>
                        ) : (
                            suggestions.map((item, index) => (
                                <TouchableOpacity
                                    key={index}
                                    style={[styles.predictionItem, { borderBottomColor: colors.border }]}
                                    onPress={() => {
                                        setQuery(item);
                                        onSearch(item);
                                        setIsFocused(false);
                                    }}
                                >
                                    <Ionicons name="search-outline" size={16} color={colors.textSecondary} style={{ marginRight: 8 }} />
                                    <Text>{item}</Text>
                                </TouchableOpacity>
                            ))
                        )}
                    </ScrollView>
                </View>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        zIndex: 100,
    },
    input: {
        marginBottom: 0,
    },
    predictionsContainer: {
        position: 'absolute',
        top: 50, // Height of input
        left: 0,
        right: 0,
        maxHeight: 200,
        borderWidth: 1,
        borderRadius: BorderRadius.md,
        ...Shadows.medium,
        overflow: 'hidden',
    },
    predictionItem: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: Spacing.md,
        borderBottomWidth: 1,
    }
});
