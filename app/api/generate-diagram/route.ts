import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

export async function POST(req: Request) {
  try {
    const { questionText, image, mode } = await req.json();

    if (!questionText && !image) {
      return NextResponse.json(
        { error: 'Please provide a question or upload an image.' },
        { status: 400 }
      );
    }

    const systemPrompt = `You are an expert Physics, Chemistry, and Mathematics visual educator (like StudyFetch).
Analyze the provided student question. The user requested mode: "${mode}" ("hint" or "diagram").

1. FIRST, evaluate if this question can or should be represented by a visual diagram, free-body diagram, pulley/elevator setup, circuit, ray diagram, geometric figure, graph, or chemical structure.
   - If the question is purely theoretical or a simple algebraic manipulation that holds NO meaningful figure to draw, set "hasDiagram" to false and provide a polite "noDiagramReason" explaining why a figure isn't applicable.
   - Even if "hasDiagram" is false, ALWAYS provide a helpful "hint".

2. Provide a concise, high-impact "hint" (2-3 sentences) that nudges the student toward the formula or concept without giving away the final answer. Use $...$ for inline math (never use \\( or \\)).

3. If "hasDiagram" is true AND mode is "diagram":
   - Generate clean, valid, standalone <svg> code in the "svgCode" field that accurately illustrates the physical setup, forces, geometry, graph, or structure described in the problem.
   - SVG Requirements:
     - Start with <svg viewBox="0 0 600 400" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
     - Include a background: <rect width="600" height="400" fill="#FAF8F5" rx="16" />
     - Use crisp strokes (stroke="#000000" stroke-width="2.5"), distinct fills (#BFDBFE, #A7F3D0, #FCA5A5, #FDE047), and <defs> with <marker> for force/velocity/acceleration arrowheads.
     - Clearly label vectors, masses, angles, and accelerations using <text font-family="sans-serif" font-weight="bold" font-size="15" fill="#000000"> so labels never overlap lines.
   - Provide a brief "diagramExplanation" (1-2 sentences) explaining what the figure shows. Use $...$ for inline math.

Return ONLY a valid JSON object matching this exact schema:
{
  "hasDiagram": true,
  "noDiagramReason": "",
  "hint": "Helpful conceptual hint...",
  "svgCode": "<svg viewBox=\\"0 0 600 400\\" width=\\"100%\\" height=\\"100%\\" xmlns=\\"http://www.w3.org/2000/svg\\">...</svg>",
  "diagramExplanation": "Brief description of the drawn figure..."
}`;

    // 1. If no image is attached and GROQ_API_KEY is available, use Groq (llama-3.3-70b-versatile) for ultra-fast, consistent JSON + SVG generation
    if (!image && process.env.GROQ_API_KEY) {
      const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'llama-3.3-70b-versatile',
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: `Question: ${questionText}` },
          ],
          temperature: 0.2,
          max_tokens: 4096,
        }),
      });

      if (groqRes.ok) {
        const groqData = await groqRes.json();
        const rawText = groqData.choices?.[0]?.message?.content;
        if (rawText) {
          return NextResponse.json(JSON.parse(rawText));
        }
      } else {
        console.warn('Groq failed, falling back to Gemini:', await groqRes.text());
      }
    }

    // 2. Use Gemini (for image uploads or if Groq is not configured)
    const parts: any[] = [{ text: systemPrompt }];

    if (questionText) {
      parts.push({ text: `Question: ${questionText}` });
    }

    if (image) {
      const match = image.match(/^data:(.*?);base64,(.*)$/);
      if (match) {
        parts.push({
          inlineData: {
            mimeType: match[1],
            data: match[2],
          },
        });
      }
    }

    // Try gemini-3.5-flash-lite (your working model from Paper Analyzer), then gemini-3.0-flash
    const geminiModels = ['gemini-3.5-flash-lite', 'gemini-3.0-flash'];
    let lastError: any = null;

    for (const modelName of geminiModels) {
      try {
        const model = genAI.getGenerativeModel({
          model: modelName,
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.2,
            maxOutputTokens: 8192,
          },
        });

        const result = await model.generateContent(parts);
        let rawContent = result.response.text().trim();
        rawContent = rawContent.replace(/```json/gi, '').replace(/```/gi, '').trim();

        return NextResponse.json(JSON.parse(rawContent));
      } catch (err: any) {
        console.warn(`Model ${modelName} failed:`, err.message);
        lastError = err;
      }
    }

    throw lastError || new Error('All configured AI models failed.');
  } catch (error: any) {
    console.error('Diagram Generator Error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to process request.' },
      { status: 500 }
    );
  }
}