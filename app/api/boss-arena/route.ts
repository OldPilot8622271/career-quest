import { NextResponse } from 'next/server';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

function resolveModuleHref(rawHref: string = '', label: string = ''): string {
  const combined = `${rawHref} ${label}`.toLowerCase();

  if (combined.includes('educator') || combined.includes('tutor')) return '/educator';
  if (combined.includes('lecture') || combined.includes('note')) return '/lecture-notes';
  if (combined.includes('diagram') || combined.includes('visual') || combined.includes('lab'))
    return '/diagram-generator';
  if (combined.includes('analyzer') || combined.includes('paper')) return '/analyzer';
  if (combined.includes('flashcard') || combined.includes('recall') || combined.includes('deck'))
    return '/flashcards';
  if (combined.includes('syllabus') || combined.includes('tracker')) return '/syllabus';
  if (
    combined.includes('study') ||
    combined.includes('test') ||
    combined.includes('mock') ||
    combined.includes('quiz')
  )
    return '/study';
  if (combined.includes('exam')) return '/exams';
  if (
    combined.includes('counsellor') ||
    combined.includes('counselor') ||
    combined.includes('chat')
  )
    return '/counsellor';

  return '/study';
}

export async function POST(req: Request) {
  try {
    const {
      mode,
      dreamCollege,
      stream,
      grade,
      weakSubject,
      weakSubjects,
      syllabusProgress,
      currentAvgScore,
      examsCount,
    } = await req.json();

    if (!process.env.GROQ_API_KEY) {
      return NextResponse.json(
        { error: 'GROQ_API_KEY is missing in .env.local' },
        { status: 500 }
      );
    }

    // MODE 1: AUTO-BENCHMARK DREAM COLLEGE CUTOFFS
    if (mode === 'benchmark') {
      const prompt = `You are an elite university admissions data analyst.
The student is in "${grade || 'Class 12'}", stream "${stream || 'Science'}", aiming for "${dreamCollege || 'Top University'}".

Calculate the realistic target test accuracy percentage (between 75 and 98) required in mock tests to competitively get into "${dreamCollege}", along with a short exam cutoff badge and 3 concise admission requirements.

Return ONLY a valid JSON object matching this exact schema (no markdown blocks):
{
  "targetScore": 95,
  "cutoffBadge": "SAT 1540+ / Top 1% Cutoff",
  "bossRank": "Mythic Tier Institution",
  "requirements": [
    "Requirement 1 (under 60 chars)",
    "Requirement 2 (under 60 chars)",
    "Requirement 3 (under 60 chars)"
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
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.2,
          max_tokens: 1000,
        }),
      });

      if (!groqRes.ok) throw new Error(await groqRes.text());

      const data = await groqRes.json();
      let raw = data.choices?.[0]?.message?.content || '{}';
      raw = raw.replace(/```json/gi, '').replace(/```/gi, '').trim();

      return NextResponse.json(JSON.parse(raw));
    }

    // MODE 2: 60-SECOND BOSS BATTLE CHALLENGE QUESTION
    if (mode === 'battle') {
      const prompt = `You are the Admissions Gatekeeper ("The Final Boss") for "${dreamCollege || 'Stanford University'}".
Generate 1 challenging, high-yield multiple-choice question for a "${grade || 'Class 12'}" "${stream || 'Science'}" student focusing on their weak topic: "${weakSubject || 'Core Concepts'}".

CRITICAL FORMATTING RULES:
- For any LaTeX math symbols (like \\\\frac, \\\\theta, \\\\alpha), ALWAYS use double backslashes so JSON parsing succeeds.
- Wrap inline math in single dollar signs: $...$

Return ONLY a valid JSON object matching this exact schema (no markdown blocks):
{
  "question": "Challenging exam-level question text...",
  "topic": "${weakSubject || 'Core Subject'}",
  "options": ["Option A", "Option B", "Option C", "Option D"],
  "correctIndex": 0,
  "explanation": "Concise 1-2 sentence explanation of the solution."
}`;

      const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'openai/gpt-oss-120b',
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.4,
          max_tokens: 1500,
        }),
      });

      if (!groqRes.ok) throw new Error(await groqRes.text());

      const data = await groqRes.json();
      let raw = data.choices?.[0]?.message?.content || '{}';
      raw = raw.replace(/```json/gi, '').replace(/```/gi, '').trim();

      let parsed;
      try {
        parsed = JSON.parse(raw);
      } catch {
        const sanitized = raw
          .replace(/[\u0000-\u001F]+/g, ' ')
          .replace(/\\([a-zA-Z])/g, '\\\\$1');
        parsed = JSON.parse(sanitized);
      }

      return NextResponse.json(parsed);
    }

    // MODE 3: DETAILED STEP-BY-STEP DAILY ACTION PLAN FOR DASHBOARD
    if (mode === 'daily-plan') {
      const focusTopics =
        Array.isArray(weakSubjects) && weakSubjects.length > 0
          ? weakSubjects.join(', ')
          : 'Core High-Weightage Chapters (Mechanics, Calculus, Physical Chemistry)';

      const prompt = `You are an elite academic strategist designing a concrete "What Should I Do Next?" action plan for a "${grade || 'Class 12'}" "${stream || 'Science (PCM)'}" student targeting "${dreamCollege || 'Stanford University'}".

Current Student Telemetry:
- Weak/Focus Topics: ${focusTopics}
- Current Test Accuracy: ${currentAvgScore ?? 40}%
- Syllabus Completion: ${syllabusProgress ?? 0}%
- Active Entrance Exams Tracked: ${examsCount ?? 2}

VALID PLATFORM MODULES & EXACT ROUTES (USE ONLY THESE):
1. Label: "AI Educator" -> Href: "/educator"
2. Label: "Lecture Notes" -> Href: "/lecture-notes"
3. Label: "Diagram Lab" -> Href: "/diagram-generator"
4. Label: "Paper Analyzer" -> Href: "/analyzer"
5. Label: "AI Flashcards" -> Href: "/flashcards"
6. Label: "AI Counsellor" -> Href: "/counsellor"
7. Label: "Study & Tests" -> Href: "/study"
8. Label: "Syllabus Tracker" -> Href: "/syllabus"
9. Label: "Entrance Exams" -> Href: "/exams"

RULES:
- Generate 3 highly detailed, actionable study missions.
- Keep "AI Educator" (/educator) for guided concept learning/tutoring, and "AI Counsellor" (/counsellor) for admission/career strategy.
- NEVER write URL paths like (/lecture-notes) or (/syllabus) inside the "steps" text. Write clean, natural instructions.
- Use ONLY the exact Href values listed above for "primaryHref" and "secondaryHref".

Return ONLY a valid JSON object matching this exact schema (no markdown code blocks):
{
  "missions": [
    {
      "priority": "HIGH PRIORITY",
      "category": "GUIDED LEARNING & MINI-TEST",
      "duration": "35 MINS",
      "xp": 20,
      "title": "Close Calculus Gaps with AI Educator & Mini-Test",
      "why": "Diagnostic explanation tied to their stats...",
      "steps": [
        "Step 1 detailed instruction...",
        "Step 2 detailed instruction...",
        "Step 3 detailed instruction..."
      ],
      "primaryLabel": "AI Educator",
      "primaryHref": "/educator",
      "secondaryLabel": "Study & Tests",
      "secondaryHref": "/study"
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
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.3,
          max_tokens: 2500,
        }),
      });

      if (!groqRes.ok) throw new Error(await groqRes.text());

      const data = await groqRes.json();
      let raw = data.choices?.[0]?.message?.content || '{}';
      raw = raw.replace(/```json/gi, '').replace(/```/gi, '').trim();

      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.missions)) {
        parsed.missions = parsed.missions.map((m: any) => ({
          ...m,
          primaryHref: resolveModuleHref(m.primaryHref, m.primaryLabel),
          secondaryHref: resolveModuleHref(m.secondaryHref, m.secondaryLabel),
          steps: Array.isArray(m.steps)
            ? m.steps.map((s: string) => s.replace(/\s*\(\/[a-zA-Z0-9_-]+\)/g, ''))
            : [],
        }));
      }

      return NextResponse.json(parsed);
    }

    return NextResponse.json({ error: 'Invalid mode' }, { status: 400 });
  } catch (error: any) {
    console.error('Boss Arena API Error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to run Boss Arena.' },
      { status: 500 }
    );
  }
}