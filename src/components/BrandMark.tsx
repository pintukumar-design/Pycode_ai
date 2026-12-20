import {
  Briefcase,
  Code2,
  FileText,
  GraduationCap,
  Image as ImageIcon,
  Languages,
  MessageSquare,
  PenLine,
  TrendingUp,
} from 'lucide-react';

export function BrandLogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="pycode-mark-grad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2563eb" />
          <stop offset="52%" stopColor="#4f46e5" />
          <stop offset="100%" stopColor="#7c3aed" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#pycode-mark-grad)" />
      <path
        d="M21 47V17h13c6 0 10.2 3.8 10.2 9.6S40 36.2 34 36.2h-6.2V47H21zm6.8-16.6h5.8c2.4 0 3.9-1.4 3.9-3.8s-1.5-3.8-3.9-3.8h-5.8v7.6z"
        fill="#ffffff"
      />
      <path
        d="M39 40.5l5.5 3.5L39 47.5"
        stroke="#c4b5fd"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ToolIcon({ name, className = 'w-5 h-5' }: { name: string; className?: string }) {
  switch (name) {
    case 'Code2':
      return <Code2 className={className} />;
    case 'PenLine':
      return <PenLine className={className} />;
    case 'GraduationCap':
      return <GraduationCap className={className} />;
    case 'FileText':
      return <FileText className={className} />;
    case 'Languages':
      return <Languages className={className} />;
    case 'Briefcase':
      return <Briefcase className={className} />;
    case 'TrendingUp':
      return <TrendingUp className={className} />;
    case 'Image':
      return <ImageIcon className={className} />;
    default:
      return <MessageSquare className={className} />;
  }
}
