import { useMemo, useState } from 'react';
import { ArrowUpRight, Search } from 'lucide-react';
import { TOOL_CATEGORIES } from '../lib/toolsCatalog';
import type { ToolCategory, ToolDefinition } from '../lib/types';
import { ToolIcon } from './BrandMark';

export function ToolsHub({
  tools,
  imageGenConfigured,
  onSelectTool,
}: {
  tools: ToolDefinition[];
  imageGenConfigured: boolean;
  onSelectTool: (tool: ToolDefinition) => void;
}) {
  const [category, setCategory] = useState<ToolCategory | 'all'>('all');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tools.filter((tool) => {
      if (category !== 'all' && tool.category !== category) return false;
      if (!q) return true;
      return (
        tool.title.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q) ||
        tool.category.toLowerCase().includes(q)
      );
    });
  }, [category, search, tools]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            AI Tools Dashboard
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Choose a focused assistant for writing, engineering, learning, documents, or business strategy.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tools..."
            aria-label="Search AI tools"
            className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-10 pr-4 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </div>

      {/* Interactive Category Segmented Filter */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {TOOL_CATEGORIES.map((cat) => {
          const active = category === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 min-h-[40px] transition ${
                active
                  ? 'pycode-gradient text-white'
                  : 'bg-slate-200/70 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 py-14 px-6 text-center space-y-2">
          <p className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            No matching tools found
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Try clearing your search query or switching categories.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((tool) => {
            const unconfiguredImage = Boolean(tool.requiresImageService && !imageGenConfigured);
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => onSelectTool(tool)}
                className="group text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5 hover:border-indigo-500/60 transition flex flex-col justify-between gap-4 min-h-[168px]"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                      <ToolIcon name={tool.iconName} className="w-5 h-5" />
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-500 transition shrink-0" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                      {tool.title}
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {tool.description}
                    </p>
                  </div>
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                  <span className="capitalize">{tool.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{unconfiguredImage ? 'Setup required' : 'Ready'}</span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
