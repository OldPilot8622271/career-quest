'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { auth, db } from '@/lib/firebase';
import { onAuthStateChanged, deleteUser } from 'firebase/auth';
import { doc, getDoc, setDoc, deleteDoc } from 'firebase/firestore';
import {
  Save,
  Sparkles,
  User,
  BookOpen,
  Target,
  X,
  Trash2,
  AlertTriangle,
  Swords,
  Loader2,
  ShieldCheck
} from 'lucide-react';
import { motion, AnimatePresence, Variants } from 'framer-motion';

interface StudentProfile {
  name: string;
  grade: string;
  stream: string;
  targetGoal: string;
  dreamCollege: string;
  targetScore: number;
  cutoffBadge?: string;
  bossRank?: string;
  bossRequirements?: string[];
  weakSubjects: string[];
}

export default function ProfilePage() {
  const router = useRouter();

  const [profile, setProfile] = useState<StudentProfile>({
    name: '',
    grade: 'Class 12',
    stream: 'Science (PCM)',
    targetGoal: 'Undergraduate Admissions',
    dreamCollege: 'Stanford University',
    targetScore: 95,
    cutoffBadge: 'SAT 1540+ / Top 1% Cutoff',
    bossRank: 'Mythic Tier Institution',
    bossRequirements: [
      '95%+ Mock Test Consistency',
      'Complete Core Syllabus Mastery',
      'Zero High-Priority Weak Topics',
    ],
    weakSubjects: [],
  });

  const [lastBenchmarkedCollege, setLastBenchmarkedCollege] = useState('');
  const [benchmarking, setBenchmarking] = useState(false);
  const [newSubject, setNewSubject] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        router.push('/login');
        return;
      }

      try {
        const docRef = doc(db, 'student_profiles', user.uid);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          const data = docSnap.data() as Partial<StudentProfile>;
          const loadedCollege = data.dreamCollege || 'Stanford University';
          setProfile({
            name: data.name || user.displayName || 'Scholar',
            grade: data.grade || 'Class 12',
            stream: data.stream || 'Science (PCM)',
            targetGoal: data.targetGoal || 'Undergraduate Admissions',
            dreamCollege: loadedCollege,
            targetScore: data.targetScore || 95,
            cutoffBadge: data.cutoffBadge || 'Top 1-2% Admission Cutoff',
            bossRank: data.bossRank || 'Elite Tier Institution',
            bossRequirements: data.bossRequirements || [
              'High Mock Test Accuracy',
              'Full Syllabus Coverage',
              'Consistent Daily Revision',
            ],
            weakSubjects: data.weakSubjects || [],
          });
          setLastBenchmarkedCollege(loadedCollege);
        }
      } catch (err) {
        console.error('Error fetching profile:', err);
      } finally {
        setLoading(false);
      }
    });

    return () => unsub();
  }, [router]);

  const benchmarkCollege = async (collegeName: string): Promise<Partial<StudentProfile>> => {
    if (!collegeName.trim()) return {};
    setBenchmarking(true);
    try {
      const res = await fetch('/api/boss-arena', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'benchmark',
          dreamCollege: collegeName.trim(),
          stream: profile.stream,
          grade: profile.grade,
        }),
      });
      const data = await res.json();
      if (res.ok && data.targetScore) {
        const updatedFields = {
          targetScore: Number(data.targetScore) || 92,
          cutoffBadge: data.cutoffBadge || 'Top Tier Cutoff',
          bossRank: data.bossRank || 'Elite Institution',
          bossRequirements: Array.isArray(data.requirements) ? data.requirements : [],
        };
        setProfile((prev) => ({ ...prev, ...updatedFields }));
        setLastBenchmarkedCollege(collegeName.trim());
        return updatedFields;
      }
    } catch (err) {
      console.error('Benchmark error:', err);
    } finally {
      setBenchmarking(false);
    }
    return {};
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const user = auth.currentUser;
    if (!user) return;

    setSaving(true);
    try {
      let updatedProfile = { ...profile };

      // Automatically benchmark if the user changed their Dream College
      if (profile.dreamCollege.trim() !== lastBenchmarkedCollege) {
        const aiBenchmark = await benchmarkCollege(profile.dreamCollege);
        updatedProfile = { ...updatedProfile, ...aiBenchmark };
      }

      await setDoc(doc(db, 'student_profiles', user.uid), updatedProfile, { merge: true });
      setSavedMessage(true);
      setTimeout(() => setSavedMessage(false), 3000);
    } catch (err) {
      console.error('Error saving profile:', err);
    } finally {
      setSaving(false);
    }
  };

  const addSubject = () => {
    if (!newSubject.trim() || profile.weakSubjects.includes(newSubject.trim())) return;
    setProfile((prev) => ({
      ...prev,
      weakSubjects: [...prev.weakSubjects, newSubject.trim()],
    }));
    setNewSubject('');
  };

  const removeSubject = (subjectToRemove: string) => {
    setProfile((prev) => ({
      ...prev,
      weakSubjects: prev.weakSubjects.filter((sub) => sub !== subjectToRemove),
    }));
  };

  const handleDeleteAccount = async () => {
    if (!auth.currentUser) return;
    setIsDeleting(true);
    setDeleteError('');
    const uid = auth.currentUser.uid;
    try {
      await deleteDoc(doc(db, 'student_profiles', uid));
      await deleteDoc(doc(db, 'student_syllabus_tracker', uid));
      await deleteDoc(doc(db, 'student_exams_data', uid));
      await deleteDoc(doc(db, 'student_study_data', uid));
      await deleteUser(auth.currentUser);
      router.push('/login');
    } catch (error: any) {
      if (error.code === 'auth/requires-recent-login') {
        setDeleteError(
          'For security reasons, you must log out and log back in before deleting your account.'
        );
      } else {
        setDeleteError('An error occurred while deleting your account. Please try again.');
      }
      setIsDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center font-black text-xl">
        LOADING PROFILE...
      </div>
    );
  }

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
      className="max-w-4xl mx-auto space-y-8 pb-12 font-sans text-black"
      variants={containerVariants}
      initial="hidden"
      animate="show"
    >
      <motion.div
        variants={itemVariants}
        className="bg-[#BFDBFE] border-4 border-black p-8 rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] flex flex-col md:flex-row md:items-center justify-between gap-6"
      >
        <div>
          <span className="text-sm font-black uppercase tracking-wider bg-white border-2 border-black px-3 py-1 rounded-full shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-black">
            Account Details
          </span>
          <h1 className="text-3xl sm:text-4xl font-black mt-4 text-black">Student Profile 🎓</h1>
        </div>
      </motion.div>

      <motion.form
        variants={itemVariants}
        onSubmit={handleSave}
        className="bg-white border-4 border-black p-8 rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] space-y-8"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="font-black text-sm uppercase flex items-center gap-2">
              <User className="w-4 h-4" /> Full Name
            </label>
            <input
              type="text"
              value={profile.name}
              onChange={(e) => setProfile({ ...profile, name: e.target.value })}
              className="w-full bg-[#FAF8F5] border-2 border-black rounded-xl px-4 py-3 font-bold text-sm focus:outline-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-black"
              required
            />
          </div>
          <div className="space-y-2">
            <label className="font-black text-sm uppercase flex items-center gap-2">
              <BookOpen className="w-4 h-4" /> Grade / Class
            </label>
            <select
              value={profile.grade}
              onChange={(e) => setProfile({ ...profile, grade: e.target.value })}
              className="w-full bg-[#FAF8F5] border-2 border-black rounded-xl px-4 py-3 font-bold text-sm focus:outline-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] cursor-pointer text-black"
            >
              <option value="Class 10">Class 10</option>
              <option value="Class 11">Class 11</option>
              <option value="Class 12">Class 12</option>
              <option value="Undergraduate">Undergraduate</option>
              <option value="Dropper / Gap Year">Dropper / Gap Year</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="font-black text-sm uppercase flex items-center gap-2">
              <Sparkles className="w-4 h-4" /> Stream
            </label>
            <input
              type="text"
              value={profile.stream}
              onChange={(e) => setProfile({ ...profile, stream: e.target.value })}
              className="w-full bg-[#FAF8F5] border-2 border-black rounded-xl px-4 py-3 font-bold text-sm focus:outline-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-black"
              required
            />
          </div>
          <div className="space-y-2">
            <label className="font-black text-sm uppercase flex items-center gap-2">
              <Target className="w-4 h-4" /> Target Goal
            </label>
            <input
              type="text"
              value={profile.targetGoal}
              onChange={(e) => setProfile({ ...profile, targetGoal: e.target.value })}
              className="w-full bg-[#FAF8F5] border-2 border-black rounded-xl px-4 py-3 font-bold text-sm focus:outline-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-black"
              required
            />
          </div>
        </div>

        {/* 🌟 UPGRADED AI-BENCHMARKED FINAL BOSS SECTION */}
        <div className="p-6 bg-[#FDE68A] border-4 border-black rounded-2xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-black pb-3">
            <div className="flex items-center gap-2">
              <Swords className="w-6 h-6 text-black" />
              <h2 className="font-black text-lg uppercase tracking-wider">
                The Final Boss (AI Auto-Benchmarked)
              </h2>
            </div>
            <span className="bg-white border-2 border-black px-3 py-0.5 rounded-full text-xs font-black uppercase shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
              {profile.bossRank || 'Elite Tier'}
            </span>
          </div>

          <div className="space-y-2">
            <label className="font-black text-sm block">
              Dream College / Target Institution
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={profile.dreamCollege}
                onChange={(e) => setProfile({ ...profile, dreamCollege: e.target.value })}
                placeholder="e.g. Stanford University, IIT Bombay, AIIMS Delhi, COEP Pune"
                className="flex-1 bg-white border-2 border-black rounded-xl px-4 py-3 font-bold text-sm focus:outline-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-black"
                required
              />
              <button
                type="button"
                disabled={benchmarking || !profile.dreamCollege.trim()}
                onClick={() => benchmarkCollege(profile.dreamCollege)}
                className="bg-[#A7F3D0] hover:bg-emerald-300 border-2 border-black px-5 py-3 rounded-xl font-black text-xs uppercase flex items-center justify-center gap-2 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] cursor-pointer shrink-0 disabled:opacity-50"
              >
                {benchmarking ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                {benchmarking ? 'Analyzing Cutoffs...' : 'Auto-Benchmark Cutoff'}
              </button>
            </div>
          </div>

          {/* AI-Calculated Benchmarks Display (Replaces Manual Input) */}
          <div className="bg-white border-2 border-black rounded-xl p-4 space-y-3 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                <span className="font-black text-xs uppercase text-gray-600">
                  AI-Calculated Target Accuracy:
                </span>
                <span className="bg-[#FCA5A5] border-2 border-black px-2.5 py-0.5 rounded-lg font-black text-sm">
                  {profile.targetScore}%
                </span>
              </div>
              {profile.cutoffBadge && (
                <span className="bg-[#BFDBFE] border-2 border-black px-3 py-1 rounded-lg font-black text-xs uppercase">
                  {profile.cutoffBadge}
                </span>
              )}
            </div>

            {profile.bossRequirements && profile.bossRequirements.length > 0 && (
              <div className="pt-2 border-t border-gray-200">
                <span className="block text-[10px] font-black uppercase text-gray-500 mb-1.5">
                  Boss Defeat Requirements:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {profile.bossRequirements.map((req, i) => (
                    <div
                      key={i}
                      className="bg-[#FAF8F5] border border-black rounded-lg px-2.5 py-1.5 text-xs font-bold flex items-center gap-1.5"
                    >
                      <span className="w-2 h-2 rounded-full bg-black shrink-0" />
                      <span className="truncate">{req}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-2 pt-4 border-t-2 border-black">
          <label className="font-black text-sm uppercase block text-black">
            Weak Subjects / Focus Topics
          </label>
          <div className="flex gap-2 mt-2">
            <input
              type="text"
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addSubject();
                }
              }}
              placeholder="e.g. Rotational Dynamics, Organic Chemistry, Integration..."
              className="flex-1 bg-[#FAF8F5] border-2 border-black rounded-xl px-4 py-2.5 font-bold text-sm focus:outline-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-black"
            />
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              type="button"
              onClick={addSubject}
              className="bg-[#A7F3D0] border-2 border-black px-5 py-2.5 rounded-xl font-black text-sm shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] cursor-pointer text-black"
            >
              Add
            </motion.button>
          </div>
          <div className="flex flex-wrap gap-2 mt-3">
            <AnimatePresence>
              {profile.weakSubjects.map((sub, idx) => (
                <motion.span
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  key={idx}
                  className="bg-[#FF8A65] border-2 border-black text-xs font-black px-3 py-1.5 rounded-xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] flex items-center gap-2 text-black"
                >
                  {sub}{' '}
                  <button
                    type="button"
                    onClick={() => removeSubject(sub)}
                    className="cursor-pointer hover:opacity-70"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </motion.span>
              ))}
            </AnimatePresence>
          </div>
        </div>

        <div className="pt-6 border-t-2 border-black flex items-center justify-between">
          <AnimatePresence>
            {savedMessage && (
              <motion.span
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="font-black text-emerald-600 text-sm"
              >
                ✓ Profile & AI Cutoffs saved!
              </motion.span>
            )}
          </AnimatePresence>
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.95 }}
            type="submit"
            disabled={saving || benchmarking}
            className="ml-auto bg-[#FF8A65] border-4 border-black px-8 py-3.5 rounded-2xl font-black text-base shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] cursor-pointer text-black flex items-center gap-2"
          >
            <Save className="w-5 h-5" />
            {saving ? 'SAVING...' : 'SAVE PROFILE'}
          </motion.button>
        </div>
      </motion.form>

      <motion.div
        variants={itemVariants}
        className="mt-8 bg-white border-4 border-black rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] overflow-hidden"
      >
        <div className="bg-black p-6 text-white flex items-center gap-3">
          <AlertTriangle className="w-8 h-8 text-[#F87171]" />
          <h2 className="text-2xl font-black">Danger Zone</h2>
        </div>
        <div className="p-6 sm:p-8 space-y-4">
          {deleteError && (
            <p className="text-sm font-black text-red-600 bg-red-100 border-2 border-black p-3 rounded-xl">
              {deleteError}
            </p>
          )}
          {!showConfirm ? (
            <button
              onClick={() => setShowConfirm(true)}
              className="mt-2 inline-flex items-center gap-2 bg-white text-[#DC2626] border-4 border-[#DC2626] font-black py-3 px-6 rounded-2xl shadow-[4px_4px_0px_0px_rgba(220,38,38,1)] cursor-pointer"
            >
              <Trash2 className="w-5 h-5" /> Delete My Account
            </button>
          ) : (
            <div className="mt-2 bg-[#F87171] border-4 border-black p-6 rounded-2xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
              <h3 className="text-xl font-black mb-4 text-black">Are you absolutely sure?</h3>
              <div className="flex gap-4">
                <button
                  onClick={handleDeleteAccount}
                  disabled={isDeleting}
                  className="flex-1 bg-black text-white font-black py-3 px-6 rounded-xl cursor-pointer"
                >
                  Yes, wipe everything
                </button>
                <button
                  onClick={() => setShowConfirm(false)}
                  disabled={isDeleting}
                  className="flex-1 bg-white text-black border-4 border-black font-black py-3 px-6 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}