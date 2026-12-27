// Hero and MiniRecentCard from Ascendara pages/Home.jsx. Ark supplies the games and artwork.
import {memo,useEffect,useState,useRef} from 'react';
import {Play,Globe,Gift,ChevronLeft,ChevronRight} from 'lucide-react';
import {Badge} from './ui/badge';
import {Button} from './ui/button';
import {AspectRatio} from './ui/aspect-ratio';
import {cn,sanitizeText} from './lib/utils';
const t=k=>({'home.viewGame':'Voir la fiche','home.recentGames':'Jeux récents','home.noRecentGames':'Aucun jeu lancé récemment','home.noRecentGamesHint':'Lance un jeu depuis Ark pour le retrouver ici.'})[k];
const MiniRecentCard = memo(({ game, onPlay }) => {
  const displayImage=game.image||'landscape.svg';
  const sanitizedGameName=game.game;
  const getTimeSinceLastPlayed=()=>new Date(game.lastPlayed).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'});
  return (
    <div
      className="group relative min-h-0 flex-1 cursor-pointer overflow-hidden rounded-lg"
      onClick={() => onPlay(game)}
    >
      {displayImage ? (
        <img
          src={displayImage}
          alt={sanitizedGameName}
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-110"
        />
      ) : null}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent opacity-70 transition-opacity group-hover:opacity-100" />
      <div className="absolute bottom-0 left-0 right-0 p-2">
        <div className="flex items-center justify-between">
          <div className="min-w-0 flex-1">
            <h3 className="text-md line-clamp-1 font-semibold text-white">
              {sanitizedGameName}
            </h3>
            <p className="text-[12px] text-white/70">{getTimeSinceLastPlayed()}</p>
          </div>
          <div className="ml-2 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/20 text-white opacity-0 transition-all group-hover:scale-110 group-hover:bg-primary group-hover:opacity-100">
            <Play className="h-2.5 w-2.5" />
          </div>
        </div>
      </div>
    </div>
  );
});

