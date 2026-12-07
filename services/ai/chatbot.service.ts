
export interface ChatMessage {
    id: string;
    role: 'user' | 'assistant' | 'system';
    content: string;
    timestamp: Date;
    intent?: string; // e.g., 'booking_inquiry', 'support', 'recommendation'
    relatedData?: any; // e.g., a service card to show
}

export const ChatbotService = {
    sendMessage: async (message: string, history: ChatMessage[]): Promise<ChatMessage> => {
        // Simulate AI processing delay
        await new Promise(resolve => setTimeout(resolve, 1500));

        const lowerMsg = message.toLowerCase();
        let responseContent = "I'm sorry, I didn't quite catch that. Could you rephrase?";
        let intent = 'general';
        let relatedData = null;

        if (lowerMsg.includes('haircut') || lowerMsg.includes('hair')) {
            responseContent = "I found some great hair salons near you. 'Style Studio' has an opening today at 4 PM.";
            intent = 'recommendation';
            relatedData = {
                type: 'service',
                id: 'srv-123',
                title: 'Style Studio - Men\'s Cut',
                price: 30
            };
        } else if (lowerMsg.includes('booking') || lowerMsg.includes('schedule')) {
            responseContent = "Would you like me to help you book a service? Please specify the service and preferred time.";
            intent = 'booking_assistance';
        } else if (lowerMsg.includes('price') || lowerMsg.includes('cost')) {
            responseContent = "Prices vary by service. What specific service are you interested in?";
            intent = 'pricing_inquiry';
        } else if (lowerMsg.includes('hello') || lowerMsg.includes('hi')) {
            responseContent = "Hello! I'm your TownTap assistant. How can I help you discover or book a service today?";
        }

        return {
            id: Math.random().toString(36).substring(7),
            role: 'assistant',
            content: responseContent,
            timestamp: new Date(),
            intent,
            relatedData
        };
    },

    getTrainingData: async (businessId: string) => {
        // Mock fetching business FAQs/training data
        await new Promise(resolve => setTimeout(resolve, 1000));
        return [
            { id: '1', question: 'What are your hours?', answer: 'We are open 9am to 6pm Mon-Sat.' },
            { id: '2', question: 'Do you accept walk-ins?', answer: 'Yes, but appointments are preferred.' },
            { id: '3', question: 'Is parking available?', answer: 'Yes, we have a free lot behind the building.' }
        ];
    },

    updateTrainingData: async (businessId: string, data: any) => {
        console.log('Updating AI training data for', businessId);
        await new Promise(resolve => setTimeout(resolve, 1000));
        return true;
    }
};
