import { cn } from 'shared/lib';

interface TabsProps {
  tabs: { id: string; label: string }[];
  activeTab: string;
  onChange: (id: string) => void;
  className?: string;
}

export const Tabs = ({ tabs, activeTab, onChange, className }: TabsProps) => {
  return (
    <div
      className={cn(
        'scrollbar-hide flex w-full space-x-1 overflow-x-auto rounded-xl border border-slate-800 bg-slate-900 p-1',
        className,
      )}
    >
      {tabs.map((tab) => (
        <button
          key={tab.id}
          onClick={() => onChange(tab.id)}
          className={cn(
            'shrink-0 rounded-lg px-3 py-2 text-sm leading-5 font-medium whitespace-nowrap transition-colors',
            activeTab === tab.id
              ? 'bg-slate-800 text-slate-100 shadow'
              : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200',
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
};
