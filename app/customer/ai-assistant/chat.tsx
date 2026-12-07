import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/Text';
import { Spacing } from '@/constants/spacing';
import { getThemeColors, useTheme } from '@/hooks/use-theme';
import { useAI } from '@/hooks/useAI';
import { ChatMessage } from '@/services/ai/chatbot.service';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, SafeAreaView, StyleSheet, View } from 'react-native';

export default function AIChatScreen() {
    const router = useRouter();
    const { chatHistory, sendMessage, isSendingMessage } = useAI();
    const { colorScheme } = useTheme();
    const colors = getThemeColors(colorScheme);
    const [inputText, setInputText] = React.useState('');
    const flatListRef = useRef<FlatList>(null);

    useEffect(() => {
        // Scroll to bottom on new message
        if (chatHistory.length > 0) {
            setTimeout(() => {
                flatListRef.current?.scrollToEnd({ animated: true });
            }, 200);
        }
    }, [chatHistory]);

    const handleSend = async () => {
        if (!inputText.trim()) return;
        const text = inputText;
        setInputText('');
        await sendMessage(text);
    };

    const renderItem = ({ item }: { item: ChatMessage }) => {
        const isUser = item.role === 'user';
        return (
            <View style={[
                styles.messageContainer,
                isUser ? styles.userMessage : styles.botMessage,
                { backgroundColor: isUser ? colors.primary : colors.card }
            ]}>
                {!isUser && (
                    <View style={styles.botIcon}>
                        <Ionicons name="sparkles" size={16} color={colors.primary} />
                    </View>
                )}
                <View style={{ flex: 1 }}>
                    <Text style={{ color: isUser ? '#FFFFFF' : colors.text }}>
                        {item.content}
                    </Text>
                    {item.relatedData && item.relatedData.type === 'service' && (
                        <View style={[styles.relatedCard, { backgroundColor: colors.background }]}>
                            <Text variant="title-small">{item.relatedData.title}</Text>
                            <Text variant="body-small">${item.relatedData.price}</Text>
                            <Button
                                title="View Details"
                                size="sm"
                                variant="outline"
                                style={{ marginTop: 8, height: 32 }}
                                onPress={() => router.push(`/customer/service/${item.relatedData.id}`)}
                            />
                        </View>
                    )}
                </View>
            </View>
        );
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={[styles.header, { borderBottomColor: colors.border }]}>
                <Ionicons name="arrow-back" size={24} color={colors.text} onPress={() => router.back()} />
                <Text variant="title-medium" style={{ marginLeft: 16 }}>AI Assistant</Text>
            </View>

            <FlatList
                ref={flatListRef}
                data={chatHistory}
                renderItem={renderItem}
                keyExtractor={item => item.id}
                contentContainerStyle={styles.listContent}
                style={{ flex: 1 }}
            />

            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
            >
                <View style={[styles.inputContainer, { borderTopColor: colors.border, backgroundColor: colors.card }]}>
                    <Input
                        value={inputText}
                        onChangeText={setInputText}
                        placeholder="Ask me anything..."
                        containerStyle={{ flex: 1, marginBottom: 0 }}
                        rightIcon={isSendingMessage ? undefined : "send"}
                        onRightIconPress={handleSend}
                        onSubmitEditing={handleSend}
                        returnKeyType="send"
                    />
                </View>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: Spacing.md,
        borderBottomWidth: 1,
    },
    listContent: {
        padding: Spacing.md,
        paddingBottom: Spacing.xl,
    },
    messageContainer: {
        maxWidth: '80%',
        padding: 12,
        borderRadius: 16,
        marginBottom: 12,
        flexDirection: 'row',
    },
    userMessage: {
        alignSelf: 'flex-end',
        borderBottomRightRadius: 4,
    },
    botMessage: {
        alignSelf: 'flex-start',
        borderTopLeftRadius: 4,
    },
    botIcon: {
        marginRight: 8,
        justifyContent: 'center',
    },
    inputContainer: {
        flexDirection: 'row',
        padding: Spacing.md,
        borderTopWidth: 1,
        alignItems: 'center',
    },
    relatedCard: {
        marginTop: 8,
        padding: 8,
        borderRadius: 8,
    }
});
