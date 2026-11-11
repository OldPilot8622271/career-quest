import { NextResponse } from 'next/server';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

function extractYouTubeId(url: string): string | null {
  const regex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?|shorts)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
  const match = url.match(regex);
  return match ? match[1] : null;
}

async function fetchYouTubeContent(videoUrl: string) {
  const videoId = extractYouTubeId(videoUrl);
  if (!videoId) throw new Error('Invalid YouTube URL.');

  let title = '';
  let author = '';

  try {
    const oembedRes = await fetch(`https://noembed.com/embed?url=https://www.youtube.com/watch?v=${videoId}`);
    if (oembedRes.ok) {
      const oembed = await oembedRes.json();
      title = oembed.title || '';
      author = oembed.author_name || '';
    }
  } catch (e) {
    console.warn('oembed fetch warning:', e);
  }

  const pageRes = await fetch(`https://www.youtube.com/watch?v=${videoId}`, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept-Language': 'en-US,en;q=0.9',
    },
  });

  const html = await pageRes.text();
  let description = '';
  let transcript = '';

  const descMatch = html.match(/"shortDescription":"((?:[^"\\]|\\.)*)"/);
  if (descMatch) {
    try {
      description = JSON.parse(`"${descMatch[1]}"`);
    } catch {
      description = descMatch[1];
    }
  }

  const captionsMatch = html.match(/"captionTracks":(\[.*?\])/);
  if (captionsMatch) {
    try {
      const tracks = JSON.parse(captionsMatch[1]);
      const enTrack = tracks.find((t: any) => t.languageCode?.startsWith('en')) || tracks[0];
      if (enTrack?.baseUrl) {
        const xmlRes = await fetch(enTrack.baseUrl);
        const xml = await xmlRes.text();
        transcript = xml
          .replace(/<[^>]+>/g, ' ')
          .replace(/&#39;/g, "'")
          .replace(/&quot;/g, '"')
          .replace(/&amp;/g, '&')
          .replace(/\s+/g, ' ')
          .trim();
      }
    } catch (e) {
      console.warn('Caption parse warning:', e);
    }
  }

  return { videoId, title, author, description, transcript };
}

