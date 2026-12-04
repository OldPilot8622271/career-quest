'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Compass,
  Lightbulb,
  UploadCloud,
  Loader2,
  X,
  AlertCircle,
  Sparkles,
  Download,
  HelpCircle,
  Info,
  Bot,
  ArrowRight
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

interface DiagramResult {
  hasDiagram: boolean;
  noDiagramReason?: string;
  hint: string;
  svgCode?: string;
  diagramExplanation?: string;
}

export default function DiagramGeneratorPage() {
  const router = useRouter();
  const [questionText, setQuestionText] = useState('');
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [loadingMode, setLoadingMode] = useState<'hint' | 'diagram' | null>(null);
  const [activeView, setActiveView] = useState<'hint' | 'diagram' | null>(null);
  const [result, setResult] = useState<DiagramResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const hasTriggeredPrefill = useRef(false);

  const formatMath = (text: string) => {
    if (!text) return '';
    return text
      .replace(/\\\[([\s\S]*?)\\\]/g, (_, math) => `\n\n$$\n${math.trim()}\n$$\n\n`)
      .replace(/\\\(([\s\S]*?)\\\)/g, (_, math) => `$${math.trim()}$`);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      setAttachedImage(reader.result as string);
    };
    reader.readAsDataURL(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const logDiagramActivity = () => {
    if (typeof window === 'undefined') return;
    try {
      const today = new Date().toISOString().split('T')[0];
      const rawLog = localStorage.getItem('cq_activity_log');
      const log = rawLog ? JSON.parse(rawLog) : {};
      log[today] = (log[today] || 0) + 1;
      localStorage.setItem('cq_activity_log', JSON.stringify(log));

      const currentXp = Number(localStorage.getItem('cq_boss_bonus_xp') || '0');
      localStorage.setItem('cq_boss_bonus_xp', String(currentXp + 4));
    } catch {}
  };

  const triggerGeneration = async (
    textToUse: string,
    mode: 'hint' | 'diagram',
    imageToUse: string | null = null
  ) => {
    if ((!textToUse.trim() && !imageToUse) || loadingMode !== null) return;

    setLoadingMode(mode);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/generate-diagram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questionText: textToUse.trim(),
          image: imageToUse,
          mode,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate visual.');

      setResult(data);
      setActiveView(mode);
      logDiagramActivity();
    } catch (err: any) {
      setErrorMsg(err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoadingMode(null);
    }
  };

  // Auto-receive question from Dashboard Study Dropzone or Paper Analyzer
  useEffect(() => {
    if (typeof window !== 'undefined' && !hasTriggeredPrefill.current) {
      const prefill = sessionStorage.getItem('diagram_prefill_question');
      if (prefill) {
        hasTriggeredPrefill.current = true;
        sessionStorage.removeItem('diagram_prefill_question');
        setQuestionText(prefill);
        triggerGeneration(prefill, 'diagram', null);
      }
    }
  }, []);

  const sendToCounsellor = () => {
    if (!questionText.trim()) return;
    if (typeof window !== 'undefined') {
      sessionStorage.setItem(
        'counsellor_prefill_prompt',
        `Please give me a complete, step-by-step mathematical solution and conceptual breakdown for this problem: ${questionText.trim()}`
      );
    }
    router.push('/counsellor?from=diagram-lab');
  };

  const downloadSVG = () => {
    if (!result?.svgCode) return;
    const blob = new Blob([result.svgCode], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'career-quest-diagram.svg';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-5xl mx-auto space-y-8 pb-12 text-black"
    >
      {/* Header Banner */}
      <div className="bg-[#FDE047] border-4 border-black p-8 rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <span className="text-xs font-black uppercase tracking-wider bg-white border-2 border-black px-3 py-1 rounded-full shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
            StudyFetch Visual Engine
          </span>
          <h1 className="text-3xl sm:text-4xl font-black mt-4 flex items-center gap-3">
            AI Diagram & Hint Lab <Compass className="w-8 h-8" />
          </h1>
          <p className="font-bold text-base mt-2 text-gray-900">
            Type a question or snap a photo of a problem. Choose whether you want a quick conceptual hint or a complete visual figure!
          </p>
        </div>
      </div>

      {/* Input Card */}
      <div className="bg-white border-4 border-black p-6 rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] space-y-5">
        <label className="block font-black text-sm uppercase tracking-wider">
          1. Enter or Upload Your Question
        </label>

        <textarea
          rows={4}
          value={questionText}
          onChange={(e) => setQuestionText(e.target.value)}
          placeholder="e.g., A block of mass 5 kg is placed on a rough inclined plane at an angle of 30 degrees with the horizontal. Draw the free body diagram and find the normal reaction..."
          className="w-full bg-[#FAF8F5] border-4 border-black rounded-2xl p-4 font-bold text-sm focus:outline-none shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] resize-none"
        />

        {/* Image Upload & Preview */}
        <div className="flex flex-wrap items-center gap-4">
          <input
            type="file"
            accept="image/*"
            ref={fileInputRef}
            onChange={handleImageUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="bg-[#FAF8F5] hover:bg-[#BFDBFE] border-3 border-black border-dashed px-4 py-3 rounded-xl font-black text-xs uppercase flex items-center gap-2 cursor-pointer transition-colors"
          >
            <UploadCloud className="w-5 h-5" />
            {attachedImage ? 'Change Question Image' : 'Attach Question Snapshot (Optional)'}
          </button>

          <AnimatePresence>
            {attachedImage && (
              <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                className="relative inline-block"
              >
                <img
                  src={attachedImage}
                  alt="Uploaded question"
                  className="h-16 rounded-xl border-2 border-black object-cover shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                />
                <button
                  type="button"
                  onClick={() => setAttachedImage(null)}
                  className="absolute -top-2 -right-2 bg-red-400 border-2 border-black rounded-full p-1 cursor-pointer"
                >
                  <X className="w-3 h-3 text-white" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {errorMsg && (
          <div className="bg-red-100 border-2 border-black p-3 rounded-xl flex items-center gap-2 text-red-900 font-bold text-sm">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Two Action Options */}
        <div className="pt-2 border-t-2 border-gray-200">
          <span className="block font-black text-xs uppercase text-gray-500 mb-3">
            2. Choose What You Need:
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              type="button"
              disabled={loadingMode !== null || (!questionText.trim() && !attachedImage)}
              onClick={() => triggerGeneration(questionText, 'hint', attachedImage)}
              className="bg-[#BFDBFE] border-4 border-black py-4 px-6 rounded-2xl font-black text-base flex items-center justify-center gap-2 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] disabled:opacity-50 cursor-pointer"
            >
              {loadingMode === 'hint' ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Lightbulb className="w-5 h-5" />
              )}
              {loadingMode === 'hint' ? 'Generating Hint...' : 'Option 1: Get a Hint'}
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              type="button"
              disabled={loadingMode !== null || (!questionText.trim() && !attachedImage)}
              onClick={() => triggerGeneration(questionText, 'diagram', attachedImage)}
              className="bg-[#A7F3D0] border-4 border-black py-4 px-6 rounded-2xl font-black text-base flex items-center justify-center gap-2 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] disabled:opacity-50 cursor-pointer"
            >
              {loadingMode === 'diagram' ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Sparkles className="w-5 h-5" />
              )}
              {loadingMode === 'diagram' ? 'Drawing Figure...' : 'Option 2: Get Complete Figure'}
            </motion.button>
          </div>
        </div>
      </div>

      {/* Output Section */}
      <AnimatePresence mode="wait">
        {result && (
          <motion.div
            key={activeView}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            {activeView === 'hint' && (
              <div className="bg-[#BFDBFE] border-4 border-black p-6 rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="bg-white border-2 border-black px-3 py-1 rounded-full text-xs font-black uppercase flex items-center gap-1.5 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                    <HelpCircle className="w-4 h-4 text-amber-500" /> Conceptual Hint (+4 Boss XP)
                  </span>
                  {questionText.trim() && (
                    <button
                      type="button"
                      onClick={sendToCounsellor}
                      className="bg-[#FF8A65] hover:bg-[#ff7449] border-2 border-black px-3.5 py-1.5 rounded-xl font-black text-xs uppercase flex items-center gap-1.5 cursor-pointer shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                    >
                      <Bot className="w-4 h-4" /> Solve Step-by-Step with AI <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="font-bold text-base leading-relaxed bg-white border-2 border-black p-4 rounded-2xl">
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm, remarkMath] as any}
                    rehypePlugins={[rehypeKatex] as any}
                  >
                    {formatMath(result.hint)}
                  </ReactMarkdown>
                </div>
              </div>
            )}

            {activeView === 'diagram' && (
              <div className="bg-white border-4 border-black p-6 rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] space-y-4">
                {!result.hasDiagram ? (
                  <div className="bg-[#FEF08A] border-4 border-black p-6 rounded-2xl space-y-3">
                    <div className="flex items-center gap-2 font-black text-base uppercase">
                      <Info className="w-6 h-6 text-black shrink-0" />
                      No Figure Needed for This Question
                    </div>
                    <p className="font-bold text-sm text-gray-900 leading-relaxed">
                      {result.noDiagramReason ||
                        "This question is theoretical or algebraic and doesn't hold a physical or geometric figure to draw."}
                    </p>
                    {result.hint && (
                      <div className="bg-white border-2 border-black p-4 rounded-xl mt-3">
                        <span className="block text-[10px] font-black uppercase text-gray-500 mb-1">
                          Here is a hint instead:
                        </span>
                        <div className="font-bold text-sm">
                          <ReactMarkdown
                            remarkPlugins={[remarkGfm, remarkMath] as any}
                            rehypePlugins={[rehypeKatex] as any}
                          >
                            {formatMath(result.hint)}
                          </ReactMarkdown>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b-4 border-black pb-4">
                      <span className="bg-[#A7F3D0] border-2 border-black px-3 py-1 rounded-full text-xs font-black uppercase shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                        Generated Problem Figure (+4 Boss XP)
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {questionText.trim() && (
                          <button
                            type="button"
                            onClick={sendToCounsellor}
                            className="bg-[#FF8A65] hover:bg-[#ff7449] border-2 border-black px-3 py-1.5 rounded-xl font-black text-xs uppercase flex items-center gap-1.5 cursor-pointer shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                          >
                            <Bot className="w-4 h-4" /> Full Solution in Counsellor
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={downloadSVG}
                          className="bg-[#FAF8F5] hover:bg-gray-200 border-2 border-black px-3 py-1.5 rounded-xl font-black text-xs uppercase flex items-center gap-1.5 cursor-pointer shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                        >
                          <Download className="w-4 h-4" /> Download SVG
                        </button>
                      </div>
                    </div>

                    <div
                      className="w-full max-w-2xl mx-auto border-4 border-black rounded-2xl overflow-hidden bg-[#FAF8F5] p-2 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
                      dangerouslySetInnerHTML={{ __html: result.svgCode || '' }}
                    />

                    {result.diagramExplanation && (
                      <div className="bg-[#FAF8F5] border-2 border-black p-4 rounded-2xl">
                        <span className="block text-[10px] font-black uppercase text-gray-500 mb-1">
                          Figure Breakdown
                        </span>
                        <div className="font-bold text-sm text-gray-900">
                          <ReactMarkdown
                            remarkPlugins={[remarkGfm, remarkMath] as any}
                            rehypePlugins={[rehypeKatex] as any}
                          >
                            {formatMath(result.diagramExplanation)}
                          </ReactMarkdown>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}