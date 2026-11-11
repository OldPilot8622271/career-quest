'use client';

import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutGrid,
  Compass,
  User,
  GraduationCap,
  ClipboardList,
  Sparkles,
  BookOpen,
  Briefcase,
  Zap,
  FileSearch,
  Settings,
  LogOut,
  PenTool,
  Video
} from 'lucide-react';
import { auth, db } from '@/lib/firebase';
import { signOut, onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [userName, setUserName] = useState('Shambhuraje Ra...');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        try {
          const snap = await getDoc(doc(db, 'student_profiles', currentUser.uid));
          if (snap.exists() && snap.data().fullName) {
            setUserName(snap.data().fullName);
          } else if (currentUser.displayName) {
            setUserName(currentUser.displayName);
          }
        } catch (err) {
          console.error('Error fetching user profile:', err);
        }
      }
    });
    return () => unsubscribe();
  }, []);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      router.push('/login');
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  const navItems = [
    {
      name: 'Dashboard',
      href: '/',
      icon: LayoutGrid,
      iconBg: 'bg-[#FACC15]',
      activeBg: 'bg-[#BFDBFE]',
    },
    {
      name: 'AI Counsellor',
      href: '/counsellor',
      icon: Compass,
      iconBg: 'bg-[#4ADE80]',
      activeBg: 'bg-[#FF8A65]',
    },
    {
      name: 'My Profile',
      href: '/profile',
      icon: User,
      iconBg: 'bg-[#93C5FD]',
      activeBg: 'bg-[#BFDBFE]',
    },
    {
      name: 'Study & Tests',
      href: '/study',
      icon: GraduationCap,
      iconBg: 'bg-[#FACC15]',
      activeBg: 'bg-[#FDE047]',
    },
    {
      name: 'Entrance Exams',
      href: '/exams',
      icon: ClipboardList,
      iconBg: 'bg-[#FB923C]',
      activeBg: 'bg-[#FED7AA]',
    },
    {
      name: 'AI Educator',
      href: '/educator',
      icon: Sparkles,
      iconBg: 'bg-[#93C5FD]',
      activeBg: 'bg-[#BFDBFE]',
    },
    {
      name: 'Syllabus Tracker',
      href: '/syllabus',
      icon: BookOpen,
      iconBg: 'bg-[#F87171]',
      activeBg: 'bg-[#FCA5A5]',
    },
    {
      name: 'Colleges & Careers',
      href: '/opportunities',
      icon: Briefcase,
      iconBg: 'bg-[#34D399]',
      activeBg: 'bg-[#A7F3D0]',
    },
    {
      name: 'AI Flashcards',
      href: '/flashcards',
      icon: Zap,
      iconBg: 'bg-[#60A5FA]',
      activeBg: 'bg-[#BFDBFE]',
    },
    {
      name: 'Paper Analyzer',
      href: '/analyzer',
      icon: FileSearch,
      iconBg: 'bg-[#FDE047]',
      activeBg: 'bg-[#FCA5A5]',
    },
    {
      name: 'Diagram Generator',
      href: '/diagram-generator',
      icon: PenTool,
      iconBg: 'bg-[#C084FC]',
      activeBg: 'bg-[#E9D5FF]',
    },
    {
      name: 'Lecture Notes',
      href: '/lecture-notes',
      icon: Video,
      iconBg: 'bg-[#F87171]',
      activeBg: 'bg-[#FCA5A5]',
    },
  ];

  const isSettingsActive = pathname === '/settings';

  return (
    <aside className="w-72 h-screen border-r-4 border-black flex flex-col justify-between shrink-0 bg-[#FAF8F5] select-none hidden lg:flex">
      {/* TOP CORAL HEADER BLOCK */}
      <div className="bg-[#FF6B6B] border-b-4 border-black p-5 space-y-4">
        <h1 className="font-black text-3xl tracking-tight text-black">
          Career Quest.
        </h1>

        {/* USER PILL CARD */}
        <Link
          href="/profile"
          className="bg-white border-3 border-black rounded-2xl px-3.5 py-2.5 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex items-center justify-between hover:translate-y-0.5 transition-transform cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0 pr-2">
            <User className="w-4 h-4 text-purple-900 fill-purple-900 shrink-0" />
            <span className="font-black text-sm text-black truncate">
              {userName}
            </span>
          </div>
          <div className="w-9 h-9 rounded-xl border-2 border-black bg-[#FDE047] flex items-center justify-center shrink-0">
            <GraduationCap className="w-5 h-5 text-black" />
          </div>
        </Link>
      </div>

      {/* MIDDLE SCROLLABLE NAVIGATION LIST */}
      <nav className="flex-1 overflow-y-auto px-4 py-5 space-y-3.5 bg-[#FAF8F5]">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href ||
            (item.href === '/' && pathname === '/dashboard');

          return (
            <Link
              key={item.name}
              href={item.href}
              className={`flex items-center gap-3.5 px-3.5 py-3 rounded-2xl font-black text-sm border-3 border-black transition-all cursor-pointer shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] ${
                isActive
                  ? `${item.activeBg} translate-x-1 text-black`
                  : 'bg-white hover:translate-x-0.5 text-black'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-xl border-2 border-black flex items-center justify-center shrink-0 ${item.iconBg}`}
              >
                <Icon className="w-5 h-5 text-black" />
              </div>
              <span className="truncate">{item.name}</span>
            </Link>
          );
        })}
      </nav>

      {/* BOTTOM MINT FOOTER BLOCK (SETTINGS & LOGOUT) */}
      <div className="bg-[#A7F3D0] border-t-4 border-black p-4 space-y-3">
        <Link
          href="/settings"
          className={`flex items-center gap-3.5 px-3.5 py-3 rounded-2xl font-black text-sm border-3 border-black transition-all cursor-pointer shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] ${
            isSettingsActive
              ? 'bg-[#FDE047] translate-x-1 text-black'
              : 'bg-white hover:translate-x-0.5 text-black'
          }`}
        >
          <div className="w-9 h-9 rounded-xl border-2 border-black bg-[#EAB308] flex items-center justify-center shrink-0">
            <Settings className="w-5 h-5 text-black" />
          </div>
          <span className="truncate">Settings</span>
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2.5 px-4 py-3.5 rounded-2xl font-black text-sm border-3 border-black bg-[#FF6B6B] hover:bg-[#EF4444] shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] transition-all cursor-pointer text-black"
        >
          <LogOut className="w-5 h-5 text-black" />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
}