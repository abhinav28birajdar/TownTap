import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/Card';
import { Input, TextArea } from '@/components/ui/input';
import { Text } from '@/components/ui/Text';
import { Spacing } from '@/constants/spacing';
import { getThemeColors, useTheme } from '@/hooks/use-theme';
import { ChatbotService } from '@/services/ai/chatbot.service';
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

export default function ChatbotTrainingScreen() {
    const { colorScheme } = useTheme();
    const colors = getThemeColors(colorScheme);
    const [faqs, setFaqs] = useState<{ id: string, question: string, answer: string }[]>([]);
    const [isAdding, setIsAdding] = useState(false);
    const [newQ, setNewQ] = useState('');
    const [newA, setNewA] = useState('');

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        const data = await ChatbotService.getTrainingData('biz-123');
        setFaqs(data);
    };

    const handleAdd = () => {
        if (!newQ || !newA) return;
        setFaqs(prev => [...prev, { id: Date.now().toString(), question: newQ, answer: newA }]);
        setNewQ('');
        setNewA('');
        setIsAdding(false);
    };

    return (
        <ScrollView style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={styles.header}>
                <Text variant="headline-medium">Bot Training</Text>
                <Text variant="body-medium" style={{ color: colors.textSecondary }}>
                    Teach your bot to answer common questions.
                </Text>
            </View>

            {isAdding && (
                <Card style={{ marginBottom: Spacing.lg, borderColor: colors.primary, borderWidth: 1 }}>
                    <View style={{ padding: Spacing.md }}>
                        <Text variant="title-medium" style={{ marginBottom: Spacing.md }}>New Q&A</Text>
                        <Input
                            label="User Question"
                            placeholder="e.g. Do you have parking?"
                            value={newQ}
                            onChangeText={setNewQ}
                        />
                        <TextArea
                            label="Bot Answer"
                            placeholder="e.g. Yes, we have a free lot."
                            value={newA}
                            onChangeText={setNewA}
                        />
                        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: Spacing.md, gap: 8 }}>
                            <Button title="Cancel" variant="ghost" onPress={() => setIsAdding(false)} />
                            <Button title="Add Rule" onPress={handleAdd} />
                        </View>
                    </View>
                </Card>
            )}

            {!isAdding && (
                <Button
                    title="Add New Q&A"
                    leftIcon={<Ionicons name="add" size={20} color="white" />}
                    onPress={() => setIsAdding(true)}
                    style={{ marginBottom: Spacing.md }}
                />
            )}

            <View style={styles.list}>
                {faqs.map((item) => (
                    <Card key={item.id} style={{ marginBottom: 12 }}>
                        <View style={{ padding: Spacing.md }}>
                            <Text variant="title-medium" style={{ marginBottom: 4 }}>Q: {item.question}</Text>
                            <Text variant="body-medium" style={{ color: colors.textSecondary }}>A: {item.answer}</Text>
                        </View>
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
    list: {
        paddingBottom: Spacing.xl,
    }
});
