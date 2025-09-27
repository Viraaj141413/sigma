import OpenAI from "openai";
import { BrowserAction } from "@shared/schema";

// Using OpenRouter API with user's configuration
if (!process.env.OPENROUTER_API_KEY) {
  throw new Error("OPENROUTER_API_KEY environment variable is required");
}

const openai = new OpenAI({
  apiKey: process.env.OPENROUTER_API_KEY,
  baseURL: "https://openrouter.ai/api/v1",
  defaultHeaders: {
    "HTTP-Referer": "https://replit.com",
    "X-Title": "Browser Automation Bot"
  }
});

export async function interpretCommand(command: string): Promise<{
  actions: BrowserAction[];
  explanation: string;
}> {
  try {
    const response = await openai.chat.completions.create({
      model: "google/gemini-2.5-flash-preview-09-2025",
      messages: [
        {
          role: "system",
          content: `You are a browser automation assistant. Convert natural language commands into browser automation steps.
          
          Respond with JSON in this format:
          {
            "actions": [
              {
                "type": "click|type|navigate|scroll|wait",
                "target": "CSS selector or description",
                "value": "text to type (for type actions)",
                "description": "Human readable description"
              }
            ],
            "explanation": "Brief explanation of what will be done"
          }
          
          Available action types:
          - navigate: Go to a URL (target should be the URL)
          - click: Click an element (target should be CSS selector or description)
          - type: Type text (target is element selector, value is text)
          - scroll: Scroll page (target can be direction like "down")
          - wait: Wait for element or time (target is selector or time)
          
          Examples:
          "Go to Google" -> navigate to https://www.google.com
          "Search for laptops" -> click search box, type "laptops", press enter
          "Order coffee from Starbucks" -> navigate to starbucks.com, find coffee section, etc.`
        },
        {
          role: "user",
          content: command,
        },
      ],
      response_format: { type: "json_object" },
    });

    const result = JSON.parse(response.choices[0].message.content!);
    return {
      actions: result.actions || [],
      explanation: result.explanation || "I'll help you with that request.",
    };
  } catch (error) {
    console.error("OpenRouter API error:", error);
    return {
      actions: [],
      explanation: "I'm having trouble understanding that command. Please try rephrasing it.",
    };
  }
}

export async function generateResponse(userMessage: string, context: string = ""): Promise<string> {
  try {
    const response = await openai.chat.completions.create({
      model: "google/gemini-2.5-flash-preview-09-2025",
      messages: [
        {
          role: "system",
          content: `You are BrowserBot, a helpful AI assistant that automates web browsing tasks. You speak in a friendly, professional tone and explain what you're doing step by step. Keep responses concise but informative.
          
          Context: ${context}`
        },
        {
          role: "user",
          content: userMessage,
        },
      ],
    });

    return response.choices[0].message.content || "I'm here to help you automate web tasks!";
  } catch (error) {
    console.error("OpenRouter API error:", error);
    return "I'm having trouble processing your request right now. Please try again.";
  }
}
