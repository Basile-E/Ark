// Ascendara pages/Settings.jsx
import {Check} from 'lucide-react';
const getThemeColors = themeId => {
  const themeMap = {
    light: {
      bg: "bg-white",
      primary: "bg-blue-500",
      secondary: "bg-slate-100",
      text: "text-slate-900",
    },
    dark: {
      bg: "bg-slate-900",
      primary: "bg-blue-500",
      secondary: "bg-slate-800",
      text: "text-slate-100",
    },
    blue: {
      bg: "bg-blue-50",
      primary: "bg-blue-600",
      secondary: "bg-blue-100",
      text: "text-blue-900",
    },
    purple: {
      bg: "bg-purple-50",
      primary: "bg-purple-500",
      secondary: "bg-purple-100",
      text: "text-purple-900",
    },
    emerald: {
      bg: "bg-emerald-50",
      primary: "bg-emerald-500",
      secondary: "bg-emerald-100",
      text: "text-emerald-900",
    },
    rose: {
      bg: "bg-rose-50",
      primary: "bg-rose-500",
      secondary: "bg-rose-100",
      text: "text-rose-900",
    },
    cyberpunk: {
      bg: "bg-gray-900",
      primary: "bg-pink-500",
      secondary: "bg-gray-800",
      text: "text-pink-500",
    },
    sunset: {
      bg: "bg-slate-800",
      primary: "bg-orange-500",
      secondary: "bg-slate-700",
      text: "text-orange-400",
    },
    forest: {
      bg: "bg-[#141E1B]",
      primary: "bg-green-500",
      secondary: "bg-[#1C2623]",
      text: "text-green-300",
    },
    midnight: {
      bg: "bg-[#020617]",
      primary: "bg-indigo-400",
      secondary: "bg-slate-800",
      text: "text-indigo-200",
    },
    lagoon: {
      bg: "bg-[#ECFAFA]",
      primary: "bg-[#0D7480]",
      secondary: "bg-[#CFF2F3]",
      text: "text-[#0E3E46]",
    },
    coral: {
      bg: "bg-[#FFF1EC]",
      primary: "bg-[#CC402C]",
      secondary: "bg-[#FDE2D8]",
      text: "text-[#5C1C14]",
    },
    "royal-pearl": {
      bg: "bg-[#F7F6FB]",
      primary: "bg-[#37228C]",
      secondary: "bg-[#ECE9F6]",
      text: "text-[#1E1646]",
    },
    "royal-night": {
      bg: "bg-[#120E26]",
      primary: "bg-[#E8BA52]",
      secondary: "bg-[#1C1638]",
      text: "text-[#F5ECD4]",
    },
    amber: {
      bg: "bg-amber-50",
      primary: "bg-amber-600",
      secondary: "bg-amber-100",
      text: "text-amber-900",
    },
    aurora: {
      bg: "bg-[#081218]",
      primary: "bg-[#2DD4BF]",
      secondary: "bg-[#0E1C24]",
      text: "text-[#DCFCF6]",
    },
    ocean: {
      bg: "bg-slate-900",
      primary: "bg-cyan-400",
      secondary: "bg-slate-800",
      text: "text-cyan-100",
    },
    crimson: {
      bg: "bg-[#160A0E]",
      primary: "bg-[#F85252]",
      secondary: "bg-[#241016]",
      text: "text-[#FEE2E2]",
    },
  };

  return themeMap[themeId] || themeMap.light;
};
export default function ThemeButton({ theme, currentTheme, onSelect, t }) {
  const colors = getThemeColors(theme.id);
  const isActive = currentTheme === theme.id;

  return (
    <button
      type="button" data-choice={theme.id} aria-pressed={isActive}
      onClick={() => onSelect(theme.id)}
      className="group text-left outline-none"
    >
      <div
        className={`aspect-[16/10] rounded-xl p-2.5 transition-all ${colors.bg} ${
          isActive
            ? "ring-2 ring-primary ring-offset-2 ring-offset-background"
            : "ring-1 ring-border group-hover:ring-primary/50 group-focus-visible:ring-primary"
        }`}
      >
        <div className={`h-full rounded-lg p-2 shadow-sm ${colors.secondary}`}>
          <div className={`h-2 w-3/5 rounded-full opacity-80 ${colors.primary}`} />
          <div
            className={`mt-1.5 h-1.5 w-2/5 rounded-full opacity-40 ${colors.primary}`}
          />
          <div className={`mt-3 h-4 rounded-md opacity-60 ${colors.bg}`} />
        </div>
      </div>
      <div className="mt-2 flex items-center gap-1.5">
        <span className={`h-2 w-2 shrink-0 rounded-full ${colors.primary}`} />
        <span className="truncate text-sm font-medium text-foreground">{theme.name}</span>
        {isActive && <Check className="ml-auto h-3.5 w-3.5 shrink-0 text-primary" />}
      </div>
    </button>
  );
}
