
export interface DemandForecast {
    date: string;
    predictedBookings: number;
    confidence: number;
    factors: string[]; // e.g., "Holiday", "Historical Trend"
}

export interface PricingRecommendation {
    serviceId: string;
    serviceName: string;
    currentPrice: number;
    recommendedPrice: number;
    reason: string;
    potentialRevenueIncrease: number;
}

export interface CustomerLTV {
    customerId: string;
    customerName: string;
    currentLTV: number;
    predictedLTV: number;
    churnRisk: number; // 0-1
    segment: 'High Value' | 'At Risk' | 'New' | 'Loyal';
}


export const PredictionService = {
    getDemandForecast: async (businessId: string, days: number = 7): Promise<DemandForecast[]> => {
        await new Promise(resolve => setTimeout(resolve, 1200));

        const forecasts: DemandForecast[] = [];
        const today = new Date();

        for (let i = 0; i < days; i++) {
            const date = new Date(today);
            date.setDate(today.getDate() + i);
            const isWeekend = date.getDay() === 0 || date.getDay() === 6;

            forecasts.push({
                date: date.toISOString().split('T')[0],
                predictedBookings: isWeekend ? Math.floor(Math.random() * 20) + 20 : Math.floor(Math.random() * 10) + 5,
                confidence: 0.8 + (Math.random() * 0.15),
                factors: isWeekend ? ['Weekend High Demand'] : ['Normal Weekday']
            });
        }
        return forecasts;
    },

    getPricingRecommendations: async (businessId: string): Promise<PricingRecommendation[]> => {
        await new Promise(resolve => setTimeout(resolve, 1000));
        return [
            {
                serviceId: '1',
                serviceName: 'Standard Haircut',
                currentPrice: 30,
                recommendedPrice: 35,
                reason: 'High demand predicted for next week',
                potentialRevenueIncrease: 150
            },
            {
                serviceId: '2',
                serviceName: 'Manicure',
                currentPrice: 25,
                recommendedPrice: 22,
                reason: 'Competitor prices are lower; lower price may increase volume',
                potentialRevenueIncrease: 80
            }
        ];
    },

    getCustomerLTV: async (businessId: string): Promise<CustomerLTV[]> => {
        await new Promise(resolve => setTimeout(resolve, 1500));
        return [
            { customerId: 'c1', customerName: 'Alice Johnson', currentLTV: 450, predictedLTV: 1200, churnRisk: 0.1, segment: 'Loyal' },
            { customerId: 'c2', customerName: 'Bob Smith', currentLTV: 150, predictedLTV: 300, churnRisk: 0.4, segment: 'New' },
            { customerId: 'c3', customerName: 'Charlie Brown', currentLTV: 800, predictedLTV: 850, churnRisk: 0.8, segment: 'At Risk' },
            { customerId: 'c4', customerName: 'Diana Prince', currentLTV: 2000, predictedLTV: 5000, churnRisk: 0.05, segment: 'High Value' },
        ];
    }
};
