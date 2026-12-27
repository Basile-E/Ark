// Ascendara components/download/DownloadHero.jsx with local Ark metadata.
function Stat({ label, children }) {
  return (
    <div className="min-w-0 px-4 py-3">
      <dt className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-0.5 flex items-center gap-1.5 truncate text-sm font-semibold text-foreground">
        {children}
      </dd>
    </div>
  );
}

export default function DownloadHero({gameData}){
 const bannerImage=gameData.image||'landscape.svg';
 const coverImage=gameData.image,coverFallback='landscape.svg',artworkLoading=false;
 return (
      <section className="relative overflow-hidden rounded-xl bg-card shadow">
        {/* Banner */}
        <div className="relative h-52 w-full overflow-hidden">
          {bannerImage && <img className="h-full w-full object-cover" alt="" src={bannerImage}/>}
          <div className="absolute inset-0 bg-gradient-to-t from-card via-card/60 to-transparent" />
        </div>

        {/* Identity */}
        <div
          className={`relative flex items-end gap-5 px-6 pb-5 ${coverImage || artworkLoading ? "-mt-24" : "-mt-10"}`}
        >
          {artworkLoading && !coverImage && (
            <div className="h-44 w-[7.5rem] shrink-0 animate-pulse rounded-lg bg-muted shadow-lg ring-1 ring-white/10" />
          )}
          {coverImage && (
            <img
              src={coverImage}
              alt={gameData.game}
              className="h-44 w-[7.5rem] shrink-0 rounded-lg object-cover shadow-lg ring-1 ring-white/10"
              onError={e => {
                if (coverFallback && e.currentTarget.src !== coverFallback) {
                  e.currentTarget.src = coverFallback;
                }
              }}
            />
          )}
          <div className="min-w-0 flex-1">
            <h1 className="flex items-center gap-2.5 text-3xl font-bold leading-tight text-foreground">
              <span className="truncate">{gameData.game}</span>
            </h1>

            {/* Version, community stats and source */}
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground">

 <span className="rounded-full bg-primary/15 px-3 py-1 text-primary">{gameData.status}</span>
 {gameData.genres}
 </div></div></div>
 <dl className="flex flex-wrap divide-x divide-border border-t border-border">
 {gameData.developer&&<Stat label="Développeur">{gameData.developer}</Stat>}
 {gameData.date&&<Stat label="Sortie">{gameData.date}</Stat>}
 <Stat label="Source">{gameData.source}</Stat></dl>
 </section>);
}
