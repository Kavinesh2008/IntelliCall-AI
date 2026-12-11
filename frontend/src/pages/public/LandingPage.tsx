import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  Building2,
  CalendarClock,
  CheckCircle2,
  GitBranch,
  Menu,
  PhoneCall,
  PhoneIncoming,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { BrandLogo } from '../../components/common/BrandLogo';
import { Button } from '../../components/common/Button';
import { CallWaveform } from '../../components/common/CallWaveform';
import { AnimatedCounter, ScrollReveal } from '../../components/common/MotionPrimitives';

const STORY_SCENES = [
  {
    id: 1,
    tag: 'Scene 01 • Lead Capture',
    title: 'A new customer lead enters the CRM',
    description:
      'Every enquiry—from web forms, campaigns, or Excel imports—is validated, checked for duplicates, and routed to the right branch automatically.',
    badge: 'New Lead',
    pill: 'bg-[#3B6FF5]/12 text-[#3B6FF5] border-[#3B6FF5]/30',
  },
  {
    id: 2,
    tag: 'Scene 02 • Lead Assignment',
    title: 'Routed from Branch → Team → Telecaller',
    description:
      'Branch Admins and Team Leaders distribute leads across available telecallers with full ownership history and strict branch isolation.',
    badge: 'Assigned',
    pill: 'bg-[#7C6FF6]/15 text-[#6D28D9] border-[#7C6FF6]/35',
  },
  {
    id: 3,
    tag: 'Scene 03 • Calling',
    title: 'Crystal-clear calling with live waveform & timer',
    description:
      'Telecallers dial directly from the workspace or lead card with real-time status events, call timer, mute, and authorized recording policies.',
    badge: 'Answered • 01:42',
    pill: 'bg-[#0891B2]/15 text-[#0E7490] border-[#0891B2]/35',
  },
  {
    id: 4,
    tag: 'Scene 04 • Call Outcome',
    title: 'Automatic post-call disposition capture',
    description:
      'The moment a call ends, the disposition modal opens automatically—capturing Interested, Not Interested, or Callback Required without duplicates.',
    badge: 'Callback Required',
    pill: 'bg-amber-500/15 text-amber-700 border-amber-500/35',
  },
  {
    id: 5,
    tag: 'Scene 05 • Follow-up',
    title: 'Scheduled on an interactive team calendar',
    description:
      'Callbacks land immediately on the telecaller and branch follow-up calendar with overdue alerts and one-click rescheduling.',
    badge: 'Scheduled',
    pill: 'bg-emerald-500/15 text-emerald-700 border-emerald-500/35',
  },
  {
    id: 6,
    tag: 'Scene 06 • Performance',
    title: 'Real-time visibility across every branch',
    description:
      'Track call outcomes, lead conversions, and follow-up completion across Coimbatore Central, Bengaluru North, and Chennai South—with CSV, Excel, and PDF exports.',
    badge: 'Live BI',
    pill: 'bg-[#3B6FF5]/12 text-[#3B6FF5] border-[#3B6FF5]/30',
  },
];

const PREVIEW_ROLES = [
  {
    key: 'SUPER_ADMIN',
    label: 'Organization Owner',
    headline: 'Organization & Multi-Branch Governance',
    metrics: [
      { label: 'Active Branches', val: '3 Branches' },
      { label: 'Central Virtual Lines', val: '1 Inbound • 1 Outbound' },
      { label: 'Telephony Status', val: 'Central PBX Ready' },
    ],
  },
  {
    key: 'BRANCH_ADMIN',
    label: 'Branch Head',
    headline: 'Coimbatore Central Operations',
    metrics: [
      { label: 'Branch Teams', val: '4 Active Teams' },
      { label: 'Leads Pipeline', val: '128 Scoped Leads' },
      { label: 'Follow-up SLA', val: '92% On-Time' },
    ],
  },
  {
    key: 'TEAM_LEADER',
    label: 'Team Lead',
    headline: 'Enterprise Outbound Team Supervision',
    metrics: [
      { label: 'Team Members', val: '8 Customer Advisors' },
      { label: 'Calls Today', val: '64 Connected' },
      { label: 'Overdue Alerts', val: '2 Pending Review' },
    ],
  },
  {
    key: 'TELECALLER',
    label: 'Customer Advisor',
    headline: 'Personal Calling Workspace & Callbacks',
    metrics: [
      { label: 'Assigned Queue', val: '18 Active Leads' },
      { label: 'Extension', val: 'Ext 1001 Ready' },
      { label: 'Today Follow-ups', val: '5 Scheduled' },
    ],
  },
];

