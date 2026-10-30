import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const { questionText, topic, hint } = await req.json();

    if (!questionText) {
      return NextResponse.json({ error: 'Question text is required' }, { status: 400 });
    }

    const systemPrompt = `You are an expert JEE/SAT/CET tutor. Provide a clear, concise, step-by-step explanation and final answer for the given question.
Formatting rules:
- Use $...$ for inline math and $$...$$ for block equations.
- Do NOT use \\( ... \\) or \\[ ... \\] delimiters.
- Keep the derivation structured with numbered steps.`;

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
        const explanation = groqData.choices?.[0]?.message?.content;
        if (explanation) {
          return NextResponse.json({ explanation });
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
    const explanation = result.response.text();

    return NextResponse.json({ explanation });
  } catch (error: any) {
    console.error('Explain question error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to generate explanation' },
      { status: 500 }
    );
  }
}