export default function Home({games,animations}){
 const carouselGames=games.slice(0,6);
 const recentGames=games.filter(g=>g.lastPlayed).sort((a,b)=>b.lastPlayed-a.lastPlayed);
 const [slide,setCurrentSlide]=useState(0);
 const [autoPlay,setAutoPlay]=useState(true);
 const currentSlide=slide%carouselGames.length;
 const currentGame=carouselGames[currentSlide];
 const handleCarouselGameClick=game=>game.open();
 const handlePlayGame=game=>game.play();
 const handleNextSlide=()=>{setCurrentSlide(currentSlide+1);setAutoPlay(false)};
 const handlePrevSlide=()=>{setCurrentSlide(currentSlide+carouselGames.length-1);setAutoPlay(false)};
 const start=useRef(null);
 const dragging=useRef(false);
 useEffect(()=>{
   if(!animations||!autoPlay||carouselGames.length<2)return;
   const timer=setInterval(()=>setCurrentSlide(i=>i+1),7500);
   return ()=>clearInterval(timer);
 },[animations,autoPlay,carouselGames.length]);
 return (
          <section className="mb-10">
            <div className="grid gap-4 lg:grid-cols-3">
              {/* Main Featured Game */}
              <div
                data-tour="home-featured"
                className="group relative lg:col-span-2"

    onPointerDown={e=>{start.current=e.clientX;dragging.current=false}}
    onPointerUp={e=>{
      if(start.current==null)return;
      const dx=e.clientX-start.current; start.current=null;
      if(Math.abs(dx)>60){dragging.current=true;dx<0?handleNextSlide():handlePrevSlide()}
    }}
    >
                <div
                  className="relative cursor-pointer overflow-hidden rounded-2xl"
                  onClick={() =>
                    !dragging.current && currentGame && handleCarouselGameClick(currentGame)
                  }
                >
                  <AspectRatio ratio={16 / 9}>
<img key={currentGame.key} src={currentGame.image||'landscape.svg'} alt={currentGame.game}
    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" draggable="false"/>
                  </AspectRatio>

                  {/* Overlays */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
                  <div className="absolute inset-0 bg-gradient-to-r from-black/60 via-transparent to-transparent" />

                  {/* Content */}
                  <div className="absolute inset-0 flex flex-col justify-end p-6 lg:p-8">
                    <div className="max-w-xl space-y-4">
                      {/* Tags */}
                      <div className="flex flex-wrap gap-2">
                        {currentGame?.online && (
                          <Badge
                            variant="outline"
                            className="border-white/30 bg-white/10 text-white backdrop-blur-sm"
                          >
                            <Globe className="mr-1 h-3 w-3" />
                            NAS
                          </Badge>
                        )}
                        {currentGame?.favorite && (
                          <Badge
                            variant="outline"
                            className="border-white/30 bg-white/10 text-white backdrop-blur-sm"
                          >
                            <Gift className="mr-1 h-3 w-3" />
                            Favori
                          </Badge>
                        )}
                      </div>

                      {/* Title */}
                      <h1 className="text-3xl font-bold text-white lg:text-4xl xl:text-5xl">
                        {sanitizeText(currentGame?.game || "")}
                      </h1>

                      {/* Categories */}
                      <div className="flex flex-wrap gap-2">
                        {currentGame?.category?.slice(0, 4).map((cat, idx) => (
                          <span
                            key={cat + idx}
                            className="rounded-full bg-white/10 px-3 py-1 text-sm text-white/80 backdrop-blur-sm"
                          >
                            {cat}
                          </span>
                        ))}
                      </div>

                      {/* CTA */}
                      <Button
                        size="lg"
                        className="mt-2 gap-2 bg-primary text-white shadow-xl hover:bg-primary/60"
                        onClick={e => {
                          e.stopPropagation();
                          handleCarouselGameClick(currentGame);
                        }}
                      >
                        {t("home.viewGame") || "View Game"}
                      </Button>
                    </div>
                  </div>

                  {/* Slide Navigation */}
                  <div hidden={carouselGames.length<2} className="absolute bottom-6 right-6 flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-10 w-10 rounded-full bg-white/10 text-white backdrop-blur-sm hover:bg-white/20"
                      onClick={e => {
                        e.stopPropagation();
                        handlePrevSlide();
                      }}
                    >
                      <ChevronLeft aria-label="Précédent" className="h-5 w-5" />
                    </Button>
                    <div className="flex gap-1.5 px-2">
                      {carouselGames.map((_, index) => (
                        <button
                          key={index} aria-label={"Jeu "+(index+1)}
                          className={cn(
                            "h-1.5 rounded-full transition-all",
                            index === currentSlide
                              ? "w-6 bg-primary"
                              : "w-1.5 bg-white/40 hover:bg-white/60"
                          )}
                          onClick={e => {
                            e.stopPropagation();
                            setCurrentSlide(index);
                            setAutoPlay(false);
                          }}
                        />
                      ))}
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-10 w-10 rounded-full bg-white/10 text-white backdrop-blur-sm hover:bg-white/20"
                      onClick={e => {
                        e.stopPropagation();
                        handleNextSlide();
                      }}
                    >
                      <ChevronRight aria-label="Suivant" className="h-5 w-5" />
                    </Button>
                  </div>
                </div>
              </div>

              {/* Side Cards - Recently Played */}
              <div
                data-tour="home-recent"
                className="hidden flex-col lg:flex"
                style={{ height: "calc(100% - 0px)" }}
              >
                <div className="mb-1 flex items-center gap-2 text-lg font-medium text-muted-foreground">
                  <Play className="h-3 w-3 text-primary" />
                  {t("home.recentGames")}
                </div>
                {recentGames.length > 0 ? (
                  <div className="flex flex-1 flex-col gap-1.5">
                    {recentGames.slice(0, 3).map((game, index) => (
                      <MiniRecentCard
                        key={`recent-hero-${game.game}-${index}`}
                        game={game}
                        onPlay={handlePlayGame}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border/50 bg-card/50 p-3 text-center">
                    <Play className="mb-2 h-6 w-6 text-muted-foreground/40" />
                    <p className="text-xs font-medium text-muted-foreground">
                      {t("home.noRecentGames")}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground/70">
                      {t("home.noRecentGamesHint")}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </section>
);
}
