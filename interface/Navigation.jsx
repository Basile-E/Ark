// Ascendara Navigation.jsx (MIT), with Ark routes and scroll container.
import {memo,useEffect,useState} from 'react';
import {AnimatePresence,motion} from 'framer-motion';
import {Home,Search,Library,Settings2,ChevronRight,ServerIcon,CircleArrowDown,Monitor,Gamepad2,Code} from 'lucide-react';
import {
  NAVIGATION_EDGE_PADDING_PX,
  NAVIGATION_COMPACT_ITEM_HEIGHT_PX,
  NAVIGATION_COMPACT_SEPARATOR_HEIGHT_PX,
  NAVIGATION_COMPACT_PADDING_Y_PX,
  NAVIGATION_EXPANDED_ITEM_HEIGHT_PX,
  NAVIGATION_EXPANDED_SEPARATOR_HEIGHT_PX,
  NAVIGATION_EXPANDED_PADDING_Y_PX,
} from "@/lib/navigationGeometry";

// A dock item collapses to no width, and the negative margin cancels the dock's
// 8px gap, so its neighbours close up fully while it is hidden
const DOCK_ITEM_HIDDEN = { width: 0, marginLeft: -8, opacity: 0, scale: 0.3, y: 8 };
const DOCK_ITEM_SHOWN = {
  width: NAVIGATION_EXPANDED_ITEM_HEIGHT_PX,
  height: NAVIGATION_EXPANDED_ITEM_HEIGHT_PX,
  marginLeft: 0,
  opacity: 1,
  scale: 1,
  y: 0,
};
const DOCK_ITEM_COMPAT = { ...DOCK_ITEM_SHOWN, width: 40, height: 40 };
// While a page is scrolled, the dock shrinks to a row of colour dots; the current page's dot
// stretches into a short pill
const dockItemCompact = active => ({
  ...DOCK_ITEM_SHOWN,
  width: active ? 22 : 8,
  height: NAVIGATION_COMPACT_ITEM_HEIGHT_PX,
});
// How far from the top a page has to be scrolled before the dock goes compact
const COMPACT_MIN_SCROLL = 80;
const DOCK_SPRING = { type: "spring", stiffness: 380, damping: 30 };
const DOCK_ITEM_TRANSITION = { ...DOCK_SPRING, opacity: { duration: 0.2 } };
// The shell rides the same spring as the items so the two never drift apart. Its corner
// radius stays put: the compact dock is short enough that 18px already rounds it into a
// pill, and a fixed radius can't snap the way a jump to rounded-full does
const DOCK_SHELL_EXPANDED = {
  paddingTop: NAVIGATION_EXPANDED_PADDING_Y_PX,
  paddingBottom: NAVIGATION_EXPANDED_PADDING_Y_PX,
  paddingLeft: 12,
  paddingRight: 12,
  gap: 8,
};
const DOCK_SHELL_COMPACT = {
  paddingTop: NAVIGATION_COMPACT_PADDING_Y_PX,
  paddingBottom: NAVIGATION_COMPACT_PADDING_Y_PX,
  paddingLeft: 14,
  paddingRight: 14,
  gap: 6,
};
const DOCK_SHELL_COMPAT = {
  ...DOCK_SHELL_EXPANDED,
  paddingTop: 6,
  paddingBottom: 6,
  paddingLeft: 8,
  paddingRight: 8,
  gap: 5,
};

