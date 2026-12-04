'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion, Variants, AnimatePresence } from 'framer-motion';
import {
  FileSearch,
  UploadCloud,
  Loader2,
  Sparkles,
  HelpCircle,
  FileText,
  X,
  AlertCircle,
  BookOpen,
  Layers,
  Compass
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

interface AnalyzedQuestion {
  questionText: string;
  topic: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  hint: string;
  explanation?: string;
}

interface PaperAnalysis {
  paperSummary: string;
  questions: AnalyzedQuestion[];
}

export default function PaperAnalyzerPage() {
  const router = useRouter();

  const [previews, setPreviews] = useState<string[]>([]);
  const [base64Images, setBase64Images] = useState<string[]>([]);
  const [detecting, setDetecting] = useState(false);
  const [loadingSubject, setLoadingSubject] = useState(false);

  const [detectedSubjects, setDetectedSubjects] = useState<string[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<string>('');
  const [overallSummary, setOverallSummary] = useState<string>('');

  const [subjectCache, setSubjectCache] = useState<Record<string, PaperAnalysis>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [explainingIdx, setExplainingIdx] = useState<number | null>(null);

  const currentAnalysis = selectedSubject ? subjectCache[selectedSubject] : null;

  const formatMath = (text: string) => {
    if (!text) return '';
    return text
      .replace(/\\\[([\s\S]*?)\\\]/g, (_, math) => `\n\n$$\n${math.trim()}\n$$\n\n`)
      .replace(/\\\(([\s\S]*?)\\\)/g, (_, math) => `$${math.trim()}$`)
      .replace(
        /^\s*\[\s*([^\n\]]*?(?:\\frac|\\int|\\alpha|\\beta|\\sum|\\sqrt|\\begin|\\text|\\tag|\\left|\\right|_\{|\^\{)[^\n\]]*?)\s*\]\s*$/gm,
        (_, math) => `\n\n$$\n${math.trim()}\n$$\n\n`
      );
  };

  // Send question straight to the Diagram Generator
  const sendToDiagramGenerator = (questionText: string) => {
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('diagram_prefill_question', questionText);
    }
    router.push('/diagram-generator?from=analyzer&auto=diagram');
  };

  const compressImage = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target?.result as string;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const MAX_WIDTH = 1200;
          const scaleSize = MAX_WIDTH / img.width;
          canvas.width = MAX_WIDTH;
          canvas.height = img.height * scaleSize;

          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.7));
        };
        img.onerror = (error) => reject(error);
      };
    });
  };

  const readFileAsBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = (error) => reject(error);
    });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setErrorMsg(null);
    const newPreviews: string[] = [...previews];
    const newBase64s: string[] = [...base64Images];

    for (const file of files) {
      if (file.type.includes('word') || file.name.endsWith('.docx') || file.name.endsWith('.doc')) {
        setErrorMsg('To process Word documents, please save them as a PDF first.');
        continue;
      }

      if (file.type === 'application/pdf') {
        const base64 = await readFileAsBase64(file);
        newPreviews.push('https://upload.wikimedia.org/wikipedia/commons/8/87/PDF_file_icon.svg');
        newBase64s.push(base64);
      } else if (file.type.startsWith('image/')) {
        const compressedBase64 = await compressImage(file);
        newPreviews.push(URL.createObjectURL(file));
        newBase64s.push(compressedBase64);
      }
    }

    setPreviews(newPreviews);
    setBase64Images(newBase64s);
    setDetectedSubjects([]);
    setSelectedSubject('');
    setSubjectCache({});
  };

  const removeImage = (index: number) => {
    setPreviews((prev) => prev.filter((_, i) => i !== index));
    setBase64Images((prev) => prev.filter((_, i) => i !== index));
    setDetectedSubjects([]);
    setSelectedSubject('');
    setSubjectCache({});
  };

  const clearAll = () => {
    setPreviews([]);
    setBase64Images([]);
    setDetectedSubjects([]);
    setSelectedSubject('');
    setOverallSummary('');
    setSubjectCache({});
    setErrorMsg(null);
  };

  const extractSubjectQuestions = async (subjectName: string, imagesOverride?: string[]) => {
    const activeImages = imagesOverride || base64Images;
    setSelectedSubject(subjectName);
    if (!imagesOverride && subjectCache[subjectName]) return;

    setLoadingSubject(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/analyze-paper', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          images: activeImages,
          subject: subjectName,
          mode: 'extract',
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Failed to extract ${subjectName}`);

      if (data.analysis) {
        setSubjectCache((prev) => ({
          ...prev,
          [subjectName]: data.analysis,
        }));
      }
    } catch (err: any) {
      console.error('Subject extraction error:', err);
      setErrorMsg(err.message || 'Failed to extract questions for this subject.');
    } finally {
      setLoadingSubject(false);
    }
  };

  const scanPaperSubjects = async (imagesOverride?: string[]) => {
    const activeImages = imagesOverride || base64Images;
    if (activeImages.length === 0 || detecting || loadingSubject) return;

    setDetecting(true);
    setErrorMsg(null);
    setDetectedSubjects([]);
    setSubjectCache({});

    try {
      const res = await fetch('/api/analyze-paper', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          images: activeImages,
          mode: 'detect',
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to scan paper');

      const subjects: string[] =
        data.analysis?.detectedSubjects?.length > 0
          ? data.analysis.detectedSubjects
          : ['General'];

      setDetectedSubjects(subjects);
      setOverallSummary(data.analysis?.paperSummary || '');
      setDetecting(false);

      // Log activity for Dashboard Streak Heatmap
      if (typeof window !== 'undefined') {
        const today = new Date().toISOString().split('T')[0];
        const rawLog = localStorage.getItem('cq_activity_log');
        const log = rawLog ? JSON.parse(rawLog) : {};
        log[today] = (log[today] || 0) + 1;
        localStorage.setItem('cq_activity_log', JSON.stringify(log));
      }

      await extractSubjectQuestions(subjects[0], activeImages);
    } catch (err: any) {
      console.error('Failed to scan paper:', err);
      setErrorMsg(err.message || 'Failed to scan the files. Please try again.');
      setDetecting(false);
    }
  };

  // Auto-receive dropped exam paper from Dashboard Study Dropzone
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const raw = sessionStorage.getItem('analyzer_prefill_file');
      if (raw) {
        sessionStorage.removeItem('analyzer_prefill_file');
        try {
          const parsed = JSON.parse(raw);
          if (parsed.base64) {
            const initialImages = [parsed.base64];
            setBase64Images(initialImages);
            setPreviews([
              parsed.isPdf
                ? 'https://upload.wikimedia.org/wikipedia/commons/8/87/PDF_file_icon.svg'
                : parsed.base64,
            ]);
            scanPaperSubjects(initialImages);
          }
        } catch (e) {
          console.error('Prefill parse error:', e);
        }
      }
    }
  }, []);

  const fetchExplanation = async (index: number) => {
    if (!currentAnalysis || explainingIdx !== null || !selectedSubject) return;

    setExplainingIdx(index);
    try {
      const targetQuestion = currentAnalysis.questions[index];
      const res = await fetch('/api/explain-question', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questionText: targetQuestion.questionText,
          topic: targetQuestion.topic,
          hint: targetQuestion.hint,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Server error (${res.status})`);

      if (data.explanation) {
        const updatedQuestions = [...currentAnalysis.questions];
        updatedQuestions[index].explanation = data.explanation;
        setSubjectCache((prev) => ({
          ...prev,
          [selectedSubject]: {
            ...currentAnalysis,
            questions: updatedQuestions,
          },
        }));
      }
    } catch (err: any) {
      console.error('Explanation error:', err);
      alert(err.message || 'Failed to generate explanation. Please try again.');
    } finally {
      setExplainingIdx(null);
    }
  };

  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.15 } },
  };

  const itemVariants: Variants = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 120, damping: 15 } },
  };

  return (
    <motion.div
      className="max-w-6xl mx-auto space-y-8 pb-12 font-sans text-black"
      variants={containerVariants}
      initial="hidden"
      animate="show"
    >
      {/* HEADER BANNER */}
      <motion.div
        variants={itemVariants}
        className="bg-[#FCA5A5] border-4 border-black p-8 rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] flex flex-col md:flex-row md:items-center justify-between gap-6"
      >
        <div>
          <span className="text-sm font-black uppercase tracking-wider bg-white border-2 border-black px-3 py-1 rounded-full shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-black">
            Vision AI • Multi-Stream
          </span>
          <h1 className="text-3xl sm:text-4xl font-black mt-4 text-black flex items-center gap-2">
            Paper Analyzer <FileSearch className="w-8 h-8 text-black" />
          </h1>
          <p className="font-bold text-lg mt-2 text-gray-900">
            Upload any exam paper (Science, Commerce, Humanities, SAT, NEET, or Coding). AI automatically detects every subject inside and extracts questions section by section.
          </p>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* UPLOAD SECTION (LEFT) */}
        <motion.div variants={itemVariants} className="lg:col-span-1 space-y-6">
          <div className="bg-white border-4 border-black p-6 rounded-3xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] space-y-4 flex flex-col">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-lg uppercase">Files ({previews.length})</h3>
              {previews.length > 0 && (
                <button
                  onClick={clearAll}
                  className="text-xs font-black uppercase bg-red-200 border-2 border-black px-2 py-1 rounded hover:bg-red-300 transition-colors cursor-pointer"
                >
                  Clear All
                </button>
              )}
            </div>

            {previews.length > 0 && (
              <div className="grid grid-cols-2 gap-3 max-h-64 overflow-y-auto pr-1">
                <AnimatePresence>
                  {previews.map((src, idx) => (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                      className="relative border-4 border-black rounded-xl overflow-hidden aspect-[3/4] flex items-center justify-center bg-gray-50"
                    >
                      <img src={src} alt={`File ${idx + 1}`} className="w-full h-full object-cover" />
                      <button
                        onClick={() => removeImage(idx)}
                        className="absolute top-1 right-1 bg-white border-2 border-black rounded-full p-1 hover:bg-red-200 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}

            <label className="w-full h-24 border-4 border-black border-dashed rounded-2xl flex flex-col items-center justify-center cursor-pointer bg-[#FAF8F5] hover:bg-[#BFDBFE] transition-colors group mt-2">
              <UploadCloud className="w-6 h-6 text-gray-400 group-hover:text-black mb-1" />
              <span className="font-black text-sm uppercase">Add Images or PDF</span>
              <input
                type="file"
                accept="image/*,application/pdf"
                multiple
                className="hidden"
                onChange={handleFileUpload}
              />
            </label>

            {errorMsg && (
              <div className="bg-red-100 border-2 border-red-400 p-3 rounded-xl flex gap-2 text-red-800 text-sm font-bold mt-2">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <p>{errorMsg}</p>
              </div>
            )}

            {/* DYNAMIC DETECTED SUBJECT TABS */}
            {detectedSubjects.length > 0 && (
              <div className="space-y-2 pt-2 border-t-2 border-gray-200">
                <span className="flex items-center gap-1.5 text-xs font-black uppercase text-gray-600">
                  <Layers className="w-4 h-4" /> Detected Subjects ({detectedSubjects.length})
                </span>
                <div className="flex flex-wrap gap-2">
                  {detectedSubjects.map((sub) => (
                    <button
                      key={sub}
                      onClick={() => extractSubjectQuestions(sub)}
                      disabled={loadingSubject}
                      className={`px-3 py-2 border-2 border-black rounded-lg text-xs font-black uppercase transition-colors cursor-pointer shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] ${
                        selectedSubject === sub
                          ? 'bg-[#FCA5A5] text-black translate-y-[2px] shadow-none'
                          : 'bg-white hover:bg-[#FAF8F5] text-gray-700'
                      }`}
                    >
                      {sub}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => scanPaperSubjects()}
              disabled={base64Images.length === 0 || detecting || loadingSubject}
              className="w-full bg-[#A7F3D0] border-4 border-black py-4 rounded-2xl font-black text-lg flex items-center justify-center gap-2 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] disabled:opacity-50 cursor-pointer transition-all hover:shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-black mt-2"
            >
              {detecting || loadingSubject ? (
                <Loader2 className="w-6 h-6 animate-spin" />
              ) : (
                <Sparkles className="w-6 h-6" />
              )}
              {detecting
                ? 'DETECTING SUBJECTS...'
                : loadingSubject
                ? `EXTRACTING ${selectedSubject.toUpperCase()}...`
                : detectedSubjects.length > 0
                ? 'RESCAN PAPER'
                : 'SCAN & ANALYZE PAPER'}
            </motion.button>
          </div>
        </motion.div>

        {/* RESULTS SECTION (RIGHT) */}
        <motion.div variants={itemVariants} className="lg:col-span-2 space-y-6">
          {!currentAnalysis && !detecting && !loadingSubject && (
            <div className="bg-white border-4 border-black p-12 rounded-3xl text-center space-y-4 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] h-full flex flex-col items-center justify-center opacity-70">
              <FileText className="w-16 h-16 text-gray-300" />
              <h2 className="text-2xl font-black">Awaiting Document</h2>
              <p className="font-bold text-gray-500 max-w-sm">
                Upload any exam paper on the left. AI will first identify all subjects in the paper and let you switch between them seamlessly.
              </p>
            </div>
          )}

          {(detecting || loadingSubject) && (
            <div className="bg-[#FAF8F5] border-4 border-black p-12 rounded-3xl text-center space-y-4 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] h-full flex flex-col items-center justify-center">
              <Loader2 className="w-16 h-16 text-black animate-spin" />
              <h2 className="text-2xl font-black animate-pulse">
                {detecting
                  ? 'Scanning Paper for Subjects...'
                  : `Extracting ${selectedSubject} Questions...`}
              </h2>
            </div>
          )}

          {currentAnalysis && !detecting && !loadingSubject && (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
              <div className="bg-black text-white border-4 border-black p-4 rounded-2xl shadow-[4px_4px_0px_0px_rgba(0,0,0,0.5)]">
                <span className="text-[10px] font-black uppercase text-gray-400">
                  {selectedSubject} Section Summary
                </span>
                <p className="font-bold text-sm mt-1">
                  {currentAnalysis.paperSummary || overallSummary}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="bg-white text-black text-[10px] font-black uppercase px-2 py-1 rounded">
                    Subject: {selectedSubject}
                  </span>
                  <span className="bg-[#A7F3D0] text-black text-[10px] font-black uppercase px-2 py-1 rounded">
                    Extracted: {currentAnalysis.questions.length} Qs
                  </span>
                </div>
              </div>

              <div className="space-y-4">
                {currentAnalysis.questions.map((q, idx) => (
                  <div
                    key={idx}
                    className="bg-white border-4 border-black p-5 rounded-2xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-black pb-3 mb-3">
                      <div className="flex items-center gap-2">
                        <span className="bg-[#BFDBFE] border-2 border-black text-xs font-black px-2 py-0.5 rounded shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-black">
                          Q{idx + 1}
                        </span>
                        <span className="font-black text-sm uppercase bg-[#FAF8F5] border-2 border-black px-2 py-0.5 rounded text-black">
                          {q.topic}
                        </span>
                      </div>
                      <span
                        className={`text-[10px] font-black uppercase px-2 py-1 border-2 border-black rounded shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-black ${
                          q.difficulty === 'Hard'
                            ? 'bg-[#FCA5A5]'
                            : q.difficulty === 'Medium'
                            ? 'bg-[#FDE047]'
                            : 'bg-[#A7F3D0]'
                        }`}
                      >
                        {q.difficulty}
                      </span>
                    </div>

                    <div className="font-bold text-base leading-relaxed text-black mb-4">
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm, remarkMath] as any}
                        rehypePlugins={[rehypeKatex] as any}
                      >
                        {formatMath(q.questionText)}
                      </ReactMarkdown>
                    </div>

                    <div className="bg-[#FAF8F5] border-2 border-black p-3 rounded-xl flex items-start gap-3 mb-4">
                      <HelpCircle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                      <div>
                        <span className="block text-[10px] font-black uppercase text-gray-500 mb-0.5">
                          AI Hint
                        </span>
                        <div className="text-sm font-bold text-gray-800">
                          <ReactMarkdown
                            remarkPlugins={[remarkGfm, remarkMath] as any}
                            rehypePlugins={[rehypeKatex] as any}
                          >
                            {formatMath(q.hint)}
                          </ReactMarkdown>
                        </div>
                      </div>
                    </div>

                    {/* Action Buttons Row */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-2">
                      {!q.explanation && (
                        <button
                          onClick={() => fetchExplanation(idx)}
                          disabled={explainingIdx !== null}
                          className="w-full flex items-center justify-center gap-2 py-2.5 px-3 border-2 border-black rounded-xl font-black text-xs uppercase bg-white hover:bg-gray-100 transition-colors shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] disabled:opacity-50 cursor-pointer"
                        >
                          {explainingIdx === idx ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <BookOpen className="w-4 h-4" />
                          )}
                          {explainingIdx === idx
                            ? 'Fetching Explanation...'
                            : 'Step-by-Step Solution'}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => sendToDiagramGenerator(q.questionText)}
                        className={`w-full flex items-center justify-center gap-2 py-2.5 px-3 border-2 border-black rounded-xl font-black text-xs uppercase bg-[#E9D5FF] hover:bg-[#D8B4FE] transition-colors shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] cursor-pointer text-black ${
                          q.explanation ? 'sm:col-span-2' : ''
                        }`}
                      >
                        <Compass className="w-4 h-4" />
                        Visualize in Diagram Lab
                      </button>
                    </div>

                    {q.explanation && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        className="bg-[#DBEAFE] border-2 border-black p-4 rounded-xl mt-3"
                      >
                        <span className="block text-[10px] font-black uppercase text-blue-800 mb-2 flex items-center gap-1">
                          <BookOpen className="w-3 h-3" /> Expert Explanation
                        </span>
                        <div className="text-sm font-bold text-gray-900 leading-relaxed overflow-x-auto space-y-2 prose prose-sm prose-black max-w-none">
                          <ReactMarkdown
                            remarkPlugins={[remarkGfm, remarkMath] as any}
                            rehypePlugins={[rehypeKatex] as any}
                          >
                            {formatMath(q.explanation)}
                          </ReactMarkdown>
                        </div>
                      </motion.div>
                    )}
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </motion.div>
      </div>
    </motion.div>
  );
}