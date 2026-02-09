export interface CoachingFeedback {
    text: string;
    score: number;
    tips: string[];
}

class GeminiService {
    private static MOCK_RESPONSES = [
        "Great extension! Try to snap your wrist more at the end.",
        "Good speed! Watch your balance on the follow-through.",
        "Powerful punch! Keep your chin tucked in.",
        "Excellent timing! Work on your breathing during the strike."
    ];

    public static async getCoachingSentence(data: { action: string; reason: string; confidence: number }): Promise<string> {
        console.log('[GeminiService] AI Analysis REQUEST sent:', data);

        // Simulation of Gemini response
        await new Promise(resolve => setTimeout(resolve, 1200));

        const coachingMap: Record<string, string[]> = {
            'LOW_ELBOW_EXTENSION': [
                "Your reach was short; extend your arm fully to maximize impact.",
                "Avoid T-rex arms—punch all the way through the target.",
                "Full extension is key to scoring; straighten that elbow!"
            ],
            'POOR_PUNCH_DEPTH': [
                "Your strike lacked depth; push your fist further forward.",
                "Don't pull back too early—drive through the opponent.",
                "Commit to the strike by reaching deeper into the zone."
            ],
            'POOR_KICK_SNAP': [
                "That kick was a bit heavy; snap your leg back faster.",
                "Think of your leg like a whip—quick out, quick in.",
                "Retract your knee immediately after impact for better recovery."
            ],
            'DEFAULT': [
                "Focus on your form; precision leads to power.",
                "Smooth out your motion for a cleaner execution.",
                "Keep your balance centered during the strike."
            ]
        };

        const sentences = coachingMap[data.reason] || coachingMap['DEFAULT'];
        const result = sentences[Math.floor(Math.random() * sentences.length)];
        console.log('[GeminiService] AI Analysis RESPONSE received:', result);
        return result;
    }

    public static async analyzePunch(data: { speed: number; extension: number; timing: number }): Promise<CoachingFeedback> {
        console.log('[GeminiService] Analyzing punch data:', data);

        // MOCK FOR HACKATHON STABILITY
        // In a real scenario, this would be a fetch to Gemini API
        await new Promise(resolve => setTimeout(resolve, 800)); // Simulate API delay

        const randomText = this.MOCK_RESPONSES[Math.floor(Math.random() * this.MOCK_RESPONSES.length)];

        return {
            text: randomText,
            score: Math.min(100, Math.round(data.extension * 100 + data.speed * 10)),
            tips: [
                "Keep your guard up with the other hand",
                "Engage your core for more power",
                "Exhale on impact"
            ]
        };
    }
}

export { GeminiService };
