import { GoogleGenerativeAI } from "@google/generative-ai";

const API_KEY = import.meta.env.VITE_GEMINI_API_KEY;

if (!API_KEY) {
    console.error("[GeminiService] VITE_GEMINI_API_KEY is missing. AI coaching will be disabled.");
}

const genAI = API_KEY ? new GoogleGenerativeAI(API_KEY) : null;

export interface CoachingInput {
    action: string;
    failureReason: string;
    confidence: number;
    metrics?: Record<string, any>;
}

export class GeminiService {
    /**
     * Get a single coaching sentence from Gemini based on rejection data.
     */
    public static async getCoachingSentence(input: CoachingInput, signal?: AbortSignal): Promise<string> {
        if (!genAI) {
            throw new Error("Gemini AI is not configured.");
        }

        if (signal?.aborted) throw new Error("Aborted");

        console.log("GEMINI REQUEST PAYLOAD:", input);

        const model = genAI.getGenerativeModel({
            model: "gemini-2.0-flash",
            systemInstruction: "You are a motion coach. Explain the mistake in one short, clear sentence."
        });

        const prompt = `Action: ${input.action}. Failure: ${input.failureReason}. Confidence: ${input.confidence}.`;

        try {
            const result = await model.generateContent({
                contents: [{ role: "user", parts: [{ text: prompt }] }],
                generationConfig: {
                    maxOutputTokens: 50,
                    temperature: 0.7,
                }
            });

            if (signal?.aborted) throw new Error("Aborted");

            const rawText = result.response.text().trim();
            console.log("GEMINI RAW RESPONSE:", rawText);

            // Safety: Return only the first sentence and enforce word limit
            const firstSentence = rawText.split(/[.!?]/)[0] + ".";
            const words = firstSentence.split(/\s+/);
            let finalSentence = firstSentence;
            if (words.length > 20) {
                finalSentence = words.slice(0, 20).join(" ") + ".";
            }

            finalSentence = finalSentence + " (AI)";
            console.log("GEMINI FINAL SENTENCE:", finalSentence);

            return finalSentence;
        } catch (error) {
            if ((error as any).name === 'AbortError' || error instanceof Error && error.message === "Aborted") {
                throw error;
            }
            console.error("[GeminiService] API Error:", error);
            throw error;
        }
    }
}