export async function POST(req: Request) {
  try {
    const { mode, youtubeUrl, audioBase64, audioMimeType, customTopic, detailLevel = 'detailed' } = await req.json();

    if (!process.env.GROQ_API_KEY) {
      return NextResponse.json({ error: 'GROQ_API_KEY is missing in your .env.local file.' }, { status: 500 });
    }

    let sourceMaterial = '';

    if (mode === 'youtube') {
      if (!youtubeUrl) {
        return NextResponse.json({ error: 'Please enter a valid YouTube link.' }, { status: 400 });
      }
      const yt = await fetchYouTubeContent(youtubeUrl);

      if (yt.transcript && yt.transcript.length > 80) {
        sourceMaterial = `YouTube Video Title: ${yt.title}\nChannel: ${yt.author}\nTranscript:\n${yt.transcript.slice(0, 30000)}`;
      } else {
        sourceMaterial = `YouTube Video Title: ${yt.title}\nChannel: ${yt.author}\nDescription:\n${yt.description}\n${
          customTopic ? `Additional Topic Context: ${customTopic}` : ''
        }\n(Note: Full closed captions were unavailable. Generate comprehensive, exam-grade notes covering the exact topic.)`;
      }
    }

    if (mode === 'audio') {
      if (!audioBase64) {
        return NextResponse.json({ error: 'Please upload or record an audio file.' }, { status: 400 });
      }

      const base64Data = audioBase64.includes(',') ? audioBase64.split(',')[1] : audioBase64;
      const buffer = Buffer.from(base64Data, 'base64');
      const ext = audioMimeType?.includes('mp4') || audioMimeType?.includes('m4a')
        ? 'm4a'
        : audioMimeType?.includes('wav')
        ? 'wav'
        : audioMimeType?.includes('webm')
        ? 'webm'
        : 'mp3';

      const formData = new FormData();
      const blob = new Blob([buffer], { type: audioMimeType || 'audio/mpeg' });
      formData.append('file', blob, `lecture.${ext}`);
      formData.append('model', 'whisper-large-v3-turbo');

      const whisperRes = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        },
        body: formData,
      });

      if (!whisperRes.ok) {
        const errText = await whisperRes.text();
        throw new Error(`Groq Whisper transcription failed: ${errText}`);
      }

      const whisperData = await whisperRes.json();
      sourceMaterial = `Audio Lecture Transcript:\n${whisperData.text.slice(0, 30000)}`;
    }

    const detailInstructions = detailLevel === 'detailed'
      ? `DEPTH REQUIREMENT: ULTRA-DETAILED (As comprehensive and detailed as a university/exam textbook).
- Do not summarize or skip steps. Write out exhaustive explanations, complete step-by-step mathematical derivations, underlying principles, edge cases, real-world examples, and conceptual nuances.
- The "detailedNotes" field must be extremely thorough, structured with multiple hierarchical ### Headings, bulleted sub-lists, bold terms, and thorough explanations for every concept mentioned in the lecture.`
      : `DEPTH REQUIREMENT: NORMAL (Concise, high-yield revision notes focusing on core concepts).`;

    const systemPrompt = `You are an elite academic educator and professor.
Convert the provided lecture material into structured study notes, formulas, flashcards, and quiz questions.
${detailInstructions}

CRITICAL JSON & MATH FORMATTING RULES:
- You must output valid JSON. Ensure all quotes inside strings are properly escaped.
- For all LaTeX math symbols and commands (e.g. \\frac, \\alpha, \\tau, \\theta), you MUST use double backslashes (e.g. \\\\frac, \\\\alpha, \\\\tau, \\\\theta) so the JSON parser does not fail on unescaped backslashes.
- Wrap all inline math and variables in single dollar signs: e.g. $E = mc^2$, $v_0$.
- Wrap block equations in double dollar signs: $$ ... $$

Return ONLY a valid JSON object matching this exact schema (no markdown code blocks):
{
  "title": "Clear, engaging title of the lecture",
  "subject": "Detected Subject",
  "executiveSummary": "Comprehensive overview of the lecture.",
  "keyTakeaways": [
    "Detailed key point 1...",
    "Detailed key point 2...",
    "Detailed key point 3..."
  ],
  "detailedNotes": "Exhaustive, textbook-grade Markdown study notes using ### Headings, bullet points, step-by-step derivations, and math formatting.",
  "formulaSheet": [
    {
      "name": "Formula / Principle Name",
      "expression": "$F = ma$",
      "usage": "Detailed conditions and application steps"
    }
  ],
  "flashcards": [
    {
      "front": "Concept or question",
      "back": "Detailed answer"
    }
  ],
  "quiz": [
    {
      "question": "Rigorous conceptual or numerical question",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 0,
      "explanation": "Detailed step-by-step explanation"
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
          { role: 'user', content: sourceMaterial },
        ],
        temperature: 0.2,
        max_tokens: 8000,
      }),
    });

    if (!groqRes.ok) {
      const errText = await groqRes.text();
      throw new Error(`Groq API error: ${errText}`);
    }

    const groqData = await groqRes.json();
    let rawJson = groqData.choices?.[0]?.message?.content;
    
    if (!rawJson) {
      throw new Error('Empty response received from Groq AI.');
    }

    // Clean up markdown code blocks if present
    rawJson = rawJson.replace(/```json/gi, '').replace(/```/gi, '').trim();

    let parsedNotes;
    try {
      parsedNotes = JSON.parse(rawJson);
    } catch (parseErr) {
      // Robust sanitizer: automatically escape single backslashes before letters/symbols
      try {
        const sanitized = rawJson
          .replace(/[\u0000-\u001F]+/g, ' ')
          .replace(/\\([a-zA-Z])/g, '\\\\$1');
        parsedNotes = JSON.parse(sanitized);
      } catch (innerErr) {
        console.error('Raw JSON that failed parsing:', rawJson);
        throw new Error('Failed to parse AI response JSON. Please try generating again.');
      }
    }

    return NextResponse.json({ notes: parsedNotes });
  } catch (error: any) {
    console.error('Lecture Notes Groq API Error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to generate notes from lecture.' },
      { status: 500 }
    );
  }
}