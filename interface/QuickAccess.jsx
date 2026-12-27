// From Ascendara pages/Home.jsx, quick access section.
import {Search,Library,Download,Server} from 'lucide-react';
export default function QuickAccess({navigate}){
  const search=()=>{navigate('discover');document.getElementById('search').focus()};
  return (
          <section className="mt-10">
            <div className="flex items-center gap-4">
              {/* Left Divider */}
              <div className="hidden flex-1 lg:block">
                <div className="h-px bg-gradient-to-r from-transparent via-border to-border"></div>
              </div>

              {/* Search Bar Container */}
              <div className="mx-auto flex w-full items-center gap-3 lg:w-auto lg:flex-none">
                {/* Main Search Bar */}
                <div
                  onClick={search} role="button" tabIndex={0} onKeyDown={e=>{if(e.key==='Enter')search()}}
                  data-tour="home-search"
                  className="group flex-1 cursor-text lg:w-[600px] lg:flex-none"
                >
                  <div className="relative flex items-center gap-3 rounded-2xl border-2 border-border/40 bg-gradient-to-br from-card/80 to-card/40 px-5 py-4 shadow-sm backdrop-blur-sm transition-all duration-300 hover:border-primary/40 hover:shadow-xl hover:shadow-primary/10">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 transition-all duration-300 group-hover:scale-110 group-hover:bg-primary/20">
                      <Search className="h-5 w-5 text-primary transition-all duration-300 group-hover:scale-110" />
                    </div>
                    <div className="flex-1">
                      <span className="text-base font-medium text-muted-foreground/80 transition-colors group-hover:text-foreground">
                        Rechercher un jeu
                      </span>
                      <p className="mt-0.5 text-xs text-muted-foreground/60">
                        Explorer la bibliothèque et les sélections Steam
                      </p>
                    </div>
                  </div>
                </div>

                {/* Quick Access Buttons */}
                <div data-tour="home-links" className="flex gap-2">

    {[[Library,'Jeux','all'],[Download,'Transferts','queue'],[Server,'NAS','nas']].map(([Icon,label,path])=>(
      <button key={path} className="group" onClick={()=>navigate(path)}>
                    <div className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-xl border-2 border-border/40 bg-gradient-to-br from-card/80 to-card/40 shadow-sm backdrop-blur-sm transition-all duration-300 hover:border-primary/40 hover:shadow-xl hover:shadow-primary/10">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 transition-all duration-300 group-hover:scale-110 group-hover:bg-primary/20">

      <Icon className="h-4 w-4 text-primary"/>
      </div><span className="text-xs font-medium">{label}</span></div></button>))}
    </div></div><div className="hidden flex-1 lg:block"><div className="h-px bg-gradient-to-r from-transparent via-border to-transparent"/></div></div></section>
  );
}
