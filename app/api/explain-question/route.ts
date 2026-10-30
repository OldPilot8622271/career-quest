import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

function normalizeMathDelimiters(text: string): string {
  if (!text) return '';
  return text
    // Convert \[ ... \] into block $$ ... $$
    .replace(/\\\[([\s\S]*?)\\\]/g, (_, math) => `\n\n$$\n${math.trim()}\n$$\n\n`)
    // Convert \( ... \) into inline $...$ without inner padding spaces
    .replace(/\\\(([\s\S]*?)\\\)/g, (_, math) => `$${math.trim()}$`)
    // Fallback: convert standalone [ ... ] lines containing LaTeX commands into $$ ... $$
    .replace(
      /^\s*\[\s*([^\n\]]*?(?:\\frac|\\int|\\alpha|\\beta|\\sum|\\sqrt|\\begin|\\text|\\tag|\\left|\\right|_\{|\^\{)[^\n\]]*?)\s*\]\s*$/gm,
      (_, math) => `\n\n$$\n${math.trim()}\n$$\n\n`
    );
}

export async function POST(req: Request) {
  try {
    const { questionText, topic, hint } = await req.json();

    if (!questionText) {
      return NextResponse.json({ error: 'Question text is required' }, { status: 400 });
    }

    const systemPrompt = `You are an expert JEE/SAT/CET tutor. Provide a clear, step-by-step explanation and final answer for the given question.
CRITICAL MATH FORMATTING RULES:
- For inline math, ALWAYS wrap in single dollar signs with no spaces inside: e.g., $v_0$, $x=0$, $F = -\\alpha x^2$.
- For block equations, ALWAYS wrap in double dollar signs on their own lines:
$$
a = \\frac{dv}{dt} = v\\frac{dv}{dx}
$$
- NEVER use \\( ... \\) or \\[ ... \\] or bare [ ... ] brackets for equations.`;

    const userPrompt = `Topic: ${topic || 'General'}\nQuestion: ${questionText}\nHint: ${hint || 'None'}\n\nProvide the step-by-step solution:`;

    // 1. Try Groq first if GROQ_API_KEY is configured
    if (process.env.GROQ_API_KEY) {
      const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'openai/gpt-oss-120b',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ],
          temperature: 0.2,
          max_tokens: 2048,
        }),
      });

      if (groqRes.ok) {
        const groqData = await groqRes.json();
        const rawExplanation = groqData.choices?.[0]?.message?.content;
        if (rawExplanation) {
          return NextResponse.json({ explanation: normalizeMathDelimiters(rawExplanation) });
        }
      } else {
        console.warn('Groq request failed, falling back to Gemini:', await groqRes.text());
      }
    }

    // 2. Fallback to Gemini
    if (!process.env.GEMINI_API_KEY) {
      throw new Error('Neither GROQ_API_KEY nor GEMINI_API_KEY is configured on the server.');
    }

    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({
      model: 'gemini-3.5-flash-lite',
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 2048,
      },
    });

    const result = await model.generateContent(`${systemPrompt}\n\n${userPrompt}`);
    const rawExplanation = result.response.text();

    return NextResponse.json({ explanation: normalizeMathDelimiters(rawExplanation) });
  } catch (error: any) {
    console.error('Explain question error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to generate explanation' },
      { status: 500 }
    );
  }
}