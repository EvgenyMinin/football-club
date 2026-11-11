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
        'flex space-x-1 rounded-xl border border-slate-800 bg-slate-900 p-1',
        className,
      )}
    >
      {tabs.map((tab) => (
        <button
          key={tab.id}
          onClick={() => onChange(tab.id)}
          className={cn(
            'w-full rounded-lg py-2.5 text-sm leading-5 font-medium transition-colors',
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
