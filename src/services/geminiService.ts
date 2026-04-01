import { GoogleGenAI, GenerateContentResponse } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function analyzeFoodImage(base64Image: string): Promise<{
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  sugar: number;
  description: string;
  isPescatarian: boolean;
}> {
  const model = "gemini-3-flash-preview";
  const [mimePart, dataPart] = base64Image.split(",");
  const mimeType = mimePart.match(/:(.*?);/)?.[1] || "image/jpeg";

  const prompt = `
    Analyze this food image for a high-performance individual.
    Identify the food items, estimate their weight/volume, and calculate:
    1. Total Calories (kcal)
    2. Protein (g)
    3. Carbs (g)
    4. Fats (g)
    5. Added Sugar (g) - estimate ONLY the added sugar content in grams, ignoring natural sugars from whole fruits or dairy.
    6. A brief description of the meal (e.g., "Large Cappuccino with whole milk").
    7. Is it Pescatarian? (True/False)

    Return ONLY a JSON object in this exact format:
    {
      "calories": number,
      "protein": number,
      "carbs": number,
      "fats": number,
      "sugar": number, // This should contain the ADDED sugar estimate
      "description": "string",
      "isPescatarian": boolean
    }
  `;

  const imagePart = {
    inlineData: {
      mimeType: mimeType,
      data: dataPart,
    },
  };

  const response: GenerateContentResponse = await ai.models.generateContent({
    model,
    contents: { parts: [imagePart, { text: prompt }] },
    config: { responseMimeType: "application/json" }
  });

  try {
    return JSON.parse(response.text || "{}");
  } catch (e) {
    console.error("Failed to parse Gemini response:", response.text);
    throw new Error("Could not analyze image. Please try again.");
  }
}
