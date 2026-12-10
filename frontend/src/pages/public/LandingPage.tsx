import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Bell,
  Brain,
  Building2,
  CalendarClock,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  GitBranch,
  Headphones,
  Layers,
  Menu,
  PhoneCall,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
  X,
} from 'lucide-react';
import { BrandLogo } from '../../components/common/BrandLogo';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';

const previewBars = [42, 58, 51, 76, 68, 88, 94];

const features = [
  {
    icon: Building2,
    title: 'Organization & Branch Management',
    description:
      'Isolate multi-tenant data cleanly across organizations, branches, timezones, and operating hours.',
  },
  {
    icon: Users,
    title: 'Employee & Team Management',
    description:
      'Configure pods, team leaders, capacity caps, work availability, and role permissions.',
  },
  {
    icon: Layers,
    title: 'Customer Relationship Management',
    description:
      'Centralized customer records with normalized phone deduplication, CSV import/export, and timelines.',
  },
  {
    icon: GitBranch,
    title: 'Lead Management & Smart Assignment',
    description:
      'Explainable rule-based routing by active workload, availability, skills, language, and round-robin.',
  },
  {
    icon: PhoneCall,
    title: 'Cloud Telephony & Call Tracking',
    description:
      'Provider-independent outbound/inbound call tracking with verified webhooks and Exotel readiness.',
  },
  {
    icon: CalendarClock,
    title: 'Follow-up & Task Management',
    description:
      'Automated follow-up scheduling from call outcomes, rescheduling, overdue alerts, and team escalations.',
  },
  {
    icon: Brain,
    title: 'AI Conversation Intelligence',
    description:
      'Structured call analysis pipeline for transcripts, summaries, customer intent, objections, and sentiment.',
  },
  {
    icon: Database,
    title: 'Smart Customer Memory',
    description:
      'Surface pre-call briefs with previous objections, commitments, and preferences before dialing.',
  },
  {
    icon: BarChart3,
    title: 'Employee Performance Analytics',
    description:
      'Deterministic conversion rates, talk time, completed calls, and follow-up discipline by scope.',
  },
  {
    icon: FileSpreadsheet,
    title: 'Reports & Business Intelligence',
    description:
      'Branch comparison, team productivity, and formula-injection-safe CSV exports powered by MongoDB.',
  },
  {
    icon: Bell,
    title: 'Notifications & Audit Logs',
    description:
      'In-app operational alerts and immutable, credential-redacted security audit trails.',
  },
];

const steps = [
  {
    step: '01',
    title: 'Set up your organization & teams',
    description:
      'Configure your organization limits, branches, working hours, teams, and role-scoped employees.',
  },
  {
    step: '02',
    title: 'Add customers & distribute leads',
    description:
      'Import CSV batches safely, detect duplicates, and balance lead ownership across eligible telecallers.',
  },
  {
    step: '03',
    title: 'Connect & track conversations',
    description:
      'Review Smart Customer Memory pre-call briefs, log outcomes, schedule callbacks, and track recordings.',
  },
  {
    step: '04',
    title: 'Analyze performance & scale results',
    description:
      'Monitor real conversion rates, branch benchmarks, follow-up SLA adherence, and audit governance.',
  },
];

const roleCards = [
  {
    role: 'Super Administrators',
    focus: 'Full Organization Control',
    points: [
      'Create organizations, branches, and branch managers',
      'Monitor company-wide BI reports & CSV exports',
      'Inspect immutable security audit trails',
    ],
  },
  {
    role: 'Branch Managers',
    focus: 'Regional Execution',
    points: [
      'Manage branch employees, teams, and operating hours',
      'Balance lead capacity across branch telecallers',
      'Compare team conversion & follow-up performance',
    ],
  },
  {
    role: 'Team Leaders',
    focus: 'Team Coaching & SLA',
    points: [
      'Track pod-scoped telecallers, leads, and call logs',
      'Escalate overdue follow-ups and rebalance queues',
      'Review conversation insights and task deadlines',
    ],
  },
  {
    role: 'Telecallers',
    focus: 'High-Velocity Calling',
    points: [
      'Dial assigned leads with pre-call customer memory',
      'Record structured outcomes and next follow-ups',
      'Monitor personal talk time & conversion targets',
    ],
  },
  {
    role: 'Employees',
    focus: 'Coordinated Delivery',
    points: [
      'Manage assigned operational tasks and comments',
      'Stay updated via real-time in-app notifications',
      'Update personal availability and profile security',
    ],
  },
];

