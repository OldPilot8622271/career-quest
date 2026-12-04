'use client';

import { useState, useEffect, useRef } from 'react';
import { auth, db } from '@/lib/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  CheckCircle2,
  Sparkles,
  TrendingUp,
  Swords,
  Video,
  FileSearch,
  PenTool,
  UploadCloud,
  Compass,
  Zap,
  Flame,
  Shield,
  BookOpen,
  Loader2,
  XCircle,
  RotateCw,
  Calendar,
  ChevronRight,
  Clock,
  RefreshCw,
  CheckSquare,
  Square,
  GraduationCap
} from 'lucide-react';
import Link from 'next/link';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts';
import { motion, AnimatePresence, Variants } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

interface BossChallenge {
  question: string;
  topic: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

interface QuickFlashcard {
  front: string;
  back: string;
}

interface ActionMission {
  priority: 'HIGH PRIORITY' | 'MEDIUM PRIORITY' | 'EXAM STRATEGY';
  category: string;
  duration: string;
  xp: number;
  title: string;
  why: string;
  steps: string[];
  primaryLabel: string;
  primaryHref: string;
  secondaryLabel: string;
  secondaryHref: string;
}

// Guarantee every mission button points to its real Next.js route (keeping AI Educator & AI Counsellor distinct)
function resolveValidHref(rawHref: string = '', label: string = ''): string {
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
    combined.includes('quiz') ||
    combined.includes('mini-test')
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

function cleanLabel(label: string = ''): string {
  return label.trim();
}

function cleanStepText(step: string = ''): string {
  return step.replace(/\s*\(\/[a-zA-Z0-9_-]+\)/g, '');
}

export default function DashboardHomePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<any>(null);
  const [examsList, setExamsList] = useState<any[]>([]);
  const [syllabusProgress, setSyllabusProgress] = useState(0);
  const [totalTopicsCount, setTotalTopicsCount] = useState(0);
  const [completedTopicsCount, setCompletedTopicsCount] = useState(0);
  const [testHistory, setTestHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // 1. Universal Study Dropzone State
  const [dropzoneInput, setDropzoneInput] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 2. Live Boss Battle State
  const [bossBattleOpen, setBossBattleOpen] = useState(false);
  const [bossLoading, setBossLoading] = useState(false);
  const [bossQuestion, setBossQuestion] = useState<BossChallenge | null>(null);
  const [bossSelectedAnswer, setBossSelectedAnswer] = useState<number | null>(null);
  const [bossBonusXp, setBossBonusXp] = useState(0);

  // 3. Detailed Action Blueprint State
  const [customMissions, setCustomMissions] = useState<ActionMission[] | null>(null);
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [completedSteps, setCompletedSteps] = useState<Record<string, boolean>>({});

  // 4. Streak & Activity Heatmap State
  const [activityLog, setActivityLog] = useState<Record<string, number>>({});

  // 5. Embedded Flashcard Flipper State
  const [flashcards, setFlashcards] = useState<QuickFlashcard[]>([
    {
      front: 'Rotational Dynamics: When is angular momentum $L = I\\omega$ conserved?',
      back: 'When the net external torque acting on the system about the axis of rotation is zero ($\\sum \\tau_{ext} = 0$).',
    },
    {
      front: 'Parallel-Axis Theorem: How do you find Moment of Inertia $I$ about a shifted axis?',
      back: '$I = I_{CM} + Md^2$, where $I_{CM}$ is the moment of inertia through the center of mass and $d$ is the perpendicular distance between axes.',
    },
    {
      front: 'Pure Rolling Without Slipping: What is the condition connecting linear velocity $v_{CM}$ and $\\omega$?',
      back: '$v_{CM} = R\\omega$ and $a_{CM} = R\\alpha$. Static friction provides torque without dissipating energy.',
    },
  ]);
  const [deckTitle, setDeckTitle] = useState('High-Yield Concept Deck');
  const [currentCardIdx, setCurrentCardIdx] = useState(0);
  const [isCardFlipped, setIsCardFlipped] = useState(false);

  const formatMath = (text: string) => {
    if (!text) return '';
    return text
      .replace(/\\\[([\s\S]*?)\\\]/g, (_, math) => `\n\n$$\n${math.trim()}\n$$\n\n`)
      .replace(/\\\(([\s\S]*?)\\\)/g, (_, math) => `$${math.trim()}$`);
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const rawLog = localStorage.getItem('cq_activity_log');
      if (rawLog) {
        try {
          setActivityLog(JSON.parse(rawLog));
        } catch {}
      }

      const savedXp = localStorage.getItem('cq_boss_bonus_xp');
      if (savedXp) setBossBonusXp(Number(savedXp) || 0);

      const savedSteps = localStorage.getItem('cq_completed_mission_steps');
      if (savedSteps) {
        try {
          setCompletedSteps(JSON.parse(savedSteps));
        } catch {}
      }

      const savedMissions = localStorage.getItem('cq_custom_missions');
      if (savedMissions) {
        try {
          const parsedMissions = JSON.parse(savedMissions);
          if (Array.isArray(parsedMissions)) {
            setCustomMissions(parsedMissions);
          }
        } catch {}
      }

      const rawCards = localStorage.getItem('cq_latest_flashcards');
      if (rawCards) {
        try {
          const parsed = JSON.parse(rawCards);
          if (Array.isArray(parsed.cards) && parsed.cards.length > 0) {
            setFlashcards(parsed.cards);
            setDeckTitle(parsed.deckTitle || 'Recent Lecture Flashcards');
          }
        } catch {}
      }
    }
  }, []);