const routes=[
 ['home','Accueil',Home,'from-blue-400 to-blue-600'],
 ['discover','Découvrir',Search,'from-violet-400 to-violet-600'],
 ['all','Bibliothèque',Library,'from-emerald-400 to-emerald-600'],
 ['queue','Téléchargements',CircleArrowDown,'from-orange-400 to-orange-600'],
 ['nas','Ark Server · NAS',ServerIcon,'from-yellow-400 to-amber-500'],
 ['local','Sur cet appareil',Monitor,'from-rose-400 to-rose-600'],
 ['emu','Émulation',Gamepad2,'from-fuchsia-400 to-fuchsia-600'],
 ['recomp','Recompilation',Code,'from-lime-400 to-lime-600'],
 ['prefs','Paramètres',Settings2,'from-slate-400 to-slate-600']
];
export const navItems=routes.map(([path,label,icon,color])=>({path,label,icon,color}));
const Navigation=memo(({active,navigate,downloadCount,collapse})=>{
 const [dockEngaged,setDockEngaged]=useState(false);
 const [scrolled,setScrolled]=useState(false);
 useEffect(()=>{
   const onScroll=()=>setScrolled(window.scrollY>COMPACT_MIN_SCROLL);
   onScroll();window.addEventListener('scroll',onScroll);
   return ()=>window.removeEventListener('scroll',onScroll);
 },[]);
 const compact=collapse&&scrolled&&!dockEngaged;
 const isActive=path=>path===active;
 const compatMode=false,parkRight=false,navStyle={},itemHeight=NAVIGATION_EXPANDED_ITEM_HEIGHT_PX;
 return (
    <div
      className="pointer-events-none fixed bottom-0 left-0 right-0 z-40 flex select-none justify-center"
      style={{ padding: NAVIGATION_EDGE_PADDING_PX }}
    >
      {/* Scrolled on a game page, the compact dock glides to the bottom-right corner,
          clear of the content. A transform percentage is the element's own width, so
          this lands its right edge at the window's padding while it shrinks */}
      <div
        className="transition-transform duration-500"
        style={{
          transform: parkRight
            ? `translateX(calc(50vw - 50% - ${NAVIGATION_EDGE_PADDING_PX}px))`
            : "translateX(0)",
          transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        <div
          className="nav-container relative max-w-xl"
          style={{
            ...navStyle,
            transformOrigin: parkRight ? "bottom right" : "bottom center",
          }}
          data-tour="navigation"
        >
          {/* data-boot-dock: slides up from the window edge as the boot logo lands (app.css) */}
          <motion.div
            className={`pointer-events-auto relative mx-auto flex w-fit items-center justify-center border border-border backdrop-blur-lg ${compatMode ? "rounded-full border-border/35 shadow-md" : "rounded-[18px] shadow-lg"}`}
            initial={false}
            animate={
              compact
                ? DOCK_SHELL_COMPACT
                : compatMode
                  ? DOCK_SHELL_COMPAT
                  : DOCK_SHELL_EXPANDED
            }
            transition={DOCK_SPRING}
            onPointerEnter={() => setDockEngaged(true)}
            onPointerLeave={() => setDockEngaged(false)}
            onFocus={() => setDockEngaged(true)}
            onBlur={event => {
              if (!event.currentTarget.contains(event.relatedTarget))
                setDockEngaged(false);
            }}
            data-boot-dock
            style={{
              backgroundColor:
                "rgb(var(--color-nav-background, var(--color-background)) / 0.8)",
            }}
          >
            <AnimatePresence initial={false}>
              {navItems.map(item =>
                item.hidden ? null : item.separator ? (
                  <motion.div
                    key={item.path}
                    className="w-px shrink-0 rounded-full bg-border/50"
                    initial={false}
                    animate={
                      compact
                        ? {
                            height: NAVIGATION_COMPACT_SEPARATOR_HEIGHT_PX,
                            marginLeft: 2,
                            marginRight: 2,
                          }
                        : {
                            height: NAVIGATION_EXPANDED_SEPARATOR_HEIGHT_PX,
                            marginLeft: 0,
                            marginRight: 0,
                          }
                    }
                    transition={DOCK_SPRING}
                  />
                ) : (
                  <motion.div
                    key={item.path}
                    // A stable selector for plugins and themes
                    data-nav-path={item.path}
                    className="relative flex shrink-0 items-center justify-center"
                    initial={{
                      ...DOCK_ITEM_HIDDEN,
                      height: compact
                        ? NAVIGATION_COMPACT_ITEM_HEIGHT_PX
                        : itemHeight,
                    }}
                    animate={
                      compact
                        ? dockItemCompact(isActive(item.path))
                        : compatMode
                          ? DOCK_ITEM_COMPAT
                          : DOCK_ITEM_SHOWN
                    }
                    exit={{
                      ...DOCK_ITEM_HIDDEN,
                      height: compact
                        ? NAVIGATION_COMPACT_ITEM_HEIGHT_PX
                        : itemHeight,
                    }}
                    transition={DOCK_ITEM_TRANSITION}
                  >
                    <motion.span
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-0 rounded-full bg-gradient-to-br ${item.color} ${
                        compact && item.icon === CircleArrowDown && downloadCount > 0
                          ? "animate-pulse"
                          : ""
                      }`}
                      initial={false}
                      animate={{
                        opacity: item.disabled
                          ? compact
                            ? 0.2
                            : 0
                          : compact
                            ? isActive(item.path)
                              ? 1
                              : 0.6
                            : 0,
                      }}
                      // The dots and icons overlap as they swap, so the dock never
                      // looks empty halfway through
                      transition={{ duration: compact ? 0.3 : 0.4, ease: "easeInOut" }}
                    />
                    <motion.div
                      className={`flex shrink-0 ${compact ? "pointer-events-none" : ""}`}
                      initial={false}
                      animate={{ opacity: compact ? 0 : 1, scale: compact ? 0.6 : 1 }}
                      transition={{ duration: compact ? 0.2 : 0.3, ease: "easeOut" }}
                    >
                      <button type="button" aria-label={item.label} aria-current={isActive(item.path)?'page':undefined}
                        data-tab={item.path} onClick={()=>navigate(item.path)}
                        className={`group relative flex ${compatMode ? "h-10 w-10 rounded-lg" : "h-12 w-12 rounded-xl"} items-center justify-center transition-all duration-300 ${
                          item.disabled
                            ? "z-0 scale-100 cursor-not-allowed text-muted-foreground opacity-35"
                            : isActive(item.path)
                              ? compatMode
                                ? "z-10 text-background"
                                : "z-10 scale-110 bg-primary text-background"
                              : compatMode
                                ? "z-0 text-muted-foreground hover:bg-secondary/70 hover:text-foreground"
                                : "z-0 scale-100 text-muted-foreground hover:z-10 hover:scale-110 hover:bg-secondary hover:text-foreground"
                        }`}
                      >
                        <div
                          className={`absolute inset-0 ${compatMode ? "rounded-md" : "rounded-xl"} bg-gradient-to-br ${item.color} transition-opacity duration-300 ${item.disabled ? "opacity-0" : isActive(item.path) ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}
                        />
                        {/* The gradient layer above fades the active colour in; a gradient set
                            here would swap instantly, since background images can't transition */}
                        <div
                          className={`relative flex ${compatMode ? "h-10 w-10 rounded-md" : "h-12 w-12 rounded-lg"} items-center justify-center transition-colors duration-300 ${
                            item.disabled
                              ? ""
                              : isActive(item.path)
                                ? ""
                                : "group-hover:bg-white/10"
                          }`}
                        >
                          <item.icon className="h-5 w-5" />
                          {item.icon === CircleArrowDown && downloadCount > 0 && (
                            <div className="text-primary-foreground absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border border-primary/30 bg-primary/90 px-1 text-[10px] font-semibold shadow-lg shadow-primary/25 backdrop-blur-sm">
                              {downloadCount}
                            </div>
                          )}
                        </div>
                        <div className="pointer-events-none absolute -top-10 translate-y-2 transform whitespace-nowrap rounded-lg border border-border bg-background/95 px-3 py-1.5 text-sm font-medium text-foreground opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                          {item.label}
                          <ChevronRight className="absolute -bottom-2 left-1/2 h-4 w-4 -translate-x-1/2 rotate-90 transform text-border" />
                        </div>
                      </button>
                    </motion.div>
                  </motion.div>
                )
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      </div>
    </div>
  );
});

Navigation.displayName = "Navigation";

export default Navigation;
