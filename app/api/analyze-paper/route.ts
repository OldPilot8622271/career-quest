import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

export async function POST(req: Request) {
  try {
    const { images, subject, mode = 'extract' } = await req.json();

    if (!images || !Array.isArray(images) || images.length === 0) {
      return NextResponse.json({ error: 'Please upload at least one image or PDF.' }, { status: 400 });
    }

    const imageParts = images
      .map((dataUrl: string) => {
        const match = dataUrl.match(/^data:(.*?);base64,(.*)$/);
        if (!match) return null;
        return {
          inlineData: {
            mimeType: match[1],
            data: match[2],
          },
        };
      })
      .filter(Boolean);

    // STAGE 1: Detect which subjects/sections exist in the uploaded paper
    const detectPrompt = `You are an expert academic exam analyzer.
Inspect the uploaded exam paper and identify all distinct subjects or major sections present (for example: ["Physics", "Chemistry", "Mathematics"], ["Biology", "Chemistry"], ["Accountancy", "Business Studies", "Economics"], ["History", "Political Science"], ["English", "Logical Reasoning", "Quantitative Aptitude"], etc.).
If the paper only has a single subject, return an array with just that 1 subject name (e.g., ["Computer Science"]).

Return ONLY a valid JSON object matching this exact schema:
{
  "paperSummary": "1-2 sentence overview of the exam paper, grade/level, and total sections.",
  "detectedSubjects": ["Subject 1", "Subject 2"]
}`;

    // STAGE 2: Extract questions for a specific detected subject
    const extractPrompt = `You are an expert academic exam analyzer.
Extract all questions belonging to the subject/section: "${subject || 'All Subjects'}" from the uploaded question paper.
CRITICAL MATH FORMATTING:
- Wrap all inline math and variables in single dollar signs: e.g., $x^2$, $\\alpha$, $v_0$.
- Wrap block equations in double dollar signs: $$ ... $$
- NEVER use \\( ... \\) or \\[ ... \\].

Return ONLY a valid JSON object matching this exact schema:
{
  "paperSummary": "Brief summary of the ${subject} section.",
  "questions": [
    {
      "questionText": "Full question text (including options if MCQ)...",
      "topic": "Specific chapter or subtopic name",
      "difficulty": "Easy" | "Medium" | "Hard",
      "hint": "Concise conceptual hint or formula to solve this question"
    }
  ]
}`;

    const activePrompt = mode === 'detect' ? detectPrompt : extractPrompt;
    const parts: any[] = [{ text: activePrompt }, ...imageParts];

    const geminiModels = ['gemini-3.5-flash-lite', 'gemini-3.0-flash'];
    let lastError: any = null;

    for (const modelName of geminiModels) {
      try {
        const model = genAI.getGenerativeModel({
          model: modelName,
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.1,
            maxOutputTokens: 8192,
          },
        });

        const result = await model.generateContent(parts);
        let rawText = result.response.text().trim();
        rawText = rawText.replace(/```json/gi, '').replace(/```/gi, '').trim();
        const parsed = JSON.parse(rawText);

        return NextResponse.json({ analysis: parsed });
      } catch (err: any) {
        console.warn(`Model ${modelName} failed:`, err.message);
        lastError = err;
      }
    }

    throw lastError || new Error('Failed to analyze paper.');
  } catch (error: any) {
    console.error('Analyze Paper Error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to analyze the paper.' },
      { status: 500 }
    );
  }
}