export const LandingPage: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeScene, setActiveScene] = useState<number>(1);
  const [selectedOutcome, setSelectedOutcome] = useState<string>('Callback Required');
  const [previewRole, setPreviewRole] = useState<string>('SUPER_ADMIN');

  const currentPreview = PREVIEW_ROLES.find((r) => r.key === previewRole) || PREVIEW_ROLES[0];

  return (
    <div className="min-h-screen bg-[#080D18] text-[#F8FAFC]">
      {/* Sticky Navigation */}
      <header className="sticky top-0 z-40 border-b border-white/45 bg-[#C2D0DE]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3.5 sm:px-8">
          <Link to="/" className="shrink-0">
            <BrandLogo tone="dark" />
          </Link>

          <nav className="hidden items-center gap-7 text-[15px] font-semibold text-[#A5B4C8] md:flex">
            <a href="#top" className="transition hover:text-[#F8FAFC]">
              Home
            </a>
            <a href="#workflow" className="transition hover:text-[#F8FAFC]">
              Features
            </a>
            <a href="#analytics-preview" className="transition hover:text-[#F8FAFC]">
              About
            </a>
            <a href="#contact" className="transition hover:text-[#F8FAFC]">
              Contact
            </a>
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <Link to="/login">
              <Button variant="secondary" size="md">
                Log In
              </Button>
            </Link>
            <Link to="/signup">
              <Button size="md" rightIcon={<ArrowRight className="h-4 w-4" />}>
                Sign Up
              </Button>
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="neu-elevated rounded-xl p-2 text-[#F8FAFC] md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-slate-700/60 bg-[#111B2E] px-5 py-4 md:hidden">
            <div className="flex flex-col gap-3 text-base">
              <a href="#top" onClick={() => setMobileMenuOpen(false)} className="py-1.5 font-semibold text-[#A5B4C8]">
                Home
              </a>
              <a href="#workflow" onClick={() => setMobileMenuOpen(false)} className="py-1.5 font-semibold text-[#A5B4C8]">
                Features
              </a>
              <a href="#analytics-preview" onClick={() => setMobileMenuOpen(false)} className="py-1.5 font-semibold text-[#A5B4C8]">
                About
              </a>
              <a href="#contact" onClick={() => setMobileMenuOpen(false)} className="py-1.5 font-semibold text-[#A5B4C8]">
                Contact
              </a>
              <div className="mt-2 grid grid-cols-2 gap-2.5">
                <Link to="/login" onClick={() => setMobileMenuOpen(false)}>
                  <Button variant="secondary" className="w-full">Log In</Button>
                </Link>
                <Link to="/signup" onClick={() => setMobileMenuOpen(false)}>
                  <Button className="w-full">Sign Up</Button>
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section id="top" className="relative overflow-hidden border-b border-slate-700/60 py-16 sm:py-24 lg:py-28 emerald-beam-bg">
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 sm:px-8 lg:grid-cols-12">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-7"
          >
            <div className="neu-elevated inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-[#3B6FF5]">
              <Sparkles className="h-3.5 w-3.5 text-[#0891B2]" /> Enterprise Telecalling ERP & CRM
            </div>

            <h1 className="mt-6 font-display text-5xl font-extrabold leading-[1.03] tracking-tight text-[#F8FAFC] sm:text-6xl lg:text-[4.5rem]">
              Every Conversation.
              <br />
              <span className="bg-gradient-to-r from-[#3B6FF5] via-[#0891B2] to-[#7C6FF6] bg-clip-text text-transparent">
                One Intelligent Workspace.
              </span>
            </h1>

            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-[#A5B4C8] sm:text-xl">
              Manage your branches, connect your teams, organize customer relationships and streamline
              every calling operation from one Neo-Tactile centralized platform.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <Link to="/login">
                <Button size="pill" rightIcon={<ArrowRight className="h-4 w-4" />}>
                  Get Started
                </Button>
              </Link>
              <a href="#workflow">
                <Button variant="secondary" size="pill">
                  Explore Platform
                </Button>
              </a>
            </div>

            <div className="mt-10 grid max-w-xl grid-cols-3 gap-4 border-t border-[#526478]/20 pt-6">
              <div>
                <p className="font-display text-2xl font-bold text-[#F8FAFC] sm:text-3xl">
                  <AnimatedCounter value={6} />
                </p>
                <p className="mt-0.5 text-xs font-medium text-[#A5B4C8] sm:text-sm">Enforced Roles</p>
              </div>
              <div>
                <p className="font-display text-2xl font-bold text-[#3B6FF5] sm:text-3xl">
                  <AnimatedCounter value={3} />
                </p>
                <p className="mt-0.5 text-xs font-medium text-[#A5B4C8] sm:text-sm">Branch Architecture</p>
              </div>
              <div>
                <p className="font-display text-2xl font-bold text-[#0891B2] sm:text-3xl">
                  <AnimatedCounter value={100} suffix="%" />
                </p>
                <p className="mt-0.5 text-xs font-medium text-[#A5B4C8] sm:text-sm">Tenant Isolated</p>
              </div>
            </div>
          </motion.div>

          {/* Right 3D Hero Visual + Charcoal Contrast Call Dock */}
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-4 lg:col-span-5"
          >
            <div className="neu-surface overflow-hidden rounded-3xl p-3">
              <img
                src="/assets/hero-telecaller-3d.jpg"
                alt="IntelliCall 3D Enterprise Telecalling Workspace"
                className="h-64 w-full rounded-2xl object-cover sm:h-72"
              />
            </div>
            <div className="neu-dock rounded-3xl p-5 text-white">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="cyan-glow-ring flex h-11 w-11 items-center justify-center rounded-full bg-[#1E2936] text-[#22D3EE]">
                    <PhoneCall className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">Ms. Priya Sharma • Ext 1001</p>
                    <p className="text-xs text-[#94A3B8]">Coimbatore Central (Illustrative Preview)</p>
                  </div>
                </div>
                <span className="font-mono text-sm font-bold text-[#22D3EE]">01:42</span>
              </div>
              <div className="mt-3">
                <CallWaveform active color="cyan" bars={16} />
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Scroll-Driven 6-Scene Workflow Storytelling */}
      <section id="workflow" className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-28">
        <ScrollReveal>
          <div className="max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#3B6FF5]">
              Animated Workflow Story
            </p>
            <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#F8FAFC] sm:text-4xl lg:text-5xl">
              From Lead Capture to Performance Insights.
            </h2>
            <p className="mt-4 text-base text-[#A5B4C8] sm:text-lg">
              Follow how every customer interaction moves seamlessly through IntelliCall.
            </p>
          </div>
        </ScrollReveal>

        <div className="mt-14 grid gap-10 lg:grid-cols-12 lg:items-start">
          <div className="space-y-4 lg:col-span-5">
            {STORY_SCENES.map((scene) => {
              const isActive = activeScene === scene.id;
              return (
                <motion.button
                  key={scene.id}
                  type="button"
                  onClick={() => setActiveScene(scene.id)}
                  onViewportEnter={() => setActiveScene(scene.id)}
                  viewport={{ amount: 0.55 }}
                  className={`w-full rounded-3xl p-5 text-left transition-all ${
                    isActive
                      ? 'neu-surface ring-2 ring-[#3B6FF5]/45'
                      : 'neu-elevated opacity-80 hover:opacity-100'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#3B6FF5]">
                      {scene.tag}
                    </span>
                    <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${scene.pill}`}>
                      {scene.badge}
                    </span>
                  </div>
                  <h3 className="mt-2 font-display text-xl font-bold text-[#F8FAFC]">{scene.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#A5B4C8]">{scene.description}</p>
                </motion.button>
              );
            })}
          </div>

          <div className="lg:sticky lg:top-24 lg:col-span-7">
            <div className="neu-surface rounded-3xl p-6 sm:p-8">
              <div className="flex items-center justify-between border-b border-[#526478]/15 pb-4">
                <span className="text-xs font-bold uppercase tracking-wider text-[#A5B4C8]">
                  Scene {String(activeScene).padStart(2, '0')} / 06 • Illustrative Preview
                </span>
                <span className="rounded-full bg-[#3B6FF5]/15 px-3 py-1 text-xs font-bold text-[#3B6FF5]">
                  {STORY_SCENES[activeScene - 1]?.badge}
                </span>
              </div>

              {activeScene === 1 && (
                <div className="neu-elevated mt-6 rounded-3xl p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-bold uppercase text-[#3B6FF5]">New Inbound Lead</p>
                      <h4 className="mt-1 font-display text-2xl font-extrabold text-[#F8FAFC]">
                        Ms. Priya Sharma
                      </h4>
                      <p className="mt-1 text-sm text-[#A5B4C8]">+91 98422 10450 • Website Enquiry</p>
                    </div>
                    <GitBranch className="h-6 w-6 text-[#3B6FF5]" />
                  </div>
                  <div className="mt-5 flex flex-wrap gap-2 text-xs font-semibold">
                    <span className="neu-inset rounded-xl px-3.5 py-2 text-[#F8FAFC]">
                      Branch: Coimbatore Central
                    </span>
                    <span className="neu-inset rounded-xl px-3.5 py-2 text-[#0891B2]">
                      Enquiry: Business Software Enquiry
                    </span>
                  </div>
                </div>
              )}

              {activeScene === 2 && (
                <div className="mt-6 grid gap-3 sm:grid-cols-3">
                  <div className="neu-elevated rounded-2xl p-4">
                    <Building2 className="h-5 w-5 text-[#3B6FF5]" />
                    <p className="mt-2 text-xs text-[#A5B4C8]">Branch</p>
                    <p className="font-bold text-[#F8FAFC]">Coimbatore Central</p>
                  </div>
                  <div className="neu-elevated rounded-2xl p-4">
                    <Users className="h-5 w-5 text-[#7C6FF6]" />
                    <p className="mt-2 text-xs text-[#A5B4C8]">Team</p>
                    <p className="font-bold text-[#F8FAFC]">Enterprise Desk</p>
                  </div>
                  <div className="neu-elevated rounded-2xl p-4">
                    <PhoneIncoming className="h-5 w-5 text-[#0891B2]" />
                    <p className="mt-2 text-xs text-[#A5B4C8]">Telecaller</p>
                    <p className="font-bold text-[#F8FAFC]">Mr. Arjun Raj • Ext 1001</p>
                  </div>
                </div>
              )}

              {activeScene === 3 && (
                <div className="neu-dock mt-6 space-y-5 rounded-3xl p-6 text-white">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold uppercase text-[#22D3EE]">Active Call Session</p>
                      <h4 className="mt-1 font-display text-2xl font-extrabold text-white">
                        Ms. Priya Sharma
                      </h4>
                      <p className="text-sm text-[#94A3B8]">+91 98422 10450 • Handled by Mr. Arjun Raj</p>
                    </div>
                    <span className="font-mono text-2xl font-extrabold text-[#22D3EE]">01:42</span>
                  </div>
                  <CallWaveform active color="cyan" bars={16} className="h-14" />
                  <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                    <span>Status: Answered</span>
                    <span>Recording policy: Active</span>
                  </div>
                </div>
              )}

              {activeScene === 4 && (
                <div className="mt-6 space-y-4">
                  <p className="text-sm font-semibold text-[#A5B4C8]">
                    Call ended — select disposition to update lead & schedule callback:
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    {['Interested', 'Not Interested', 'Callback Required', 'Converted'].map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setSelectedOutcome(opt)}
                        className={`rounded-2xl p-4 text-left text-sm font-bold transition ${
                          selectedOutcome === opt
                            ? 'bg-gradient-to-r from-[#3B6FF5] to-[#2563EB] text-white shadow-md'
                            : 'neu-elevated text-[#F8FAFC]'
                        }`}
                      >
                        <CheckCircle2 className={`mb-1.5 h-4 w-4 ${selectedOutcome === opt ? 'text-[#22D3EE]' : 'text-[#3B6FF5]'}`} />
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {activeScene === 5 && (
                <div className="neu-elevated mt-6 rounded-3xl p-5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CalendarClock className="h-5 w-5 text-[#3B6FF5]" />
                      <h4 className="font-display text-lg font-bold text-[#F8FAFC]">Follow-Up Calendar</h4>
                    </div>
                    <span className="rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-700">
                      Scheduled
                    </span>
                  </div>
                  <div className="mt-4 grid grid-cols-7 gap-2 text-center text-xs">
                    {['12', '13', '14', '15', '16', '17', '18'].map((d) => (
                      <div
                        key={d}
                        className={`rounded-xl p-3 font-bold ${
                          d === '15'
                            ? 'bg-[#1F2A37] text-white cyan-glow-ring'
                            : 'neu-inset text-[#A5B4C8]'
                        }`}
                      >
                        <p>{d}</p>
                        {d === '15' && <p className="mt-1 text-xs text-[#22D3EE]">11:00 AM</p>}
                      </div>
                    ))}
                  </div>
                  <p className="mt-4 text-sm font-semibold text-[#F8FAFC]">
                    Ms. Priya Sharma — <span className="text-[#A5B4C8]">Product demo callback at 11:00 AM</span>
                  </p>
                </div>
              )}

              {activeScene === 6 && (
                <div id="analytics-preview" className="mt-6 space-y-4">
                  {[
                    { name: 'Coimbatore Central', rate: 78, calls: '142 calls', bar: 'from-[#3B6FF5] to-[#22D3EE]' },
                    { name: 'Bengaluru North', rate: 64, calls: '118 calls', bar: 'from-[#0891B2] to-[#3B6FF5]' },
                    { name: 'Chennai South', rate: 71, calls: '129 calls', bar: 'from-[#7C6FF6] to-[#3B6FF5]' },
                  ].map((b) => (
                    <div key={b.name} className="neu-elevated rounded-2xl p-4">
                      <div className="flex justify-between text-sm font-bold">
                        <span className="text-[#F8FAFC]">{b.name}</span>
                        <span className="text-[#3B6FF5]">
                          {b.rate}% answered • {b.calls}
                        </span>
                      </div>
                      <div className="neu-inset mt-2.5 h-3 overflow-hidden rounded-full">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${b.rate}%` }}
                          transition={{ duration: 0.6 }}
                          className={`h-full rounded-full bg-gradient-to-r ${b.bar}`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Product Role Showcase */}
      <section id="showcase" className="border-t border-slate-700/60 bg-[#111B2E]/65 py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <ScrollReveal>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#3B6FF5]">
                  Role-Based Workspace Showcase
                </p>
                <h2 className="mt-2 font-display text-3xl font-extrabold text-[#F8FAFC] sm:text-4xl">
                  Dedicated Experience for Every Role.
                </h2>
              </div>
              <div className="neu-dock flex flex-wrap gap-1.5 rounded-2xl p-1.5">
                {PREVIEW_ROLES.map((r) => (
                  <button
                    key={r.key}
                    type="button"
                    onClick={() => setPreviewRole(r.key)}
                    className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                      previewRole === r.key
                        ? 'bg-gradient-to-r from-[#3B6FF5] to-[#22D3EE] text-white'
                        : 'text-[#CBD5E1] hover:text-white'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>
          </ScrollReveal>

          <div className="neu-surface mt-8 grid gap-6 rounded-3xl p-6 sm:p-8 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7">
              <h3 className="font-display text-2xl font-bold text-[#F8FAFC]">{currentPreview.headline}</h3>
              <div className="mt-6 grid gap-4 sm:grid-cols-3">
                {currentPreview.metrics.map((m) => (
                  <div key={m.label} className="neu-elevated rounded-2xl p-5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#A5B4C8]">{m.label}</p>
                    <p className="mt-2 font-display text-2xl font-extrabold text-[#3B6FF5]">{m.val}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="lg:col-span-5">
              <div className="overflow-hidden rounded-2xl border border-white/70 shadow-lg">
                <img
                  src="/assets/branch-network-3d.jpg"
                  alt="Multi-branch enterprise network architecture"
                  className="h-52 w-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section id="contact" className="border-t border-slate-700/60 py-20 text-center">
        <div className="mx-auto max-w-3xl px-5">
          <ScrollReveal>
            <div className="neu-banner rounded-3xl p-10 text-white">
              <ShieldCheck className="mx-auto h-11 w-11 text-[#22D3EE]" />
              <h2 className="mt-4 font-display text-3xl font-extrabold sm:text-4xl">
                Bring Every Branch. Every Team. Every Conversation Together.
              </h2>
              <p className="mt-4 text-base text-[#CBD5E1] sm:text-lg">
                Sign in with your organization account or register your initial Super Admin workspace.
              </p>
              <div className="mt-8 flex flex-wrap justify-center gap-4">
                <Link to="/login">
                  <Button size="pill" rightIcon={<ArrowRight className="h-4 w-4" />}>
                    Log In to Workspace
                  </Button>
                </Link>
                <Link to="/signup">
                  <Button variant="secondary" size="pill" leftIcon={<BarChart3 className="h-4 w-4" />}>
                    Sign Up (Super Admin)
                  </Button>
                </Link>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </section>

      <footer className="border-t border-slate-700/60 py-8 text-center text-sm font-medium text-[#A5B4C8]">
        © {new Date().getFullYear()} IntelliCall AI — Enterprise Multi-Branch CRM & Cloud Telephony
      </footer>
    </div>
  );
};
