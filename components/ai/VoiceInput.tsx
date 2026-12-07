import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, TouchableOpacity, View } from 'react-native';
import { getThemeColors, useTheme } from '../../hooks/use-theme';
import { Text } from '../ui/Text';

interface VoiceInputProps {
    onResult: (text: string) => void;
    isListening?: boolean;
}

export const VoiceInput: React.FC<VoiceInputProps> = ({ onResult, isListening: externalIsListening }) => {
    const [isListening, setIsListening] = useState(externalIsListening || false);
    const { colorScheme } = useTheme();
    const colors = getThemeColors(colorScheme);

    const toggleListening = () => {
        const newState = !isListening;
        setIsListening(newState);

        if (newState) {
            // Mock voice recognition logic
            setTimeout(() => {
                setIsListening(false);
                onResult("Mock voice search result");
            }, 2000);
        }
    };

    return (
        <TouchableOpacity
            onPress={toggleListening}
            style={[
                styles.container,
                { backgroundColor: isListening ? colors.error : colors.primary }
            ]}
        >
            {isListening ? (
                <View style={styles.listeningContainer}>
                    <ActivityIndicator color="white" size="small" style={{ marginRight: 8 }} />
                    <Text style={{ color: 'white', fontWeight: 'bold' }}>Listening...</Text>
                </View>
            ) : (
                <Ionicons name="mic" size={24} color="white" />
            )}
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    container: {
        borderRadius: 24,
        padding: 12,
        alignItems: 'center',
        justifyContent: 'center',
        minWidth: 48,
        minHeight: 48,
    },
    listeningContainer: {
        flexDirection: 'row',
        alignItems: 'center',
    }
});
