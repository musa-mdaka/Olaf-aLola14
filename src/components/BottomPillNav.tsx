import { CheckSquare, Home, Images, Mail, MessageCircle, UtensilsCrossed } from 'lucide-react';
import type { AppTab } from '../types/journal';

interface BottomPillNavProps {
  activeTab: AppTab;
  showCookbook: boolean;
  onSelectTab: (tab: AppTab) => void;
}

export function BottomPillNav({
  activeTab,
  showCookbook,
  onSelectTab,
}: BottomPillNavProps) {
  const items: Array<{ id: AppTab; label: string; icon: typeof Home }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'chat', label: 'Chat', icon: MessageCircle },
    { id: 'album', label: 'Album', icon: Images },
    { id: 'bucket', label: 'Bucket', icon: CheckSquare },
    { id: 'letters', label: 'Letters', icon: Mail },
  ];

  if (showCookbook) {
    items.push({ id: 'bbb', label: 'BBB', icon: UtensilsCrossed });
  }

  return (
    <nav
      aria-label="Primary navigation"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 px-1.5 sm:px-2 py-1.5 rounded-full bg-[#FAF7F4]/85 backdrop-blur-xl border border-[#D8CDC3]/80 shadow-[0_12px_36px_rgba(26,21,22,0.16)] flex items-center gap-0.5 sm:gap-1 max-w-[calc(100vw-20px)]"
    >
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectTab(item.id)}
            aria-current={isActive ? 'page' : undefined}
            className={`min-h-[40px] px-2.5 sm:px-3.5 rounded-full inline-flex items-center gap-1.5 text-xs font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              isActive
                ? 'bg-[#1A1516] text-[#FAF7F4] shadow-sm'
                : 'text-[#5C4A4E] hover:text-[#1A1516] hover:bg-[#1A1516]/5'
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
