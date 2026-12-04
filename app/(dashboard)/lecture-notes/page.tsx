'use client';

import { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Video,
  Mic,
  UploadCloud,
  Sparkles,
  Loader2,
  BookOpen,
  Layers,
  Zap,
  HelpCircle,
  CheckCircle2,
  XCircle,
  Download,
  Square,
  AlertCircle,
  FileAudio,
  SlidersHorizontal
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

interface FormulaItem {
  name: string;
  expression: string;
  usage: string;
}

interface FlashcardItem {
  front: string;
  back: string;
}

interface QuizItem {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

interface LectureNotesData {
  title: string;
  subject: string;
  executiveSummary: string;
  keyTakeaways: string[];
  detailedNotes: string;
  formulaSheet: FormulaItem[];
  flashcards: FlashcardItem[];
  quiz: QuizItem[];
}

export default function LectureNotesPage() {
  const [inputMode, setInputMode] = useState<'youtube' | 'audio'>('youtube');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [customTopic, setCustomTopic] = useState('');
  const [detailLevel, setDetailLevel] = useState<'normal' | 'detailed'>('detailed');

  // Audio state
  const [audioBase64, setAudioBase64] = useState<string | null>(null);
  const [audioMimeType, setAudioMimeType] = useState<string>('audio/mp3');
  const [audioFileName, setAudioFileName] = useState<string>('');
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // Processing & Output state
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notesData, setNotesData] = useState<LectureNotesData | null>(null);
  const [activeTab, setActiveTab] = useState<'notes' | 'formulas' | 'flashcards' | 'quiz'>('notes');

  // Flashcards & Quiz interactive state
  const [flippedCards, setFlippedCards] = useState<Record<number, boolean>>({});
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});

  const formatMath = (text: string) => {
    if (!text) return '';
    return text
      .replace(/\\\[([\s\S]*?)\\\]/g, (_, math) => `\n\n$$\n${math.trim()}\n$$\n\n`)
      .replace(/\\\(([\s\S]*?)\\\)/g, (_, math) => `$${math.trim()}$`);
  };

  const getYouTubeEmbedId = (url: string) => {
    const regex = /(?:youtube\.com\/(?:watch\?.*v=|embed\/|v\/|shorts\/|live\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i;
    const match = url.match(regex);
    return match ? match[1] : null;
  };

  const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 20 * 1024 * 1024) {
      setErrorMsg('Audio file must be under 20MB.');
      return;
    }

    setErrorMsg(null);
    setAudioFileName(file.name);
    setAudioMimeType(file.type || 'audio/mp3');

    const reader = new FileReader();
    reader.onloadend = () => {
      setAudioBase64(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const startRecording = async () => {
    try {
      setErrorMsg(null);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        setAudioFileName('Live_Lecture_Recording.webm');
        setAudioMimeType('audio/webm');

        const reader = new FileReader();
        reader.onloadend = () => {
          setAudioBase64(reader.result as string);
        };
        reader.readAsDataURL(audioBlob);
        stream.getTracks().forEach((track) => track.stop());
      };

      recorder.start();
      setIsRecording(true);
    } catch (err) {
      setErrorMsg('Microphone permission denied or unavailable.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const runNotesGeneration = async (overrideYoutubeUrl?: string) => {
    if (loading) return;
    const targetUrl = overrideYoutubeUrl !== undefined ? overrideYoutubeUrl : youtubeUrl.trim();
    const targetMode = overrideYoutubeUrl !== undefined ? 'youtube' : inputMode;

    if (targetMode === 'youtube' && !targetUrl) {
      setErrorMsg('Please paste a YouTube video URL.');
      return;
    }
    if (targetMode === 'audio' && !audioBase64) {
      setErrorMsg('Please upload an audio file or record a voice lecture first.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setFlippedCards({});
    setSelectedAnswers({});

    try {
      const res = await fetch('/api/lecture-notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: targetMode,
          youtubeUrl: targetUrl,
          audioBase64,
          audioMimeType,
          customTopic: customTopic.trim(),
          detailLevel,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate lecture notes.');

      setNotesData(data.notes);
      setActiveTab('notes');

      // Save flashcards & activity for Dashboard widgets
      if (typeof window !== 'undefined' && data.notes) {
        if (data.notes.flashcards?.length > 0) {
          localStorage.setItem(
            'cq_latest_flashcards',
            JSON.stringify({
              deckTitle: data.notes.title || 'Recent Lecture',
              subject: data.notes.subject || 'General',
              cards: data.notes.flashcards,
            })
          );
        }
        const today = new Date().toISOString().split('T')[0];
        const rawLog = localStorage.getItem('cq_activity_log');
        const log = rawLog ? JSON.parse(rawLog) : {};
        log[today] = (log[today] || 0) + 1;
        localStorage.setItem('cq_activity_log', JSON.stringify(log));
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Something went wrong while generating notes.');
    } finally {
      setLoading(false);
    }
  };

  // Auto-receive YouTube URL from Dashboard Study Dropzone
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const prefillUrl = sessionStorage.getItem('lecture_prefill_url');
      if (prefillUrl) {
        sessionStorage.removeItem('lecture_prefill_url');
        setInputMode('youtube');
        setYoutubeUrl(prefillUrl);
        runNotesGeneration(prefillUrl);
      }
    }
  }, []);

  const downloadMarkdown = () => {
    if (!notesData) return;
    const content = `# ${notesData.title}\n**Subject:** ${notesData.subject}\n\n## Executive Summary\n${notesData.executiveSummary}\n\n## Key Takeaways\n${notesData.keyTakeaways.map((k) => `- ${k}`).join('\n')}\n\n## Detailed Lecture Notes\n${notesData.detailedNotes}\n`;
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${notesData.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_notes.md`;
    a.click();
  };

  const videoId = getYouTubeEmbedId(youtubeUrl);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-6xl mx-auto space-y-8 pb-12 font-sans text-black"
    >
      {/* HEADER BANNER */}
      <div className="bg-[#BFDBFE] border-4 border-black p-8 rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <span className="text-xs font-black uppercase tracking-wider bg-white border-2 border-black px-3 py-1 rounded-full shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
            StudyFetch LiveLecture Engine
          </span>
          <h1 className="text-3xl sm:text-4xl font-black mt-4 flex items-center gap-3">
            YouTube & Audio Lecture to Notes <Video className="w-9 h-9 text-red-600" />
          </h1>
          <p className="font-bold text-base mt-2 text-gray-900">
            Paste any YouTube lecture link or audio recording. Choose your detail level and get comprehensive textbook-grade notes instantly!
          </p>
        </div>
      </div>

      {/* INPUT CARD */}
      <div className="bg-white border-4 border-black p-6 sm:p-8 rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] space-y-6">
        {/* Mode Switcher */}
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              setInputMode('youtube');
              setErrorMsg(null);
            }}
            className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-sm uppercase border-3 border-black transition-all cursor-pointer shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] ${
              inputMode === 'youtube' ? 'bg-[#FCA5A5] translate-y-0.5' : 'bg-[#FAF8F5] hover:bg-gray-100'
            }`}
          >
            <Video className="w-5 h-5" /> YouTube Video URL
          </button>

          <button
            type="button"
            onClick={() => {
              setInputMode('audio');
              setErrorMsg(null);
            }}
            className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-sm uppercase border-3 border-black transition-all cursor-pointer shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] ${
              inputMode === 'audio' ? 'bg-[#A7F3D0] translate-y-0.5' : 'bg-[#FAF8F5] hover:bg-gray-100'
            }`}
          >
            <Mic className="w-5 h-5" /> Upload or Record Audio
          </button>
        </div>

        {/* YOUTUBE INPUT */}
        {inputMode === 'youtube' && (
          <div className="space-y-4">
            <div>
              <label className="block font-black text-xs uppercase tracking-wider mb-2">
                Paste YouTube Lecture Link
              </label>
              <input
                type="url"
                value={youtubeUrl}
                onChange={(e) => setYoutubeUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                className="w-full bg-[#FAF8F5] border-3 border-black rounded-2xl p-4 font-bold text-sm focus:outline-none shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
              />
            </div>

            {videoId && (
              <div className="aspect-video w-full max-w-xl border-4 border-black rounded-2xl overflow-hidden shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] bg-black">
                <iframe
                  src={`https://www.youtube.com/embed/${videoId}`}
                  title="YouTube video preview"
                  className="w-full h-full"
                  allowFullScreen
                />
              </div>
            )}
          </div>
        )}

        {/* AUDIO INPUT */}
        {inputMode === 'audio' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="border-4 border-black border-dashed rounded-2xl p-6 flex flex-col items-center justify-center cursor-pointer bg-[#FAF8F5] hover:bg-[#BFDBFE] transition-colors text-center">
              <UploadCloud className="w-8 h-8 mb-2 text-black" />
              <span className="font-black text-sm uppercase">Upload Audio (.MP3, .WAV, .M4A)</span>
              <span className="text-xs font-bold text-gray-600 mt-1">Max file size: 20MB</span>
              <input
                type="file"
                accept="audio/*"
                onChange={handleAudioUpload}
                className="hidden"
              />
            </label>

            <div className="border-4 border-black rounded-2xl p-6 flex flex-col items-center justify-center bg-[#FAF8F5] text-center space-y-3">
              {!isRecording ? (
                <button
                  type="button"
                  onClick={startRecording}
                  className="bg-[#FCA5A5] hover:bg-red-400 border-3 border-black px-5 py-3 rounded-2xl font-black text-sm uppercase flex items-center gap-2 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] cursor-pointer"
                >
                  <Mic className="w-5 h-5" /> Start Live Mic Recording
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopRecording}
                  className="bg-red-500 text-white border-3 border-black px-5 py-3 rounded-2xl font-black text-sm uppercase flex items-center gap-2 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] animate-pulse cursor-pointer"
                >
                  <Square className="w-4 h-4 fill-white" /> Stop Recording
                </button>
              )}
              <span className="text-xs font-bold text-gray-600">
                Record your teacher or voice notes directly from your browser
              </span>
            </div>

            {audioFileName && (
              <div className="md:col-span-2 bg-[#A7F3D0] border-3 border-black p-3.5 rounded-xl flex items-center justify-between">
                <div className="flex items-center gap-2 font-black text-sm">
                  <FileAudio className="w-5 h-5" />
                  <span>Ready to analyze: {audioFileName}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAudioBase64(null);
                    setAudioFileName('');
                  }}
                  className="text-xs font-black uppercase bg-white border-2 border-black px-2.5 py-1 rounded-lg cursor-pointer"
                >
                  Remove
                </button>
              </div>
            )}
          </div>
        )}

        {/* DETAIL LEVEL SELECTOR */}
        <div className="pt-2 border-t-2 border-gray-200 space-y-3">
          <label className="flex items-center gap-2 font-black text-xs uppercase tracking-wider text-gray-700">
            <SlidersHorizontal className="w-4 h-4 text-black" /> Select Note Detail Level:
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setDetailLevel('normal')}
              className={`p-4 rounded-2xl border-3 border-black text-left cursor-pointer transition-all shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] ${
                detailLevel === 'normal' ? 'bg-[#FDE047] translate-y-0.5' : 'bg-[#FAF8F5] hover:bg-gray-100'
              }`}
            >
              <span className="font-black text-sm uppercase block mb-1">Standard Summary</span>
              <span className="text-xs font-bold text-gray-700 block">
                Concise high-yield notes focusing on core takeaways and quick revision.
              </span>
            </button>

            <button
              type="button"
              onClick={() => setDetailLevel('detailed')}
              className={`p-4 rounded-2xl border-3 border-black text-left cursor-pointer transition-all shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] ${
                detailLevel === 'detailed' ? 'bg-[#A7F3D0] translate-y-0.5' : 'bg-[#FAF8F5] hover:bg-gray-100'
              }`}
            >
              <span className="font-black text-sm uppercase block mb-1">Ultra-Detailed (Textbook Grade)</span>
              <span className="text-xs font-bold text-gray-700 block">
                Exhaustive breakdown with complete step-by-step derivations and deep explanations.
              </span>
            </button>
          </div>
        </div>

        {/* Optional Topic Focus */}
        <div>
          <label className="block font-black text-xs uppercase tracking-wider mb-2 text-gray-600">
            Optional: Specific Exam / Topic Focus (e.g., JEE Rotational Motion, AP Bio)
          </label>
          <input
            type="text"
            value={customTopic}
            onChange={(e) => setCustomTopic(e.target.value)}
            placeholder="Leave blank for automatic detection..."
            className="w-full bg-[#FAF8F5] border-3 border-black rounded-2xl p-3.5 font-bold text-sm focus:outline-none shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]"
          />
        </div>

        {errorMsg && (
          <div className="bg-red-100 border-3 border-black p-4 rounded-2xl flex items-center gap-3 text-red-900 font-bold text-sm">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <motion.button
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.99 }}
          type="button"
          disabled={loading || isRecording}
          onClick={() => runNotesGeneration()}
          className="w-full bg-[#FDE047] hover:bg-yellow-300 border-4 border-black py-4 rounded-2xl font-black text-lg uppercase flex items-center justify-center gap-2 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] disabled:opacity-50 cursor-pointer"
        >
          {loading ? (
            <>
              <Loader2 className="w-6 h-6 animate-spin" /> Generating Exhaustive Study Notes...
            </>
          ) : (
            <>
              <Sparkles className="w-6 h-6" /> Generate Complete Lecture Notes & Flashcards
            </>
          )}
        </motion.button>
      </div>

      {/* OUTPUT SECTION */}
      {notesData && !loading && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          <div className="bg-white border-4 border-black p-6 sm:p-8 rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="bg-[#A7F3D0] border-2 border-black px-3 py-1 rounded-full text-xs font-black uppercase shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                  {notesData.subject}
                </span>
                <span className="bg-[#FDE047] border-2 border-black px-3 py-1 rounded-full text-xs font-black uppercase shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                  {detailLevel === 'detailed' ? 'Ultra-Detailed' : 'Standard Summary'}
                </span>
              </div>
              <button
                type="button"
                onClick={downloadMarkdown}
                className="bg-[#FAF8F5] hover:bg-gray-200 border-2 border-black px-3.5 py-1.5 rounded-xl font-black text-xs uppercase flex items-center gap-1.5 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] cursor-pointer"
              >
                <Download className="w-4 h-4" /> Export Notes (.MD)
              </button>
            </div>

            <h2 className="text-2xl sm:text-3xl font-black">{notesData.title}</h2>
            <p className="font-bold text-gray-800 leading-relaxed">{notesData.executiveSummary}</p>

            {/* Key Takeaways */}
            {notesData.keyTakeaways?.length > 0 && (
              <div className="bg-[#FAF8F5] border-3 border-black p-4 rounded-2xl space-y-2">
                <span className="text-xs font-black uppercase text-gray-600 block">
                  Key Lecture Takeaways
                </span>
                <ul className="space-y-1.5">
                  {notesData.keyTakeaways.map((item, i) => (
                    <li key={i} className="font-bold text-sm flex items-start gap-2">
                      <span className="bg-[#FDE047] border border-black rounded-full w-5 h-5 flex items-center justify-center text-xs font-black shrink-0 mt-0.5">
                        {i + 1}
                      </span>
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm, remarkMath] as any}
                        rehypePlugins={[rehypeKatex] as any}
                      >
                        {formatMath(item)}
                      </ReactMarkdown>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Output Navigation Tabs */}
            <div className="flex flex-wrap gap-3 pt-2 border-t-2 border-gray-200">
              <button
                type="button"
                onClick={() => setActiveTab('notes')}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-black text-xs uppercase border-3 border-black cursor-pointer shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] ${
                  activeTab === 'notes' ? 'bg-[#BFDBFE]' : 'bg-white'
                }`}
              >
                <BookOpen className="w-4 h-4" /> Detailed Notes
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('formulas')}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-black text-xs uppercase border-3 border-black cursor-pointer shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] ${
                  activeTab === 'formulas' ? 'bg-[#FDE047]' : 'bg-white'
                }`}
              >
                <Layers className="w-4 h-4" /> Formulas & Rules ({notesData.formulaSheet?.length || 0})
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('flashcards')}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-black text-xs uppercase border-3 border-black cursor-pointer shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] ${
                  activeTab === 'flashcards' ? 'bg-[#A7F3D0]' : 'bg-white'
                }`}
              >
                <Zap className="w-4 h-4" /> Flashcards ({notesData.flashcards?.length || 0})
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('quiz')}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-black text-xs uppercase border-3 border-black cursor-pointer shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] ${
                  activeTab === 'quiz' ? 'bg-[#FCA5A5]' : 'bg-white'
                }`}
              >
                <HelpCircle className="w-4 h-4" /> Quick Quiz ({notesData.quiz?.length || 0})
              </button>
            </div>
          </div>

          {/* TAB 1: DETAILED NOTES */}
          {activeTab === 'notes' && (
            <div className="bg-white border-4 border-black p-6 sm:p-10 rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] prose prose-black max-w-none font-bold leading-relaxed space-y-4">
              <ReactMarkdown
                remarkPlugins={[remarkGfm, remarkMath] as any}
                rehypePlugins={[rehypeKatex] as any}
              >
                {formatMath(notesData.detailedNotes)}
              </ReactMarkdown>
            </div>
          )}

          {/* TAB 2: FORMULA & CONCEPT SHEET */}
          {activeTab === 'formulas' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {notesData.formulaSheet?.map((f, idx) => (
                <div
                  key={idx}
                  className="bg-white border-4 border-black p-5 rounded-2xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] space-y-2"
                >
                  <span className="bg-[#FDE047] border-2 border-black px-2.5 py-0.5 rounded-lg text-xs font-black uppercase inline-block">
                    {f.name}
                  </span>
                  <div className="bg-[#FAF8F5] border-2 border-black p-3 rounded-xl font-black text-base overflow-x-auto">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm, remarkMath] as any}
                      rehypePlugins={[rehypeKatex] as any}
                    >
                      {formatMath(f.expression)}
                    </ReactMarkdown>
                  </div>
                  <p className="text-xs font-bold text-gray-700">{f.usage}</p>
                </div>
              ))}
            </div>
          )}

          {/* TAB 3: INTERACTIVE FLASHCARDS */}
          {activeTab === 'flashcards' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {notesData.flashcards?.map((card, idx) => {
                const isFlipped = !!flippedCards[idx];
                return (
                  <div
                    key={idx}
                    onClick={() => setFlippedCards((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                    className={`border-4 border-black p-6 rounded-2xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] min-h-[160px] flex flex-col justify-between cursor-pointer transition-colors ${
                      isFlipped ? 'bg-[#A7F3D0]' : 'bg-white hover:bg-[#FAF8F5]'
                    }`}
                  >
                    <span className="text-[10px] font-black uppercase text-gray-500">
                      {isFlipped ? 'Answer (Click to Flip)' : `Card #${idx + 1} • Question (Click to Flip)`}
                    </span>
                    <div className="font-black text-base my-3">
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm, remarkMath] as any}
                        rehypePlugins={[rehypeKatex] as any}
                      >
                        {formatMath(isFlipped ? card.back : card.front)}
                      </ReactMarkdown>
                    </div>
                    <span className="text-[10px] font-black uppercase underline">
                      Tap card to flip
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 4: QUICK QUIZ */}
          {activeTab === 'quiz' && (
            <div className="space-y-4">
              {notesData.quiz?.map((q, qIdx) => {
                const userChoice = selectedAnswers[qIdx];
                const hasAnswered = userChoice !== undefined;

                return (
                  <div
                    key={qIdx}
                    className="bg-white border-4 border-black p-6 rounded-2xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] space-y-4"
                  >
                    <div className="font-black text-base flex items-start gap-2">
                      <span className="bg-[#FCA5A5] border-2 border-black px-2 py-0.5 rounded text-xs shrink-0">
                        Q{qIdx + 1}
                      </span>
                      <div className="flex-1">
                        <ReactMarkdown
                          remarkPlugins={[remarkGfm, remarkMath] as any}
                          rehypePlugins={[rehypeKatex] as any}
                        >
                          {formatMath(q.question)}
                        </ReactMarkdown>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {q.options.map((opt, oIdx) => {
                        const isCorrect = oIdx === q.correctIndex;
                        const isSelected = userChoice === oIdx;

                        let bgClass = 'bg-[#FAF8F5] hover:bg-gray-100';
                        if (hasAnswered) {
                          if (isCorrect) bgClass = 'bg-[#A7F3D0]';
                          else if (isSelected) bgClass = 'bg-[#FCA5A5]';
                        }

                        return (
                          <button
                            key={oIdx}
                            type="button"
                            disabled={hasAnswered}
                            onClick={() =>
                              setSelectedAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))
                            }
                            className={`text-left p-3 rounded-xl border-2 border-black font-bold text-sm flex items-center justify-between gap-2 cursor-pointer shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] ${bgClass}`}
                          >
                            <ReactMarkdown
                              remarkPlugins={[remarkGfm, remarkMath] as any}
                              rehypePlugins={[rehypeKatex] as any}
                            >
                              {formatMath(opt)}
                            </ReactMarkdown>
                            {hasAnswered && isCorrect && (
                              <CheckCircle2 className="w-4 h-4 text-green-900 shrink-0" />
                            )}
                            {hasAnswered && isSelected && !isCorrect && (
                              <XCircle className="w-4 h-4 text-red-900 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {hasAnswered && (
                      <div className="bg-[#BFDBFE] border-2 border-black p-3 rounded-xl text-xs font-bold">
                        <span className="font-black uppercase block mb-1">Explanation:</span>
                        <ReactMarkdown
                          remarkPlugins={[remarkGfm, remarkMath] as any}
                          rehypePlugins={[rehypeKatex] as any}
                        >
                          {formatMath(q.explanation)}
                        </ReactMarkdown>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </motion.div>
      )}
    </motion.div>
  );
}