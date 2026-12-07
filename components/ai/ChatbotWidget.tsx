import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { StyleSheet, TouchableOpacity, View, ViewStyle } from 'react-native';
import { Shadows } from '../../constants/theme';
import { getThemeColors, useTheme } from '../../hooks/use-theme';
import { Text } from '../ui/Text';

interface ChatbotWidgetProps {
    style?: ViewStyle;
}

export const ChatbotWidget: React.FC<ChatbotWidgetProps> = ({ style }) => {
    const router = useRouter();
    const { colorScheme } = useTheme();
    const colors = getThemeColors(colorScheme);

    const handlePress = () => {
        // Navigate to the AI Chat screen
        // Assuming the route is defined in the app structure
        router.push('/customer/ai-assistant/chat');
    };

    return (
        <TouchableOpacity
            style={[
                styles.container,
                { backgroundColor: colors.primary },
                style
            ]}
            onPress={handlePress}
            activeOpacity={0.8}
        >
            <Ionicons name="chatbubble-ellipses-outline" size={28} color="#FFFFFF" />
            <View style={styles.badge}>
                <Text style={styles.badgeText}>AI</Text>
            </View>
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    container: {
        position: 'absolute',
        bottom: 24,
        right: 24,
        width: 60,
        height: 60,
        borderRadius: 30,
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 1000,
        ...Shadows.large,
    },
    badge: {
        position: 'absolute',
        top: -5,
        right: -5,
        backgroundColor: '#EF4444',
        borderRadius: 10,
        paddingHorizontal: 6,
        paddingVertical: 2,
    },
    badgeText: {
        color: 'white',
        fontSize: 10,
        fontWeight: 'bold',
    }
});
