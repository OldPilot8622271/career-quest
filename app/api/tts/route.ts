import { NextResponse } from 'next/server';
import { Communicate } from 'edge-tts-universal';

export async function POST(req: Request) {
  try {
    const { text, voice } = await req.json();
    
    if (!text) {
      return NextResponse.json({ error: 'Text is required' }, { status: 400 });
    }

    // Initialize the neural voice stream
    const communicate = new Communicate(text, { voice: voice });
    const buffers: Buffer[] = [];
    
    for await (const chunk of communicate.stream()) {
      if (chunk.type === 'audio' && chunk.data) {
        buffers.push(chunk.data);
      }
    }
    
    const audioBuffer = Buffer.concat(buffers);
    
    return new NextResponse(audioBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Content-Length': audioBuffer.length.toString(),
      },
    });
  } catch (error) {
    console.error('TTS API Error:', error);
    return NextResponse.json({ error: 'Failed to generate speech' }, { status: 500 });
  }
}