'use client';

import { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  Sparkles,
  Video,
  FileSearch,
  PenTool,
  UploadCloud,
  ArrowRight,
  Compass
} from 'lucide-react';

export default function StudyDropzone() {
  const router = useRouter();
  const [inputVal, setInputVal] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isYouTubeUrl = (text: string) => {
    return /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?|shorts)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/.test(
      text.trim()
    );
  };

  const detectedMode = isYouTubeUrl(inputVal)
    ? 'youtube'
    : inputVal.trim().length > 0
    ? 'question'
    : 'idle';

  const handlePrimaryAction = () => {
    const trimmed = inputVal.trim();
    if (!trimmed) return;

    if (isYouTubeUrl(trimmed)) {
      sessionStorage.setItem('lecture_prefill_url', trimmed);
      router.push('/lecture-notes?auto=true');
    } else {
      sessionStorage.setItem('diagram_prefill_question', trimmed);
      router.push('/diagram-generator?from=dropzone&auto=diagram');
    }
  };

  const handleAskCounsellor = () => {
    const trimmed = inputVal.trim();
    if (!trimmed) return;
    sessionStorage.setItem('counsellor_prefill_prompt', trimmed);
    router.push('/counsellor');
  };

  const processFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];

    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = reader.result as string;
      sessionStorage.setItem(
        'analyzer_prefill_file',
        JSON.stringify({
          base64,
          isPdf: file.type === 'application/pdf',
          name: file.name,
        })
      );
      router.push('/analyzer?auto=true');
    };
    reader.readAsDataURL(file);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        processFiles(e.dataTransfer.files);
      }}
      className={`border-4 border-black rounded-3xl p-5 sm:p-6 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] transition-colors ${
        isDragging ? 'bg-[#A7F3D0]' : 'bg-white'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <span className="bg-[#FDE047] border-2 border-black px-3 py-1 rounded-full text-xs font-black uppercase flex items-center gap-1.5 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
            <Sparkles className="w-3.5 h-3.5" /> Quick Study Dropzone
          </span>
          {detectedMode === 'youtube' && (
            <span className="bg-[#FCA5A5] border-2 border-black px-3 py-1 rounded-full text-xs font-black uppercase flex items-center gap-1.5 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] animate-pulse">
              <Video className="w-3.5 h-3.5" /> YouTube Link Detected → Lecture Notes
            </span>
          )}
          {detectedMode === 'question' && (
            <span className="bg-[#E9D5FF] border-2 border-black px-3 py-1 rounded-full text-xs font-black uppercase flex items-center gap-1.5 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
              <PenTool className="w-3.5 h-3.5" /> Problem Detected → Diagram Lab
            </span>
          )}
        </div>

        <span className="text-xs font-bold text-gray-500">
          Paste YouTube URL • Drop Exam PDF • Type a Question
        </span>
      </div>

      <div className="flex flex-col md:flex-row gap-3">
        <input
          type="text"
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && inputVal.trim()) handlePrimaryAction();
          }}
          placeholder="Paste a YouTube lecture link, type a Physics/Math problem, or drop an exam paper..."
          className="flex-1 bg-[#FAF8F5] border-3 border-black rounded-2xl px-4 py-3.5 font-bold text-sm focus:outline-none shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] text-black"
        />

        <input
          type="file"
          ref={fileInputRef}
          accept="image/*,application/pdf"
          onChange={(e) => processFiles(e.target.files)}
          className="hidden"
        />

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="bg-[#FAF8F5] hover:bg-[#BFDBFE] border-3 border-black px-4 py-3.5 rounded-2xl font-black text-xs uppercase flex items-center gap-2 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] cursor-pointer transition-transform active:translate-y-0.5 text-black"
            title="Upload Exam PDF or Image for Paper Analyzer"
          >
            <UploadCloud className="w-4 h-4" />
            <span>Drop Paper</span>
          </button>

          {detectedMode === 'question' && (
            <button
              type="button"
              onClick={handleAskCounsellor}
              className="bg-[#FF8A65] hover:bg-[#ff7449] border-3 border-black px-4 py-3.5 rounded-2xl font-black text-xs uppercase flex items-center gap-1.5 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] cursor-pointer transition-transform active:translate-y-0.5 text-black"
            >
              <Compass className="w-4 h-4" />
              <span>Ask AI</span>
            </button>
          )}

          <button
            type="button"
            disabled={!inputVal.trim()}
            onClick={handlePrimaryAction}
            className={`border-3 border-black px-5 py-3.5 rounded-2xl font-black text-xs uppercase flex items-center gap-2 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] cursor-pointer transition-all disabled:opacity-50 text-black ${
              detectedMode === 'youtube'
                ? 'bg-[#FCA5A5] hover:bg-red-300'
                : 'bg-[#A7F3D0] hover:bg-emerald-300'
            }`}
          >
            <span>
              {detectedMode === 'youtube'
                ? 'Generate Notes'
                : detectedMode === 'question'
                ? 'Draw Diagram'
                : 'Launch'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Quick Module Shortcuts */}
      <div className="flex flex-wrap items-center gap-4 mt-3 pt-3 border-t-2 border-gray-200 text-xs font-black text-gray-600">
        <span className="uppercase text-[10px] tracking-wider text-gray-400">Auto-Routes To:</span>
        <span className="flex items-center gap-1">
          <Video className="w-3.5 h-3.5 text-red-500" /> YouTube Link → Lecture Notes
        </span>
        <span className="flex items-center gap-1">
          <FileSearch className="w-3.5 h-3.5 text-amber-600" /> PDF / Photo → Paper Analyzer
        </span>
        <span className="flex items-center gap-1">
          <PenTool className="w-3.5 h-3.5 text-purple-600" /> STEM Problem → Diagram Lab
        </span>
      </div>
    </div>
  );
}