export const LandingPage: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { label: 'Product', href: '#product' },
    { label: 'Features', href: '#features' },
    { label: 'Solutions', href: '#solutions' },
    { label: 'How It Works', href: '#how-it-works' },
    { label: 'Contact', href: '#contact' },
  ];

  return (
    <div className="min-h-screen bg-[#050807] text-[#F5F8F6]">
      {/* Navigation */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#050807]/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="shrink-0">
            <BrandLogo />
          </Link>

          <nav className="hidden items-center gap-7 text-sm text-[#9BAAA2] md:flex">
            {navLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="transition-colors hover:text-[#20E58B]"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <Link to="/login">
              <Button variant="ghost" size="sm">
                Sign In
              </Button>
            </Link>
            <Link to="/register">
              <Button size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
                Get Started
              </Button>
            </Link>
          </div>

          <button
            type="button"
            className="rounded-lg p-2 text-[#9BAAA2] hover:bg-white/5 hover:text-[#F5F8F6] md:hidden"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-white/[0.08] bg-[#0B100E] px-4 py-4 md:hidden">
            <div className="flex flex-col space-y-3 text-sm">
              {navLinks.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg px-2 py-1.5 text-[#9BAAA2] hover:bg-white/5 hover:text-[#20E58B]"
                >
                  {item.label}
                </a>
              ))}
              <div className="flex gap-2.5 pt-2">
                <Link to="/login" className="flex-1">
                  <Button variant="secondary" className="w-full">
                    Sign In
                  </Button>
                </Link>
                <Link to="/register" className="flex-1">
                  <Button className="w-full">Get Started</Button>
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section id="product" className="relative overflow-hidden border-b border-white/[0.06] emerald-beam-bg">
        <div className="pointer-events-none absolute -top-24 left-1/3 h-96 w-96 animate-pulse-slow rounded-full bg-[#00C878]/15 blur-3xl" />
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-24">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#00C878]/30 bg-[#00C878]/10 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#20E58B]">
              <Sparkles className="h-3.5 w-3.5" />
              Intelligent Telecalling Platform
            </div>

            <h1 className="mt-6 font-display text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.4rem]">
              Every Conversation.{' '}
              <span className="text-[#20E58B]">Every Customer.</span>{' '}
              One Intelligent Platform.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#9BAAA2] sm:text-lg">
              Manage leads, empower telecalling teams, automate follow-ups and transform customer
              conversations into actionable intelligence with IntelliCall AI.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link to="/register">
                <Button size="lg" className="px-7">
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <a href="#features">
                <Button variant="outline" size="lg">
                  Explore Platform
                </Button>
              </a>
            </div>

            <p className="mt-6 text-xs text-[#9BAAA2]">
              Role-scoped multi-tenant architecture built for Super Admins, Branch Managers, Team
              Leaders, and Telecallers.
            </p>
          </div>

          {/* Right Product Preview Mockup */}
          <div className="lg:col-span-6">
            <div className="glass-card rounded-3xl p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between border-b border-white/[0.08] pb-3.5">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#20E58B]" />
                  <span className="text-xs font-semibold text-[#F5F8F6]">
                    Operations Command Center
                  </span>
                </div>
                <Badge variant="neutral">PREVIEW MOCKUP</Badge>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: 'Total Leads', value: '1,284', delta: 'Multi-branch' },
                  { label: 'Active Calls', value: '18', delta: '24 telecallers' },
                  { label: 'Follow-ups Due', value: '42', delta: '94% SLA' },
                  { label: 'Team Conversion', value: '24.6%', delta: '+3.1% MoM' },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="rounded-xl border border-white/[0.08] bg-[#0B100E]/85 p-3"
                  >
                    <p className="text-[11px] text-[#9BAAA2]">{metric.label}</p>
                    <p className="mt-1 font-display text-lg font-bold text-[#F5F8F6]">
                      {metric.value}
                    </p>
                    <p className="text-[10px] text-[#20E58B]">{metric.delta}</p>
                  </div>
                ))}
              </div>

              {/* Preview Chart */}
              <div className="mt-4 rounded-xl border border-white/[0.08] bg-[#0B100E]/85 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-medium text-[#9BAAA2]">
                    Weekly Connected Calls Trend (Sample Preview)
                  </span>
                  <span className="text-xs font-semibold text-[#20E58B]">+18.4%</span>
                </div>
                <div className="flex h-24 items-end gap-2">
                  {previewBars.map((h, i) => (
                    <div key={i} className="flex flex-1 flex-col items-center gap-1">
                      <div
                        className="w-full rounded-t-md bg-gradient-to-t from-[#00C878]/40 to-[#20E58B]"
                        style={{ height: `${h}%` }}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Recent Activity */}
              <div className="mt-4 space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9BAAA2]">
                  Recent Call Activity (Preview)
                </p>
                {[
                  {
                    customer: 'FinScale Technologies',
                    outcome: 'INTERESTED',
                    agent: 'Bengaluru HQ • Priya N.',
                    duration: '04:12',
                  },
                  {
                    customer: 'MedCore Diagnostics',
                    outcome: 'CALLBACK_REQUESTED',
                    agent: 'Mumbai Hub • Rohan K.',
                    duration: '02:45',
                  },
                ].map((row) => (
                  <div
                    key={row.customer}
                    className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#101714]/80 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-medium text-[#F5F8F6]">{row.customer}</p>
                      <p className="text-[11px] text-[#9BAAA2]">{row.agent}</p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Badge variant="emerald">{row.outcome}</Badge>
                      <span className="font-mono text-[#9BAAA2]">{row.duration}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Value Strip */}
      <section className="border-b border-white/[0.06] bg-[#0B100E]">
        <div className="mx-auto grid max-w-7xl gap-4 px-4 py-8 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
          {[
            { icon: Database, label: 'Unified Customer Management' },
            { icon: Target, label: 'Intelligent Lead Distribution' },
            { icon: Brain, label: 'Conversation Intelligence' },
            { icon: Activity, label: 'Team Performance Analytics' },
          ].map((item) => (
            <div
              key={item.label}
              className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-[#101714] px-4 py-3.5"
            >
              <item.icon className="h-5 w-5 shrink-0 text-[#20E58B]" />
              <span className="text-sm font-medium text-[#F5F8F6]">{item.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Problem & Solution */}
      <section id="solutions" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <Badge variant="emerald">ENTERPRISE CLARITY</Badge>
          <h2 className="mt-4 font-display text-3xl font-bold tracking-tight sm:text-4xl">
            Everything your telecalling operation needs.{' '}
            <span className="text-[#20E58B]">In one place.</span>
          </h2>
          <p className="mt-3 text-sm text-[#9BAAA2] sm:text-base">
            Replace fragmented spreadsheets, disconnected dialers, and blind reporting with one
            tenant-isolated platform.
          </p>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-rose-500/20 bg-[#101714] p-6">
            <h3 className="font-display text-base font-semibold text-rose-300">
              Operational Bottlenecks Today
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-[#9BAAA2]">
              {[
                'Disorganized customer information scattered across sheets and personal notes',
                'Untracked follow-ups leading to missed callbacks and leaked pipeline revenue',
                'Uneven lead distribution overloading active callers while others sit idle',
                'Limited visibility across multi-branch teams and isolated pods',
                'Difficult call performance analysis mixed with unverified status updates',
              ].map((problem) => (
                <li key={problem} className="flex items-start gap-2.5">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-400" />
                  <span>{problem}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-[#00C878]/30 bg-gradient-to-br from-[#101714] to-[#0D1E17] p-6">
            <h3 className="font-display text-base font-semibold text-[#20E58B]">
              How IntelliCall AI Solves It
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-[#F5F8F6]">
              {[
                'Centralized CRM with duplicate phone detection and Smart Customer Memory',
                'Automatic follow-up creation on callback outcomes with overdue escalations',
                'Atomic, explainable lead assignment factoring workload, skills, and branch hours',
                'Strict organization, branch, and team isolation enforced on every API call',
                'Real operational BI metrics separated cleanly from simulated test calls',
              ].map((solution) => (
                <li key={solution} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#20E58B]" />
                  <span>{solution}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Feature Showcase */}
      <section id="features" className="border-y border-white/[0.06] bg-[#0B100E] py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <Badge variant="emerald">PLATFORM CAPABILITIES</Badge>
            <h2 className="mt-4 font-display text-3xl font-bold tracking-tight sm:text-4xl">
              Built for end-to-end telecalling governance
            </h2>
            <p className="mt-2 text-sm text-[#9BAAA2]">
              Eleven integrated modules working over a single source of truth.
            </p>
          </div>

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feat) => (
              <div
                key={feat.title}
                className="group rounded-2xl border border-white/[0.08] bg-[#101714] p-6 transition-all hover:border-[#00C878]/40 hover:bg-[#151E19]"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#00C878]/25 bg-[#00C878]/10 text-[#20E58B] transition-transform group-hover:scale-105">
                  <feat.icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-display text-base font-semibold text-[#F5F8F6]">
                  {feat.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#9BAAA2]">{feat.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="text-center">
          <Badge variant="emerald">WORKFLOW</Badge>
          <h2 className="mt-4 font-display text-3xl font-bold tracking-tight sm:text-4xl">
            From setup to measurable growth in four steps
          </h2>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s) => (
            <div
              key={s.step}
              className="rounded-2xl border border-white/[0.08] bg-[#101714] p-6"
            >
              <span className="font-mono text-xs font-semibold text-[#20E58B]">STEP {s.step}</span>
              <h3 className="mt-3 font-display text-base font-semibold text-[#F5F8F6]">
                {s.title}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#9BAAA2]">{s.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Role-Based Value */}
      <section className="border-t border-white/[0.06] bg-[#0B100E] py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <Badge variant="emerald">ROLE-BASED WORKSPACE</Badge>
            <h2 className="mt-4 font-display text-3xl font-bold tracking-tight sm:text-4xl">
              Tailored views for every operational tier
            </h2>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {roleCards.map((card) => (
              <div
                key={card.role}
                className="rounded-2xl border border-white/[0.08] bg-[#101714] p-6"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-bold text-[#F5F8F6]">{card.role}</h3>
                  <ShieldCheck className="h-4 w-4 text-[#20E58B]" />
                </div>
                <p className="mt-1 text-xs font-medium text-[#20E58B]">{card.focus}</p>
                <ul className="mt-4 space-y-2 text-xs text-[#9BAAA2]">
                  {card.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#00C878]" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section id="contact" className="relative overflow-hidden py-20 emerald-beam-bg">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
          <Headphones className="mx-auto mb-4 h-10 w-10 text-[#20E58B]" />
          <h2 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            Make every customer conversation count.
          </h2>
          <p className="mt-3 text-base text-[#9BAAA2]">
            Bring your teams, customers, calls and intelligence together.
          </p>
          <div className="mt-8 flex justify-center gap-4">
            <Link to="/register">
              <Button size="lg" className="px-8">
                Get Started
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link to="/login">
              <Button variant="secondary" size="lg">
                Sign In to Workspace
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/[0.08] bg-[#050807] py-12">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
          <div className="lg:col-span-2">
            <BrandLogo />
            <p className="mt-3 max-w-md text-xs leading-relaxed text-[#9BAAA2]">
              IntelliCall AI — Every Conversation. One Intelligent Workspace. Transform every
              customer conversation into measurable business growth.
            </p>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#F5F8F6]">
              Platform
            </h4>
            <ul className="mt-3 space-y-2 text-xs text-[#9BAAA2]">
              <li><a href="#product" className="hover:text-[#20E58B]">Product</a></li>
              <li><a href="#features" className="hover:text-[#20E58B]">Features</a></li>
              <li><a href="#how-it-works" className="hover:text-[#20E58B]">How It Works</a></li>
            </ul>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#F5F8F6]">
              Access
            </h4>
            <ul className="mt-3 space-y-2 text-xs text-[#9BAAA2]">
              <li><Link to="/login" className="hover:text-[#20E58B]">Sign In</Link></li>
              <li><Link to="/register" className="hover:text-[#20E58B]">Create Account</Link></li>
              <li><Link to="/forgot-password" className="hover:text-[#20E58B]">Reset Password</Link></li>
            </ul>
          </div>
        </div>
        <div className="mx-auto mt-10 max-w-7xl border-t border-white/[0.06] px-4 pt-6 text-xs text-[#9BAAA2] sm:px-6 lg:px-8">
          © {new Date().getFullYear()} IntelliCall AI. Enterprise Telecalling ERP & CRM Platform.
        </div>
      </footer>
    </div>
  );
};
