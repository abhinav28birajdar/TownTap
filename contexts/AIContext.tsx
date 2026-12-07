import { useAuth } from '@/contexts/auth-context';
import { ChatbotService, ChatMessage } from '@/services/ai/chatbot.service';
import { Recommendation, RecommendationService, UserPreferences } from '@/services/ai/recommendation.service';
import React, { createContext, useContext, useEffect, useState } from 'react';

interface AIContextType {
    recommendations: Recommendation[];
    isLoadingRecommendations: boolean;
    refreshRecommendations: (userId: string) => Promise<void>;

    chatHistory: ChatMessage[];
    isSendingMessage: boolean;
    sendMessage: (text: string) => Promise<void>;
    clearChat: () => void;

    userPreferences: UserPreferences | null;
    updatePreferences: (prefs: Partial<UserPreferences>) => Promise<void>;
}

const AIContext = createContext<AIContextType | undefined>(undefined);

export const AIProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const { user } = useAuth();
    const userId = user?.id;

    const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
    const [isLoadingRecommendations, setIsLoadingRecommendations] = useState(false);

    const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
    const [isSendingMessage, setIsSendingMessage] = useState(false);

    const [userPreferences, setUserPreferences] = useState<UserPreferences | null>(null);

    // Initial Fetch if userId is provided
    useEffect(() => {
        if (userId) {
            refreshRecommendations(userId);
            fetchPreferences(userId);

            // Initial greeting if chat is empty
            if (chatHistory.length === 0) {
                setChatHistory([{
                    id: 'init',
                    role: 'assistant',
                    content: 'Hi there! I am your TownTap personal assistant. How can I help you find local services today?',
                    timestamp: new Date()
                }]);
            }
        }
    }, [userId]);

    const fetchPreferences = async (uid: string) => {
        try {
            const prefs = await RecommendationService.getUserPreferences(uid);
            setUserPreferences(prefs);
        } catch (e) {
            console.error("Failed to fetch prefs", e);
        }
    };

    const refreshRecommendations = async (uid: string) => {
        setIsLoadingRecommendations(true);
        try {
            const data = await RecommendationService.getRecommendations(uid);
            setRecommendations(data);
        } catch (error) {
            console.error('Failed to load recommendations', error);
        } finally {
            setIsLoadingRecommendations(false);
        }
    };

    const sendMessage = async (text: string) => {
        const userMsg: ChatMessage = {
            id: Date.now().toString(),
            role: 'user',
            content: text,
            timestamp: new Date()
        };

        setChatHistory(prev => [...prev, userMsg]);
        setIsSendingMessage(true);

        try {
            const response = await ChatbotService.sendMessage(text, chatHistory);
            setChatHistory(prev => [...prev, response]);
        } catch (error: any) {
            console.error("Chat error", error);
            // Add error message to chat
            setChatHistory(prev => [...prev, {
                id: Date.now().toString() + 'err',
                role: 'system',
                content: error?.message?.includes('Network request failed')
                    ? "I'm having trouble connecting to my brain! Please check your internet connection."
                    : "Sorry, I'm having trouble processing that right now.",
                timestamp: new Date()
            }]);
        } finally {
            setIsSendingMessage(false);
        }
    };

    const clearChat = () => {
        setChatHistory([{
            id: 'init-' + Date.now(),
            role: 'assistant',
            content: 'Chat cleared. How else can I help you today?',
            timestamp: new Date()
        }]);
    };

    const updatePreferences = async (prefs: Partial<UserPreferences>) => {
        if (!userId) return;
        try {
            await RecommendationService.updatePreferences(userId, prefs);
            setUserPreferences(prev => prev ? { ...prev, ...prefs } : null);
            refreshRecommendations(userId);
        } catch (e) {
            console.error("Failed to update preferences", e);
        }
    };

    return (
        <AIContext.Provider value={{
            recommendations,
            isLoadingRecommendations,
            refreshRecommendations: (uid) => refreshRecommendations(uid),
            chatHistory,
            isSendingMessage,
            sendMessage,
            clearChat,
            userPreferences,
            updatePreferences
        }}>
            {children}
        </AIContext.Provider>
    );
};


export const useAI = () => {
    const context = useContext(AIContext);
    if (context === undefined) {
        throw new Error('useAI must be used within an AIProvider');
    }
    return context;
};
