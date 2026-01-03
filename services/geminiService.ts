
import { GoogleGenAI, Type } from "@google/genai";
import { ReceiptData, ReceiptItem } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const analyzeReceipt = async (
  base64Image: string, 
  preferredCurrency: string = "₹",
  modelName: string = 'gemini-3-pro-preview'
): Promise<Partial<ReceiptData>> => {
  const model = modelName;
  
  const response = await ai.models.generateContent({
    model,
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: 'image/jpeg',
            data: base64Image,
          },
        },
        {
          text: `You are a high-precision receipt parser. Extract receipt details. Identify the store name and the type of event/meal. 
          MANDATORY: Use "${preferredCurrency}" as the currency for all values. 
          Return a detailed JSON object. Ensure all numeric values are numbers, not strings.`
        }
      ]
    },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          suggestedTitle: { type: Type.STRING },
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                price: { type: Type.NUMBER }
              },
              required: ["name", "price"]
            }
          },
          subtotal: { type: Type.NUMBER },
          tax: { type: Type.NUMBER },
          tip: { type: Type.NUMBER },
          currency: { type: Type.STRING }
        },
        required: ["suggestedTitle", "items", "subtotal", "tax", "tip", "currency"]
      }
    }
  });

  const rawData = JSON.parse(response.text || '{}');
  return {
    ...rawData,
    name: rawData.suggestedTitle || "New Receipt",
    currency: preferredCurrency,
    isPayerConfirmed: false,
    items: (rawData.items || []).map((item: any, index: number) => ({
      ...item,
      id: `item-${index}`,
      assignedTo: []
    }))
  };
};

export interface InterpretationResult {
  type: 'assignment' | 'create_receipt' | 'clarification' | 'confirm_payer';
  assignments?: Array<{
    itemNames: string[];
    people: string[];
    action: 'add' | 'remove' | 'set';
  }>;
  newReceipt?: {
    name: string;
    items: Array<{ name: string; price: number; assignedTo?: string[] }>;
    subtotal?: number;
    tax?: number;
    tip?: number;
    paidBy?: string;
  };
  question?: string;
  explanation: string;
  unknownPeople?: string[];
  suggestedTitle?: string;
}

export const interpretCommand = async (
  command: string, 
  currentReceipt: Partial<ReceiptData> = {},
  groupMembers: string[] = [],
  modelName: string = 'gemini-3-pro-preview'
): Promise<InterpretationResult> => {
  // Ensure we are using the requested model
  const activeModel = modelName || 'gemini-3-pro-preview';
  const isFlash = activeModel.includes('flash');
  
  const itemsState = (currentReceipt.items || []).map(i => 
    `${i.name} (${i.price}): assigned to [${i.assignedTo.join(', ') || 'unassigned'}]`
  ).join('\n');

  const systemInstruction = `
    You are a bill splitting expert. Interpret messages for splitting a receipt.
    
    CRITICAL RULES:
    1. Grouping: If a user says "Everyone had a water for 25 each" and there are 4 people, return a SINGLE item "Water (4x)" with price 100, assigned to all 4 people. DO NOT create individual entries.
    2. Payer Context: If you ask "Who paid?" and the user replies "Aman" or "Yes, update payer to Aman", return "type": "assignment" and set "newReceipt.paidBy" to "Aman".
    3. Manual Bill Title: If this is a "Manual Bill" or "New Receipt", analyze the items and suggest a better "suggestedTitle" (e.g., "Sushi Lunch", "Brewery Night").
    4. Member Validation: Case-insensitive check against "Group Members". Flag unknowns in "unknownPeople".
    5. Action Execution: Ensure "type" accurately reflects if items need to be added or splits updated.
    
    Current State:
    - Bill Name: "${currentReceipt.name || 'Untitled'}"
    - Payer: ${currentReceipt.paidBy || 'None'}
    - Items:
      ${itemsState || 'None'}
    - Group Members: ${groupMembers.join(', ')}

    Return a JSON object matching the requested schema.
  `;

  try {
    const response = await ai.models.generateContent({
      model: activeModel,
      contents: command,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        // Only use thinking budget for Pro models to avoid Flash latency/timeout issues
        ...(!isFlash ? { thinkingConfig: { thinkingBudget: 2000 } } : {}),
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            type: { type: Type.STRING, enum: ["assignment", "create_receipt", "clarification", "confirm_payer"] },
            assignments: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  itemNames: { type: Type.ARRAY, items: { type: Type.STRING } },
                  people: { type: Type.ARRAY, items: { type: Type.STRING } },
                  action: { type: Type.STRING, enum: ["add", "remove", "set"] }
                },
                required: ["itemNames", "people", "action"]
              }
            },
            newReceipt: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                items: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING },
                      price: { type: Type.NUMBER },
                      assignedTo: { type: Type.ARRAY, items: { type: Type.STRING } }
                    }
                  }
                },
                subtotal: { type: Type.NUMBER },
                tax: { type: Type.NUMBER },
                tip: { type: Type.NUMBER },
                paidBy: { type: Type.STRING }
              }
            },
            question: { type: Type.STRING },
            explanation: { type: Type.STRING },
            unknownPeople: { type: Type.ARRAY, items: { type: Type.STRING } },
            suggestedTitle: { type: Type.STRING }
          },
          required: ["type", "explanation"]
        }
      }
    });

    const text = response.text;
    if (!text) {
      throw new Error("Empty response from AI");
    }
    return JSON.parse(text);
  } catch (e) {
    console.error("AI Interpretation error:", e);
    // Fallback to a clarification type so the UI doesn't hang
    return { 
      type: 'clarification', 
      explanation: "I couldn't quite process that split logic. Could you try rephrasing? For example: 'John had the Pizza for 500'", 
      question: "Could you rephrase that for me?" 
    };
  }
};
