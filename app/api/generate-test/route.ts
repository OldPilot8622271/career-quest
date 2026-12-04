import { NextResponse } from 'next/server';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const { topic, count = 10 } = await req.json();

    if (!process.env.GROQ_API_KEY) {
      return NextResponse.json(
        { error: 'GROQ_API_KEY is missing in your .env.local file.' },
        { status: 500 }
      );
    }

    const numQuestions = Math.min(Math.max(Number(count) || 10, 1), 30);
    const cleanTopic = (topic || 'General Science & Mathematics')
      .replace(/\s*Gaps$/i, '')
      .trim();

    const systemPrompt = `You are an elite competitive exam test creator (JEE, SAT, NEET, AP, Boards).
Generate a rigorous multiple-choice diagnostic test on the topic: "${cleanTopic}" with exactly ${numQuestions} questions.

CRITICAL FORMATTING RULES:
- Return ONLY a valid JSON object matching the exact schema below (no markdown code blocks).
- Do NOT use raw LaTeX backslashes inside questions or options unless double-escaped, OR write clean readable math expressions (e.g. x^2, dy/dx, sin(x), sqrt(x), pi, theta) so JSON parsing never fails.
- "correctAnswer" MUST exactly match one of the 4 strings in the "options" array, and "correctAnswerIndex" MUST be its 0-based index (0, 1, 2, or 3).

Schema:
{
  "questions": [
    {
      "question": "Clear, exam-grade question text...",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswer": "Option A",
      "correctAnswerIndex": 0
    }
  ]
}`;

    const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'openai/gpt-oss-120b',
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: `Generate ${numQuestions} multiple-choice questions on "${cleanTopic}".`,
          },
        ],
        temperature: 0.3,
        max_tokens: 6000,
      }),
    });

    if (!groqRes.ok) {
      const errText = await groqRes.text();
      throw new Error(`Groq API error: ${errText}`);
    }

    const groqData = await groqRes.json();
    let rawJson = groqData.choices?.[0]?.message?.content || '';
    rawJson = rawJson.replace(/```json/gi, '').replace(/```/gi, '').trim();

    let parsed;
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      const sanitized = rawJson
        .replace(/[\u0000-\u001F]+/g, ' ')
        .replace(/\\([a-zA-Z])/g, '\\\\$1');
      parsed = JSON.parse(sanitized);
    }

    return NextResponse.json({
      questions: Array.isArray(parsed.questions) ? parsed.questions : [],
    });
  } catch (error: any) {
    console.error('Generate Test API Error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to generate test.' },
      { status: 500 }
    );
  }
}