  useEffect(() => {
    let unsubProfile: (() => void) | undefined;
    let unsubExams: (() => void) | undefined;
    let unsubSyllabus: (() => void) | undefined;
    let unsubStudy: (() => void) | undefined;

    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      if (!user) {
        router.push('/login');
        return;
      }

      unsubProfile = onSnapshot(doc(db, 'student_profiles', user.uid), (docSnap) => {
        if (docSnap.exists()) {
          setProfile(docSnap.data());
        }
      });

      unsubExams = onSnapshot(doc(db, 'student_exams_data', user.uid), (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          if (Array.isArray(data.exams)) setExamsList(data.exams);
        }
      });

      unsubSyllabus = onSnapshot(doc(db, 'student_syllabus_tracker', user.uid), (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          if (data.topics && data.topics.length > 0) {
            const completed = data.topics.filter((t: any) => t.completed).length;
            setCompletedTopicsCount(completed);
            setTotalTopicsCount(data.topics.length);
            setSyllabusProgress(Math.round((completed / data.topics.length) * 100));
          } else {
            setSyllabusProgress(0);
          }
        } else {
          setSyllabusProgress(0);
        }
      });

      unsubStudy = onSnapshot(
        doc(db, 'student_study_data', user.uid),
        (docSnap) => {
          if (docSnap.exists()) {
            const data = docSnap.data();
            if (data.testHistory) setTestHistory(data.testHistory);
          }
          setLoading(false);
        },
        () => setLoading(false)
      );
    });

    const timer = setTimeout(() => setLoading(false), 2500);

    return () => {
      unsubscribeAuth();
      if (unsubProfile) unsubProfile();
      if (unsubExams) unsubExams();
      if (unsubSyllabus) unsubSyllabus();
      if (unsubStudy) unsubStudy();
      clearTimeout(timer);
    };
  }, [router]);

  const recordStudyActivity = (xpGain = 5) => {
    if (typeof window === 'undefined') return;
    const today = new Date().toISOString().split('T')[0];
    const updatedLog = { ...activityLog, [today]: (activityLog[today] || 0) + 1 };
    setActivityLog(updatedLog);
    localStorage.setItem('cq_activity_log', JSON.stringify(updatedLog));

    const newXp = bossBonusXp + xpGain;
    setBossBonusXp(newXp);
    localStorage.setItem('cq_boss_bonus_xp', String(newXp));
  };

  const toggleMissionStep = (stepKey: string) => {
    const isNowDone = !completedSteps[stepKey];
    const updated = { ...completedSteps, [stepKey]: isNowDone };
    setCompletedSteps(updated);
    if (typeof window !== 'undefined') {
      localStorage.setItem('cq_completed_mission_steps', JSON.stringify(updated));
    }
    if (isNowDone) {
      recordStudyActivity(5);
    }
  };

  const generateCustomBlueprint = async (avgScore: number) => {
    if (generatingPlan) return;
    setGeneratingPlan(true);
    try {
      const res = await fetch('/api/boss-arena', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'daily-plan',
          dreamCollege: profile?.dreamCollege || 'Stanford University',
          stream: profile?.stream || 'Science (PCM)',
          grade: profile?.grade || 'Class 12',
          weakSubjects: profile?.weakSubjects || [],
          syllabusProgress,
          currentAvgScore: avgScore,
          examsCount: examsList.length,
        }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.missions) && data.missions.length > 0) {
        setCustomMissions(data.missions);
        setCompletedSteps({});
        if (typeof window !== 'undefined') {
          localStorage.setItem('cq_custom_missions', JSON.stringify(data.missions));
          localStorage.removeItem('cq_completed_mission_steps');
        }
      }
    } catch (e) {
      console.error('Failed to generate custom plan:', e);
    } finally {
      setGeneratingPlan(false);
    }
  };

  // Universal Dropzone Helpers & Multi-Route Actions
  const isYouTubeUrl = (text: string) => {
    const clean = text.trim();
    return (
      /(?:https?:\/\/)?(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?.*v=|embed\/|v\/|shorts\/|live\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i.test(
        clean
      ) ||
      clean.includes('youtube.com/') ||
      clean.includes('youtu.be/')
    );
  };

  const detectedDropzoneMode = isYouTubeUrl(dropzoneInput)
    ? 'youtube'
    : dropzoneInput.trim().length > 0
    ? 'question'
    : 'idle';

  const handleDropzoneSubmit = (overrideText?: string) => {
    const trimmed = (overrideText ?? dropzoneInput).trim();
    if (!trimmed) return;
    recordStudyActivity(2);

    if (isYouTubeUrl(trimmed)) {
      sessionStorage.setItem('lecture_prefill_url', trimmed);
      router.push('/lecture-notes');
    } else {
      sessionStorage.setItem('diagram_prefill_question', trimmed);
      router.push('/diagram-generator?from=dashboard&auto=diagram');
    }
  };

  const handleDropzoneEducator = () => {
    const trimmed = dropzoneInput.trim();
    if (!trimmed) return;
    recordStudyActivity(2);
    sessionStorage.setItem('educator_prefill_topic', trimmed);
    sessionStorage.setItem(
      'educator_prefill_prompt',
      `Teach me "${trimmed}" step-by-step with key formulas, intuitive examples, and a quick diagnostic question.`
    );
    router.push('/educator?from=dropzone');
  };

  const handleDropzoneCounsellor = () => {
    const trimmed = dropzoneInput.trim();
    if (!trimmed) return;
    recordStudyActivity(2);
    sessionStorage.setItem('counsellor_prefill_prompt', trimmed);
    router.push('/counsellor?from=dropzone');
  };

  const handleDropzoneFlashcards = () => {
    const trimmed = dropzoneInput.trim();
    if (!trimmed) return;
    recordStudyActivity(2);
    sessionStorage.setItem('flashcards_prefill_topic', trimmed);
    router.push('/flashcards?from=dropzone');
  };

  // Auto-Start Mission Action Launcher (passes mission topic & step instructions straight into target module)
  const launchMissionModule = (rawHref: string, rawLabel: string, mission: ActionMission) => {
    recordStudyActivity(3);

    // If the mission title or step explicitly mentions AI Educator, prefer /educator
    const missionText = `${rawHref} ${rawLabel} ${mission.title}`.toLowerCase();
    let targetRoute = resolveValidHref(rawHref, rawLabel);
    if (
      rawLabel.toLowerCase().includes('educator') ||
      (rawLabel.toLowerCase().includes('counsellor') &&
        mission.title.toLowerCase().includes('educator'))
    ) {
      targetRoute = '/educator';
    }

    // Extract a clean topic name from the mission title
    const cleanTopic =
      mission.title
        .replace(
          /^(Deep-Dive Mastery:|Close|Master|Analyze|Initialize|Advance|Build|Solve|Review)\s*/i,
          ''
        )
        .replace(/\s*(Gaps|with AI.*|in Diagram.*|Using.*|\(.*\))$/gi, '')
        .trim() ||
      profile?.weakSubjects?.[0] ||
      'Core Physics & Calculus';

    if (typeof window !== 'undefined') {
      if (targetRoute === '/educator') {
        const stepInstruction = mission.steps[0] || mission.why;
        const prompt = `Let's start my guided lesson on "${cleanTopic}". Specifically: ${cleanStepText(
          stepInstruction
        )}`;
        sessionStorage.setItem('educator_prefill_topic', cleanTopic);
        sessionStorage.setItem('educator_prefill_prompt', prompt);
      } else if (targetRoute === '/counsellor') {
        const stepInstruction = mission.steps[0] || mission.why;
        const prompt = `Let's execute this mission: "${mission.title}". Specifically: ${cleanStepText(
          stepInstruction
        )}`;
        sessionStorage.setItem('counsellor_prefill_prompt', prompt);
      } else if (targetRoute === '/study') {
        sessionStorage.setItem('study_prefill_topic', cleanTopic);
        sessionStorage.setItem('study_prefill_count', '10');
        sessionStorage.setItem('study_auto_start', 'true');
      } else if (targetRoute === '/flashcards') {
        sessionStorage.setItem('flashcards_prefill_topic', cleanTopic);
      } else if (targetRoute === '/diagram-generator') {
        const diagPrompt = `Draw a clear, labeled schematic diagram and free-body/geometric figure for: ${cleanTopic}. (${cleanStepText(
          mission.steps[0] || ''
        )})`;
        sessionStorage.setItem('diagram_prefill_question', diagPrompt);
      } else if (targetRoute === '/lecture-notes') {
        sessionStorage.setItem('lecture_prefill_topic', cleanTopic);
      }
    }

    router.push(targetRoute);
  };

  const handleDropzoneFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    recordStudyActivity(2);

    const reader = new FileReader();
    reader.onloadend = () => {
      sessionStorage.setItem(
        'analyzer_prefill_file',
        JSON.stringify({
          base64: reader.result as string,
          isPdf: file.type === 'application/pdf',
          name: file.name,
        })
      );
      router.push('/analyzer');
    };
    reader.readAsDataURL(file);
  };

  // Trigger 60-Second Boss Battle Question
  const startBossBattle = async () => {
    setBossBattleOpen(true);
    setBossLoading(true);
    setBossSelectedAnswer(null);

    try {
      const res = await fetch('/api/boss-arena', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'battle',
          dreamCollege: profile?.dreamCollege || 'Stanford University',
          stream: profile?.stream || 'Science (PCM)',
          grade: profile?.grade || 'Class 12',
          weakSubject: profile?.weakSubjects?.[0] || 'Core Physics & Mathematics',
        }),
      });
      const data = await res.json();
      if (res.ok && data.question) {
        setBossQuestion(data);
      }
    } catch (e) {
      console.error('Boss Battle error:', e);
    } finally {
      setBossLoading(false);
    }
  };

  const handleBossAnswer = (idx: number) => {
    if (bossSelectedAnswer !== null || !bossQuestion) return;
    setBossSelectedAnswer(idx);
    if (idx === bossQuestion.correctIndex) {
      recordStudyActivity(10);
    } else {
      recordStudyActivity(2);
    }
  };

  if (loading)
    return (
      <div className="flex h-96 items-center justify-center font-black text-xl">
        LOADING COMMAND CENTER...
      </div>
    );
  if (!auth.currentUser) return null;

  const chartData =
    testHistory.length > 2
      ? testHistory.map((test, index) => ({
          name: `Test ${index + 1}`,
          score: Math.round((test.score / (test.total || 10)) * 100) || 0,
        }))
      : [
          { name: 'Week 1', score: 45 },
          { name: 'Week 2', score: 52 },
          { name: 'Week 3', score: 58 },
          { name: 'Current', score: 85 },
        ];

  const targetScore = profile?.targetScore || 95;
  const dreamCollege = profile?.dreamCollege || 'Stanford University';
  const cutoffBadge = profile?.cutoffBadge || `AI Target: ${targetScore}%`;
  const primaryWeakTopic =
    profile?.weakSubjects?.[0] ||
    (profile?.stream?.toLowerCase().includes('commerce')
      ? 'Financial Accounting & Macroeconomics'
      : 'Rotational Dynamics & Calculus');

  const currentAvgScore =
    testHistory.length > 0
      ? Math.round(
          testHistory.reduce((acc, test) => acc + (test.score / (test.total || 1)) * 100, 0) /
            testHistory.length
        )
      : 40;

  const bonusReadiness = Math.min(Math.floor(bossBonusXp / 10), 15);
  const weightedReadiness = Math.round(
    currentAvgScore * 0.65 + syllabusProgress * 0.25 + bonusReadiness
  );
  const bossProgress = Math.min(Math.round((weightedReadiness / targetScore) * 100), 100);

  const defaultMissions: ActionMission[] = [
    {
      priority: 'HIGH PRIORITY',
      category: 'GUIDED LEARNING & MINI-TEST',
      duration: '35 MINS',
      xp: 20,
      title: `Close ${primaryWeakTopic} Gaps with AI Educator & Mini-Test`,
      why: `Your current test accuracy shield is at ${currentAvgScore}% (Target: ${targetScore}% for ${dreamCollege}). Immediate AI-guided concept mastery followed by a 10-question timed drill will convert weak spots into strengths.`,
      steps: [
        `Click "AI Educator" to auto-launch a 5-question diagnostic & concept breakdown session on ${primaryWeakTopic} (15 min).`,
        `Ask follow-up questions in the same AI Educator session on any step or formula derivation where you hesitated (10 min).`,
        `Click "Study & Tests" to automatically generate and start a 10-question mini-test on ${primaryWeakTopic}; aim for >=80% accuracy (10 min).`,
      ],
      primaryLabel: 'AI Educator',
      primaryHref: '/educator',
      secondaryLabel: 'Study & Tests',
      secondaryHref: '/study',
    },
    {
      priority: 'MEDIUM PRIORITY',
      category: 'SYLLABUS & VISUAL LAB',
      duration: '25 MINS',
      xp: 15,
      title:
        syllabusProgress === 0
          ? `Initialize Your ${profile?.stream || 'Science'} Syllabus Shield (Currently 0%)`
          : `Advance Syllabus Mastery from ${syllabusProgress}% → ${Math.min(syllabusProgress + 10, 100)}%`,
      why: `Your Syllabus Shield accounts for 25% of your ${dreamCollege} Boss HP bar and is currently at ${syllabusProgress}%. Consistent chapter tracking keeps your exam pacing on schedule.`,
      steps: [
        `Open Syllabus Tracker and generate or check off at least 2 completed chapters from your ${profile?.stream || 'current'} curriculum.`,
        `Click "Diagram Lab" to auto-generate a labeled visual schematic or free-body diagram for ${primaryWeakTopic}.`,
        `Paste a 1-shot YouTube lecture link into Lecture Notes to generate an ultra-detailed formula sheet and flashcard deck.`,
      ],
      primaryLabel: 'Syllabus Tracker',
      primaryHref: '/syllabus',
      secondaryLabel: 'Diagram Lab',
      secondaryHref: '/diagram-generator',
    },
    {
      priority: 'EXAM STRATEGY',
      category: 'PAST PAPER ANALYSIS',
      duration: '30 MINS',
      xp: 15,
      title: `Analyze a Past Exam Paper (${examsList.length || 2} Active Exams Tracked)`,
      why: `Top admits to ${dreamCollege} train on real exam patterns. Scanning past papers reveals repeated high-weightage subtopics before exam day.`,
      steps: [
        `Upload a previous year question paper PDF or snapshot into Paper Analyzer and let Vision AI auto-detect every subject section.`,
        `Filter for "Hard" and "Medium" difficulty questions and attempt them using only the AI Hints first.`,
        `Click "Step-by-Step Solution" or "Visualize in Diagram Lab" on any question where your method took longer than 2 minutes.`,
      ],
      primaryLabel: 'Paper Analyzer',
      primaryHref: '/analyzer',
      secondaryLabel: 'AI Counsellor',
      secondaryHref: '/counsellor',
    },
  ];

  const activeMissions = customMissions || defaultMissions;

  const last14Days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (13 - i));
    const iso = d.toISOString().split('T')[0];
    const label = d.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
    const count = activityLog[iso] || (i === 13 && testHistory.length > 0 ? 1 : 0);
    return { iso, label, count };
  });

  const activeDaysCount = last14Days.filter((d) => d.count > 0).length;
  const remainingTopics = Math.max(totalTopicsCount - completedTopicsCount, 0);

  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.1 } },
  };
  const itemVariants: Variants = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 120, damping: 14 } },
  };

  return (
    <motion.div
      className="max-w-6xl mx-auto space-y-7 pb-12 font-sans text-black"
      variants={containerVariants}
      initial="hidden"
      animate="show"
    >
      {/* HERO WELCOME BANNER */}
      <motion.div
        variants={itemVariants}
        className="bg-[#BFDBFE] border-4 border-black p-8 sm:p-10 rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-6"
      >
        <div className="relative z-10">
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <div className="inline-flex items-center gap-2 bg-white border-2 border-black px-4 py-1 rounded-full shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] font-black text-xs uppercase">
              <span>{profile?.stream || 'SCIENCE (PCM)'}</span>
            </div>
            <div className="inline-flex items-center gap-1.5 bg-[#FDE047] border-2 border-black px-3.5 py-1 rounded-full shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] font-black text-xs uppercase">
              <Flame className="w-4 h-4 fill-orange-500 text-black" />
              <span>{activeDaysCount} Day Active Streak</span>
            </div>
            <div className="inline-flex items-center gap-1.5 bg-[#A7F3D0] border-2 border-black px-3.5 py-1 rounded-full shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] font-black text-xs uppercase">
              <Zap className="w-3.5 h-3.5 fill-black" />
              <span>{bossBonusXp} Boss XP</span>
            </div>
          </div>

          <h1 className="text-3xl sm:text-5xl font-black tracking-tight flex items-center gap-3">
            Welcome back, {profile?.name || 'Scholar'}! ✨
          </h1>
          <p className="font-bold text-lg mt-3">
            Target:{' '}
            <span className="underline decoration-2">
              {profile?.targetGoal || 'Undergraduate Admissions'}
            </span>
          </p>
        </div>
        <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} className="relative z-10 shrink-0">
          <Link
            href="/counsellor"
            className="bg-[#FF8A65] border-4 border-black px-6 py-4 rounded-2xl font-black text-base shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex items-center gap-2 cursor-pointer text-black"
          >
            <Sparkles className="w-5 h-5 fill-black" /> Talk to AI
          </Link>
        </motion.div>
      </motion.div>

      {/* UNIVERSAL STUDY DROPZONE WITH INSTANT YOUTUBE REDIRECT & MULTI-MODULE ROUTING */}
      <motion.div
        variants={itemVariants}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          handleDropzoneFiles(e.dataTransfer.files);
        }}
        className={`border-4 border-black rounded-3xl p-5 sm:p-6 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] transition-colors ${
          isDragging ? 'bg-[#A7F3D0]' : 'bg-white'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="bg-[#FDE047] border-2 border-black px-3 py-1 rounded-full text-xs font-black uppercase flex items-center gap-1.5 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
              <Sparkles className="w-3.5 h-3.5" /> Universal Study Dropzone
            </span>
            {detectedDropzoneMode === 'youtube' && (
              <span className="bg-[#FCA5A5] border-2 border-black px-3 py-1 rounded-full text-xs font-black uppercase flex items-center gap-1.5 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] animate-pulse">
                <Video className="w-3.5 h-3.5" /> YouTube Link Detected → Lecture Notes
              </span>
            )}
            {detectedDropzoneMode === 'question' && (
              <span className="bg-[#E9D5FF] border-2 border-black px-3 py-1 rounded-full text-xs font-black uppercase flex items-center gap-1.5 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                <PenTool className="w-3.5 h-3.5" /> Topic / Question Detected → Choose Action Below
              </span>
            )}
          </div>
          <span className="text-xs font-black text-gray-500 uppercase">Instant Auto-Routing</span>
        </div>

        <div className="flex flex-col md:flex-row gap-3">
          <input
            type="text"
            value={dropzoneInput}
            onChange={(e) => setDropzoneInput(e.target.value)}
            onPaste={(e) => {
              const pasted = e.clipboardData.getData('text');
              if (isYouTubeUrl(pasted)) {
                e.preventDefault();
                setDropzoneInput(pasted);
                handleDropzoneSubmit(pasted);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && dropzoneInput.trim()) handleDropzoneSubmit();
            }}
            placeholder="Paste a YouTube lecture link, type a Physics/Math problem or topic, or drop an exam PDF..."
            className="flex-1 bg-[#FAF8F5] border-3 border-black rounded-2xl px-4 py-3.5 font-bold text-sm focus:outline-none shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] text-black"
          />

          <input
            type="file"
            ref={fileInputRef}
            accept="image/*,application/pdf"
            onChange={(e) => handleDropzoneFiles(e.target.files)}
            className="hidden"
          />

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="bg-[#FAF8F5] hover:bg-[#BFDBFE] border-3 border-black px-4 py-3.5 rounded-2xl font-black text-xs uppercase flex items-center gap-2 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] cursor-pointer text-black"
            >
              <UploadCloud className="w-4 h-4" />
              <span>Drop Exam PDF</span>
            </button>

            {detectedDropzoneMode === 'question' && (
              <>
                <button
                  type="button"
                  onClick={handleDropzoneEducator}
                  className="bg-[#FDE047] hover:bg-yellow-300 border-3 border-black px-4 py-3.5 rounded-2xl font-black text-xs uppercase flex items-center gap-1.5 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] cursor-pointer transition-transform active:translate-y-0.5 text-black"
                >
                  <GraduationCap className="w-4 h-4" />
                  <span>AI Educator</span>
                </button>

                <button
                  type="button"
                  onClick={handleDropzoneFlashcards}
                  className="bg-[#BFDBFE] hover:bg-blue-300 border-3 border-black px-4 py-3.5 rounded-2xl font-black text-xs uppercase flex items-center gap-1.5 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] cursor-pointer transition-transform active:translate-y-0.5 text-black"
                >
                  <Zap className="w-4 h-4" />
                  <span>Make Flashcards</span>
                </button>

                <button
                  type="button"
                  onClick={handleDropzoneCounsellor}
                  className="bg-[#FF8A65] hover:bg-[#ff7449] border-3 border-black px-4 py-3.5 rounded-2xl font-black text-xs uppercase flex items-center gap-1.5 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] cursor-pointer transition-transform active:translate-y-0.5 text-black"
                >
                  <Compass className="w-4 h-4" />
                  <span>Ask Counsellor</span>
                </button>
              </>
            )}

            <button
              type="button"
              disabled={!dropzoneInput.trim()}
              onClick={() => handleDropzoneSubmit()}
              className={`border-3 border-black px-5 py-3.5 rounded-2xl font-black text-xs uppercase flex items-center gap-2 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] cursor-pointer disabled:opacity-50 text-black ${
                detectedDropzoneMode === 'youtube'
                  ? 'bg-[#FCA5A5] hover:bg-red-300'
                  : 'bg-[#A7F3D0] hover:bg-emerald-300'
              }`}
            >
              <span>
                {detectedDropzoneMode === 'youtube'
                  ? 'Generate Notes'
                  : detectedDropzoneMode === 'question'
                  ? 'Draw Diagram'
                  : 'Launch'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 mt-3 pt-3 border-t-2 border-gray-200 text-xs font-black text-gray-600">
          <span className="uppercase text-[10px] tracking-wider text-gray-400">
            Smart Actions:
          </span>
          <span className="flex items-center gap-1">
            <Video className="w-3.5 h-3.5 text-red-500" /> YouTube URL → Auto-Opens Lecture Notes
          </span>
          <span className="flex items-center gap-1">
            <FileSearch className="w-3.5 h-3.5 text-amber-600" /> PDF / Photo → Paper Analyzer
          </span>
          <span className="flex items-center gap-1">
            <PenTool className="w-3.5 h-3.5 text-purple-600" /> Text → AI Educator • Diagram Lab • Flashcards • Counsellor
          </span>
        </div>
      </motion.div>

      {/* 3-SHIELD FINAL BOSS ARENA + LIVE 60s BOSS BATTLE */}
      <motion.div
        variants={itemVariants}
        className="bg-[#FDE68A] border-4 border-black p-6 sm:p-8 rounded-3xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] space-y-6"
      >
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
          <div className="flex items-center gap-4">
            <div className="p-4 bg-white border-4 border-black rounded-2xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] shrink-0">
              <Swords className="w-8 h-8 text-[#F87171]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-black uppercase tracking-widest text-gray-800">
                  The Final Boss
                </span>
                <span className="bg-white border-2 border-black px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                  {cutoffBadge}
                </span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black mt-1 uppercase">{dreamCollege}</h2>
            </div>
          </div>

          <div className="w-full lg:w-1/2 space-y-3">
            <div className="flex justify-between font-black text-sm">
              <span>Readiness Score: {weightedReadiness}%</span>
              <span>AI Cutoff Target: {targetScore}%</span>
            </div>
            <div className="w-full bg-white border-4 border-black h-7 rounded-full overflow-hidden relative shadow-[inset_0px_4px_0px_rgba(0,0,0,0.1)]">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${bossProgress}%` }}
                transition={{ duration: 1.2, ease: 'easeOut' }}
                className={`h-full border-r-4 border-black ${
                  bossProgress >= 100 ? 'bg-emerald-400' : 'bg-[#F87171]'
                }`}
              />
              <div className="absolute inset-0 flex items-center justify-center text-[11px] font-black text-black">
                {bossProgress}% BOSS HP DEPLETED
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t-2 border-black/20">
          <div className="bg-white border-3 border-black rounded-2xl p-3 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] flex items-center justify-between">
            <div>
              <span className="text-[10px] font-black uppercase text-gray-500 block">
                Test Accuracy Shield
              </span>
              <span className="text-lg font-black">{currentAvgScore}%</span>
            </div>
            <Shield className="w-6 h-6 text-[#60A5FA]" />
          </div>

          <div className="bg-white border-3 border-black rounded-2xl p-3 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] flex items-center justify-between">
            <div>
              <span className="text-[10px] font-black uppercase text-gray-500 block">
                Syllabus Shield
              </span>
              <span className="text-lg font-black">{syllabusProgress}%</span>
            </div>
            <BookOpen className="w-6 h-6 text-[#34D399]" />
          </div>

          <div className="bg-white border-3 border-black rounded-2xl p-3 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] flex items-center justify-between">
            <div>
              <span className="text-[10px] font-black uppercase text-gray-500 block">
                Boss Damage Bonus
              </span>
              <span className="text-lg font-black">
                +{bonusReadiness}% ({bossBonusXp} XP)
              </span>
            </div>
            <Zap className="w-6 h-6 text-[#FACC15]" />
          </div>

          <button
            type="button"
            onClick={startBossBattle}
            disabled={bossLoading}
            className="bg-[#FF8A65] hover:bg-[#ff7449] border-3 border-black rounded-2xl p-3 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] font-black text-xs uppercase flex items-center justify-center gap-2 cursor-pointer transition-transform active:translate-y-0.5 text-black"
          >
            {bossLoading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Swords className="w-5 h-5" />
            )}
            <span>{bossBattleOpen ? 'New Boss Attack' : 'Attack Boss (60s Quiz)'}</span>
          </button>
        </div>

        <AnimatePresence>
          {bossBattleOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="bg-white border-4 border-black rounded-2xl p-5 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] space-y-4"
            >
              <div className="flex items-center justify-between border-b-2 border-black pb-2">
                <span className="bg-[#FCA5A5] border-2 border-black px-3 py-0.5 rounded-full text-xs font-black uppercase">
                  ⚔️ {dreamCollege} Gatekeeper Challenge
                </span>
                <button
                  type="button"
                  onClick={() => setBossBattleOpen(false)}
                  className="text-xs font-black uppercase underline cursor-pointer"
                >
                  Close Arena
                </button>
              </div>

              {bossLoading ? (
                <div className="py-8 flex flex-col items-center justify-center gap-2">
                  <Loader2 className="w-8 h-8 animate-spin text-black" />
                  <span className="font-black text-sm uppercase">
                    Summoning {dreamCollege}-level question...
                  </span>
                </div>
              ) : bossQuestion ? (
                <div className="space-y-4">
                  <div className="font-black text-base">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm, remarkMath] as any}
                      rehypePlugins={[rehypeKatex] as any}
                    >
                      {formatMath(bossQuestion.question)}
                    </ReactMarkdown>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {bossQuestion.options.map((opt, oIdx) => {
                      const answered = bossSelectedAnswer !== null;
                      const isCorrect = oIdx === bossQuestion.correctIndex;
                      const isSelected = bossSelectedAnswer === oIdx;

                      let btnBg = 'bg-[#FAF8F5] hover:bg-gray-100';
                      if (answered) {
                        if (isCorrect) btnBg = 'bg-[#A7F3D0]';
                        else if (isSelected) btnBg = 'bg-[#FCA5A5]';
                      }

                      return (
                        <button
                          key={oIdx}
                          type="button"
                          disabled={answered}
                          onClick={() => handleBossAnswer(oIdx)}
                          className={`p-3 rounded-xl border-2 border-black font-bold text-sm text-left flex items-center justify-between gap-2 cursor-pointer shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] ${btnBg}`}
                        >
                          <ReactMarkdown
                            remarkPlugins={[remarkGfm, remarkMath] as any}
                            rehypePlugins={[rehypeKatex] as any}
                          >
                            {formatMath(opt)}
                          </ReactMarkdown>
                          {answered && isCorrect && (
                            <CheckCircle2 className="w-4 h-4 text-green-900 shrink-0" />
                          )}
                          {answered && isSelected && !isCorrect && (
                            <XCircle className="w-4 h-4 text-red-900 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {bossSelectedAnswer !== null && (
                    <div className="bg-[#BFDBFE] border-2 border-black p-3.5 rounded-xl text-xs font-bold space-y-1">
                      <span className="font-black uppercase block">
                        {bossSelectedAnswer === bossQuestion.correctIndex
                          ? '🎯 Critical Hit! +10 Boss XP Dealt!'
                          : '🛡️ Boss Blocked! +2 XP for Trying:'}
                      </span>
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm, remarkMath] as any}
                        rehypePlugins={[rehypeKatex] as any}
                      >
                        {formatMath(bossQuestion.explanation)}
                      </ReactMarkdown>
                    </div>
                  )}
                </div>
              ) : null}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* MIDDLE BENTO GRID: DETAILED MULTI-STEP ACTION BLUEPRINT (LEFT) | PACING + HEATMAP + FLASHCARDS (RIGHT) */}
      <motion.div variants={itemVariants} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-black">What Should I Do Next?</h2>
              <p className="text-xs font-bold text-gray-600">
                Click any action button to auto-start that lesson or test, and check off steps for +5 Boss XP!
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => generateCustomBlueprint(currentAvgScore)}
                disabled={generatingPlan}
                className="bg-[#FDE047] hover:bg-yellow-300 border-2 border-black px-3.5 py-1.5 rounded-full text-xs font-black uppercase flex items-center gap-1.5 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${generatingPlan ? 'animate-spin' : ''}`} />
                <span>{generatingPlan ? 'Building Plan...' : 'AI Refresh Plan'}</span>
              </button>
              <span className="bg-black text-white text-xs font-black uppercase px-3 py-1.5 rounded-full shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                AI Priority
              </span>
            </div>
          </div>

          <div className="space-y-5">
            {activeMissions.map((mission, mIdx) => {
              const badgeColor =
                mission.priority === 'HIGH PRIORITY'
                  ? 'bg-[#F87171]'
                  : mission.priority === 'MEDIUM PRIORITY'
                  ? 'bg-[#FDE047]'
                  : 'bg-[#A7F3D0]';

              const completedCount = mission.steps.filter(
                (_, sIdx) => completedSteps[`m${mIdx}_s${sIdx}`]
              ).length;
              const allDone = completedCount === mission.steps.length;

              // If the card title mentions AI Educator, restore the button label to AI Educator
              const displayPrimaryLabel =
                mission.title.toLowerCase().includes('educator') &&
                mission.primaryLabel.toLowerCase().includes('counsellor')
                  ? 'AI Educator'
                  : cleanLabel(mission.primaryLabel);

              const displaySecondaryLabel = cleanLabel(mission.secondaryLabel);

              return (
                <motion.div
                  key={mIdx}
                  whileHover={{ scale: 1.005 }}
                  className={`border-4 border-black p-6 rounded-3xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] space-y-4 transition-all ${
                    allDone ? 'bg-[#A7F3D0]/30' : 'bg-white'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-black pb-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`${badgeColor} border-2 border-black text-[10px] font-black uppercase px-2.5 py-0.5 rounded shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]`}
                        >
                          {mission.priority}
                        </span>
                        <span className="text-[10px] font-black uppercase bg-[#FAF8F5] border-2 border-black px-2 py-0.5 rounded">
                          {mission.category}
                        </span>
                        <span className="text-[10px] font-black uppercase flex items-center gap-1 text-gray-700">
                          <Clock className="w-3 h-3" /> {mission.duration}
                        </span>
                        <span className="text-[10px] font-black uppercase bg-[#BFDBFE] border border-black px-2 py-0.5 rounded">
                          +{mission.xp} XP
                        </span>
                      </div>
                      <h3 className="text-xl font-black text-black pt-1">{mission.title}</h3>
                      <p className="text-xs font-bold text-gray-700 leading-relaxed">
                        <span className="font-black uppercase text-black">Why: </span>
                        {mission.why}
                      </p>
                    </div>

                    <div className="flex sm:flex-col gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          launchMissionModule(
                            mission.primaryHref,
                            displayPrimaryLabel,
                            mission
                          )
                        }
                        className="bg-[#BFDBFE] hover:bg-blue-300 border-2 border-black px-3.5 py-2 rounded-xl font-black text-xs uppercase flex items-center justify-center gap-1.5 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-black cursor-pointer"
                      >
                        <span>{displayPrimaryLabel}</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          launchMissionModule(
                            mission.secondaryHref,
                            displaySecondaryLabel,
                            mission
                          )
                        }
                        className="bg-[#FDE047] hover:bg-yellow-300 border-2 border-black px-3.5 py-2 rounded-xl font-black text-xs uppercase flex items-center justify-center gap-1.5 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-black cursor-pointer"
                      >
                        <span>{displaySecondaryLabel}</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-[11px] font-black uppercase text-gray-600">
                      <span>Step-by-Step Execution Instructions:</span>
                      <span>
                        {completedCount}/{mission.steps.length} Completed
                      </span>
                    </div>

                    <div className="space-y-2">
                      {mission.steps.map((stepText, sIdx) => {
                        const stepKey = `m${mIdx}_s${sIdx}`;
                        const isDone = !!completedSteps[stepKey];

                        return (
                          <div
                            key={sIdx}
                            onClick={() => toggleMissionStep(stepKey)}
                            className={`p-3 rounded-2xl border-2 border-black flex items-start gap-3 cursor-pointer transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] ${
                              isDone
                                ? 'bg-[#A7F3D0] line-through opacity-80'
                                : 'bg-[#FAF8F5] hover:bg-[#BFDBFE]/30'
                            }`}
                          >
                            {isDone ? (
                              <CheckSquare className="w-5 h-5 text-black shrink-0 mt-0.5" />
                            ) : (
                              <Square className="w-5 h-5 text-black shrink-0 mt-0.5" />
                            )}
                            <div className="text-xs sm:text-sm font-bold text-black leading-snug">
                              <span className="font-black uppercase mr-1.5">
                                Step {sIdx + 1}:
                              </span>
                              {cleanStepText(stepText)}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* RIGHT COLUMN: LIVE PACING RADAR + 14-DAY STREAK HEATMAP + QUICK FLASHCARD FLIPPER */}
        <div className="space-y-6">
          <div className="bg-[#A7F3D0] border-4 border-black p-6 rounded-3xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] relative space-y-3">
            <div className="absolute -top-3 left-4 bg-black text-white text-xs font-black uppercase tracking-wider px-3 py-1 rounded-full z-10 shadow-[2px_2px_0px_0px_rgba(255,255,255,1)]">
              AI PACING RADAR
            </div>
            <p className="font-bold text-black leading-snug mt-2 text-sm">
              &ldquo;Your combined readiness for {dreamCollege} is at {bossProgress}%.{' '}
              {remainingTopics > 0
                ? `Complete ${Math.max(Math.ceil(remainingTopics / 4), 1)} syllabus topics/week to hit 100% on time!`
                : 'Complete 4 syllabus topics/week to hit 100% on time!'}
              &rdquo;
            </p>
            <div className="bg-white/80 border-2 border-black rounded-xl p-2.5 flex items-center justify-between text-xs font-black">
              <span className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4" /> Exams Tracked:
              </span>
              <span>{examsList.length} Active</span>
            </div>
            <Link
              href="/counsellor?insight=true"
              className="font-black text-sm inline-flex items-center gap-1 hover:underline cursor-pointer text-black pt-1"
            >
              Discuss strategy with AI <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="bg-white border-4 border-black p-6 rounded-3xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] space-y-4">
            <div className="flex items-center justify-between border-b-2 border-black pb-2">
              <h3 className="font-black text-base uppercase tracking-wider flex items-center gap-1.5">
                <Flame className="w-5 h-5 text-orange-500 fill-orange-500" /> 14-Day Study Matrix
              </h3>
              <span className="text-xs font-black bg-[#FDE047] border-2 border-black px-2 py-0.5 rounded">
                {activeDaysCount}/14 Days
              </span>
            </div>

            <div className="grid grid-cols-7 gap-2">
              {last14Days.map((day) => {
                const bg =
                  day.count >= 3
                    ? 'bg-[#34D399]'
                    : day.count >= 1
                    ? 'bg-[#A7F3D0]'
                    : 'bg-[#FAF8F5]';
                return (
                  <div
                    key={day.iso}
                    title={`${day.label}: ${day.count} study actions`}
                    className={`h-8 rounded-lg border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] flex items-center justify-center text-[10px] font-black ${bg}`}
                  >
                    {day.count > 0 ? day.count : ''}
                  </div>
                );
              })}
            </div>

            <div className="space-y-2 pt-2 border-t-2 border-gray-200">
              <div className="flex justify-between items-center text-sm font-black">
                <span>Syllabus Mastery</span>
                <span>{syllabusProgress}%</span>
              </div>
              <div className="w-full bg-white border-2 border-black h-3 rounded-full overflow-hidden shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${syllabusProgress}%` }}
                  transition={{ duration: 1.2 }}
                  className="bg-[#93C5FD] h-full border-r-2 border-black"
                />
              </div>
            </div>
          </div>

          {flashcards.length > 0 && (
            <div className="bg-white border-4 border-black p-6 rounded-3xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="bg-[#FDE047] border-2 border-black px-3 py-1 rounded-full text-xs font-black uppercase flex items-center gap-1 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                  <Zap className="w-3.5 h-3.5" /> Quick Recall
                </span>
                <span className="text-[11px] font-black uppercase bg-[#FAF8F5] border-2 border-black px-2 py-0.5 rounded-lg">
                  {currentCardIdx + 1} / {flashcards.length}
                </span>
              </div>

              <div
                onClick={() => setIsCardFlipped(!isCardFlipped)}
                className={`border-3 border-black rounded-2xl p-4 min-h-[135px] flex flex-col justify-between cursor-pointer transition-colors shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] ${
                  isCardFlipped ? 'bg-[#A7F3D0]' : 'bg-[#FAF8F5] hover:bg-[#BFDBFE]/40'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-black uppercase text-gray-600">
                  <span>{isCardFlipped ? 'Answer' : 'Tap to Flip'}</span>
                  <RotateCw className="w-3.5 h-3.5" />
                </div>

                <div className="font-black text-sm my-2">
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm, remarkMath] as any}
                    rehypePlugins={[rehypeKatex] as any}
                  >
                    {formatMath(
                      isCardFlipped
                        ? flashcards[currentCardIdx]?.back
                        : flashcards[currentCardIdx]?.front
                    )}
                  </ReactMarkdown>
                </div>

                <span className="text-[10px] font-black uppercase underline text-gray-700 truncate">
                  {deckTitle}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsCardFlipped(false);
                    setCurrentCardIdx((prev) => (prev + 1) % flashcards.length);
                  }}
                  className="bg-[#FAF8F5] hover:bg-gray-200 border-2 border-black py-2 rounded-xl font-black text-xs uppercase shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] cursor-pointer"
                >
                  Next →
                </button>

                <button
                  type="button"
                  onClick={() => {
                    recordStudyActivity(3);
                    setIsCardFlipped(false);
                    setCurrentCardIdx((prev) => (prev + 1) % flashcards.length);
                  }}
                  className="bg-[#A7F3D0] hover:bg-emerald-300 border-2 border-black py-2 rounded-xl font-black text-xs uppercase shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] cursor-pointer"
                >
                  ✓ Got It (+3 XP)
                </button>
              </div>
            </div>
          )}
        </div>
      </motion.div>

      {/* BOTTOM PERFORMANCE ANALYTICS CHART */}
      <motion.div
        variants={itemVariants}
        className="bg-white border-4 border-black p-6 sm:p-8 rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] space-y-6"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-[#BFDBFE] border-4 border-black rounded-xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
              <TrendingUp className="w-6 h-6 text-black" />
            </div>
            <div>
              <h2 className="text-2xl font-black text-black">Performance Analytics</h2>
              <p className="font-bold text-gray-600 text-sm">Test Score Progression (%)</p>
            </div>
          </div>
        </div>
        <div className="h-[260px] w-full mt-4 font-bold bg-[#FAF8F5] border-4 border-black p-4 rounded-2xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="colorScore" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#A7F3D0" stopOpacity={0.9} />
                  <stop offset="95%" stopColor="#A7F3D0" stopOpacity={0.1} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
              <XAxis
                dataKey="name"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#000', fontSize: 12, fontWeight: 'bold' }}
                dy={10}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#000', fontSize: 12, fontWeight: 'bold' }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#FFFBEB',
                  border: '4px solid #000',
                  borderRadius: '16px',
                  boxShadow: '4px 4px 0px 0px rgba(0,0,0,1)',
                  fontWeight: '900',
                }}
              />
              <Area
                type="monotone"
                dataKey="score"
                stroke="#000"
                strokeWidth={3}
                fillOpacity={1}
                fill="url(#colorScore)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </motion.div>
    </motion.div>
  );
}