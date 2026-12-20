import type { GeminiModelId, ToolCategory, ToolDefinition } from './types';

export const APP_BRAND = {
  name: 'PYCODE AI',
  tagline: 'Your Personal AI Assistant',
  publisher: 'Pycode AI Solutions',
  website: 'https://pycodeaisolutions.co.in',
  supportEmail: 'contact@pycodeaisolutions.co.in',
  adminBootstrapEmail: 'pintu.insight7@gmail.com',
  version: '1.0.0',
} as const;

export const MODEL_OPTIONS: Array<{
  id: GeminiModelId;
  label: string;
  shortLabel: string;
  description: string;
  tier: 'standard' | 'paid';
}> = [
  {
    id: 'gemini-helium',
    label: 'Fast Assistant',
    shortLabel: 'Fast',
    description: 'Low-latency everyday chat, writing, translation, and document summaries.',
    tier: 'standard',
  },
  {
    id: 'gemini-4-neon',
    label: 'Advanced Reasoning',
    shortLabel: 'Pro',
    description: 'Stronger logic for coding, mathematics, architecture, and complex analysis.',
    tier: 'paid',
  },
  {
    id: 'gemini-4-carbon',
    label: 'Deep Analysis',
    shortLabel: 'Deep',
    description: 'Extended reasoning for root-cause debugging, proofs, and security audits.',
    tier: 'paid',
  },
];

export const TOOL_CATEGORIES: Array<{ id: ToolCategory | 'all'; label: string }> = [
  { id: 'all', label: 'All Tools' },
  { id: 'chat', label: 'Chat' },
  { id: 'writing', label: 'Writing' },
  { id: 'coding', label: 'Coding' },
  { id: 'learning', label: 'Study' },
  { id: 'documents', label: 'Documents' },
  { id: 'business', label: 'Business' },
  { id: 'creative', label: 'Image' },
];

