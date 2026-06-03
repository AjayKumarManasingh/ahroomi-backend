const { GoogleGenAI } = require("@google/genai");
const sanitizeHtml = require("sanitize-html");

exports.generateContent = async (req, res) => {
    try {
        const { prompt, type } = req.body;

        if (!prompt) {
            return res.status(400).json({
                outcome: false,
                message: "Prompt is required"
            });
        }

        if (!process.env.GEMINI_API_KEY) {
            return res.status(500).json({
                outcome: false,
                message: "Gemini API Key (GEMINI_API_KEY) is not configured"
            });
        }

        // Initialize GoogleGenAI
        const genAI = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

        let systemInstruction = "";
        if (type === 'product-description') {
            systemInstruction = `
        You are an expert e-commerce copywriter. 
        Write a compelling, SEO-friendly product description based on the provided input.
        Format the output in clean HTML (using <h2>, <ul>, <li>, <p>, <strong> tags). 
        Do not use <h1> or <html>/<body> tags. 
        Focus on benefits, key features, and persuasive language.
      `;
        } else {
            systemInstruction = "Write helpful content in HTML format.";
        }

        // Generate content directly using the newer SDK structure
        const response = await genAI.models.generateContent({
            model: process.env.CHAT_MODEL || 'gemini-2.0-flash-exp',
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            config: {
                systemInstruction: { parts: [{ text: systemInstruction }] },
                temperature: 0.7,
            }
        });

        // Extract text from the response object (new SDK returns plain object)
        let text = "";
        if (response.candidates && response.candidates.length > 0) {
            const candidate = response.candidates[0];
            if (candidate.content && candidate.content.parts && candidate.content.parts.length > 0) {
                text = candidate.content.parts[0].text || "";
            }
        }

        // Remove markdown code blocks if AI adds them (```html ... ```)
        text = text.replace(/```html/g, '').replace(/```/g, '');

        // Sanitize the generated HTML before sending to frontend
        const cleanHtml = sanitizeHtml(text, {
            allowedTags: sanitizeHtml.defaults.allowedTags.concat(['img', 'h2', 'span']),
            allowedAttributes: {
                ...sanitizeHtml.defaults.allowedAttributes,
                '*': ['style', 'class']
            }
        });

        res.status(200).json({
            outcome: true,
            data: cleanHtml
        });

    } catch (error) {
        console.error("AI Generation Error:", error);
        res.status(500).json({
            outcome: false,
            message: "Failed to generate content: " + (error.message || "Unknown error")
        });
    }
};