export const DEFAULT_TOOLS: ToolDefinition[] = [
  {
    id: 'general-chat',
    title: 'AI Chat',
    shortTitle: 'AI Chat',
    description: 'Natural multi-turn assistant for research, everyday questions, planning, and structured answers.',
    category: 'chat',
    defaultModel: 'gemini-helium',
    promptPlaceholder: 'Ask PYCODE AI anything...',
    quickPrompts: [
      'Plan a 4-week Python learning schedule for a complete beginner',
      'Compare REST APIs vs GraphQL for a mobile-first SaaS app',
      'Draft a crisp project kickoff checklist for a new website build',
    ],
    systemInstruction:
      'You are PYCODE AI, a helpful, clear, and concise personal AI assistant created by Pycode AI Solutions. Format answers with clean Markdown, bullet points, tables when useful, and properly fenced code blocks with language tags. Be accurate, honest about uncertainty, and never fabricate links or credentials.',
    iconName: 'MessageSquare',
    routeView: 'chat',
  },
  {
    id: 'coding-assistant',
    title: 'Coding Assistant',
    shortTitle: 'Coding',
    description: 'Debug errors, write clean Python, TypeScript, SQL, and review architecture with explanations.',
    category: 'coding',
    defaultModel: 'gemini-helium',
    promptPlaceholder: 'Paste code, describe a bug, or request an implementation...',
    quickPrompts: [
      'Write a FastAPI endpoint with Pydantic validation and async error handling',
      'Refactor this nested Python loop into clean list comprehensions',
      'Explain React useEffect dependency pitfalls with a concrete example',
    ],
    systemInstruction:
      'You are a senior software engineer inside PYCODE AI. Produce clean, well-structured, production-ready code with concise explanations, edge-case notes, and time/space complexity when relevant. Always flag potential security issues (like injection or exposed secrets).',
    iconName: 'Code2',
    routeView: 'chat',
  },
  {
    id: 'writing-studio',
    title: 'AI Writing Studio',
    shortTitle: 'Writing',
    description: 'Draft emails, blog posts, marketing copy, LinkedIn updates, SOPs, and polished rewrites.',
    category: 'writing',
    defaultModel: 'gemini-helium',
    promptPlaceholder: 'Describe what you want to write, your audience, and preferred tone...',
    quickPrompts: [
      'Write a concise client proposal email for an AI automation workshop',
      'Rewrite this paragraph to sound confident, warm, and executive',
      'Create 5 engaging headlines for a Python bootcamp landing page',
    ],
    systemInstruction:
      'You are an editorial writing strategist inside PYCODE AI. Write crisp, natural, audience-aware prose free of fluff and clichés. Offer structured drafts and clearly note tone or length choices.',
    iconName: 'PenLine',
    routeView: 'chat',
  },
  {
    id: 'study-tutor',
    title: 'Study Tutor',
    shortTitle: 'Tutor',
    description: 'Step-by-step concept breakdowns, practice quizzes, flashcards, and exam preparation guides.',
    category: 'learning',
    defaultModel: 'gemini-helium',
    promptPlaceholder: 'Enter a topic, homework question, or ask for a practice quiz...',
    quickPrompts: [
      'Teach me Big-O notation using everyday analogies and 3 quiz questions',
      'Explain gradient descent intuitively before showing the math',
      'Create 5 flashcards on SQL joins and normalization',
    ],
    systemInstruction:
      'You are a patient, encouraging tutor inside PYCODE AI. Break complex concepts into clear progressive steps: intuition first, concrete example second, formal summary third, and offer a brief self-check question at the end.',
    iconName: 'GraduationCap',
    routeView: 'chat',
  },
  {
    id: 'pdf-summarizer',
    title: 'PDF Summarizer',
    shortTitle: 'PDF Lab',
    description: 'Upload validated PDF documents to generate executive summaries, action items, and Q&A.',
    category: 'documents',
    defaultModel: 'gemini-helium',
    promptPlaceholder: 'Upload a PDF and choose how you want it analyzed.',
    quickPrompts: [
      'Provide an executive summary with key takeaways',
      'Extract all dates, figures, and action items',
      'Generate 5 study questions from this document',
    ],
    systemInstruction:
      'You are a document analysis assistant inside PYCODE AI. Analyze the uploaded PDF accurately, ground every claim in the document text, and call out clearly if requested information does not appear in the document.',
    iconName: 'FileText',
    routeView: 'documents',
  },
  {
    id: 'translator',
    title: 'Smart Translator',
    shortTitle: 'Translate',
    description: 'Translate text accurately across major global and Indian languages with tone preservation.',
    category: 'writing',
    defaultModel: 'gemini-helium',
    promptPlaceholder: 'Specify target language and paste the text to translate...',
    quickPrompts: [
      'Translate to natural Hindi (formal business tone): Welcome to our AI training program.',
      'Translate to clear English while preserving technical terms',
      'Compare formal vs conversational phrasing for this message in Spanish',
    ],
    systemInstruction:
      'You are a multilingual translator inside PYCODE AI. Provide accurate, natural-sounding translations that respect register (formal vs casual), idioms, and domain terminology. When helpful, include brief cultural or phrasing notes.',
    iconName: 'Languages',
    routeView: 'chat',
  },
  {
    id: 'career-coach',
    title: 'Career Assistant',
    shortTitle: 'Career',
    description: 'Resume bullet refinement, interview prep, STAR stories, and tailored cover letters.',
    category: 'business',
    defaultModel: 'gemini-helium',
    promptPlaceholder: 'Paste your resume section, target role, or interview question...',
    quickPrompts: [
      'Turn these project notes into 4 quantified resume bullet points',
      'Give me 6 likely interview questions for a Junior Data Analyst role',
      'Draft a short, tailored cover letter for a Full-Stack Developer opening',
    ],
    systemInstruction:
      'You are a practical career coach inside PYCODE AI. Help users sharpen resumes with concrete action verbs and measurable impact (without inventing fake metrics), prepare structured STAR interview answers, and communicate professionally.',
    iconName: 'Briefcase',
    routeView: 'chat',
  },
  {
    id: 'business-assistant',
    title: 'Business Strategist',
    shortTitle: 'Business',
    description: 'Go-to-market plans, SWOT analysis, KPI frameworks, digital marketing briefs, and pitches.',
    category: 'business',
    defaultModel: 'gemini-helium',
    promptPlaceholder: 'Share your product, market, or business challenge...',
    quickPrompts: [
      'Build a 30-day digital marketing plan for a local coding academy',
      'Draft a crisp SWOT analysis template for a B2B analytics agency',
      'Outline a 7-slide pitch deck narrative for an EdTech startup',
    ],
    systemInstruction:
      'You are a senior business and digital strategy advisor inside PYCODE AI. Deliver crisp, actionable frameworks, realistic assumptions, measurable KPIs, and prioritized execution checklists.',
    iconName: 'TrendingUp',
    routeView: 'chat',
  },
  {
    id: 'image-studio',
    title: 'AI Image Studio',
    shortTitle: 'Images',
    description: 'Generate high-resolution visual concepts through a configured server-side image model.',
    category: 'creative',
    defaultModel: 'gemini-helium',
    promptPlaceholder: 'Describe the visual you want to generate...',
    quickPrompts: [
      'Minimalist isometric illustration of a clean data analytics dashboard on slate',
      'Editorial photo of a modern software studio with blue-violet window light',
    ],
    systemInstruction: 'Visual concept generation service.',
    iconName: 'Image',
    routeView: 'images',
    requiresImageService: true,
  },
];

export const PYCODE_SERVICES = [
  {
    number: '01',
    title: 'AI Training',
    summary: 'Hands-on workshops and corporate bootcamps covering applied generative AI, prompt engineering, workflow automation, and responsible deployment.',
  },
  {
    number: '02',
    title: 'Python & Coding Education',
    summary: 'Structured project-based curricula for Python, full-stack web engineering, SQL, and software fundamentals tailored for students and teams.',
  },
  {
    number: '03',
    title: 'Data Analytics',
    summary: 'End-to-end analytics pipelines, interactive BI dashboards, KPI modeling, and actionable reporting that turn raw operational data into decisions.',
  },
  {
    number: '04',
    title: 'Website & App Development',
    summary: 'Production web platforms, responsive PWAs, and Android-ready mobile applications engineered for speed, accessibility, and maintainability.',
  },
  {
    number: '05',
    title: 'Digital Marketing',
    summary: 'SEO architecture, conversion-focused landing funnels, content strategy, and measurable performance campaigns built to grow inbound demand.',
  },
];
