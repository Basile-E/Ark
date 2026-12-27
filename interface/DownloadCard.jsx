// Ascendara pages/Downloads.jsx with Ark's transfer queue.
import {memo} from 'react';
import {Gamepad2,Zap} from 'lucide-react';
import {cn} from './lib/utils';
import {Button} from './ui/button';
// Speed lines animation for high-speed downloads
const SpeedLines = memo(() => (
  <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
    {[...Array(5)].map((_, i) => (
      <div
        key={i}
        className="absolute h-px bg-gradient-to-r from-primary/40 to-transparent"
        style={{
          top: `${20 + i * 15}%`,
          left: "-20%",
          width: `${30 + i * 5}%`,
          animation: `speedLine 0.8s ease-out infinite`,
          animationDelay: `${i * 0.15}s`,
          opacity: 0.5 - i * 0.08,
        }}
      />
    ))}
    <style>{`
      @keyframes speedLine {
        0% { transform: translateX(-100%); opacity: 0; }
        20% { opacity: 1; }
        100% { transform: translateX(400%); opacity: 0; }
      }
    `}</style>
  </div>
));

// Per-download speed, with the streak animation above 50 MB/s
const SpeedIndicator = memo(({ speed, isHigh }) => (
  <span
    className={cn(
      "relative inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-sm font-semibold tabular-nums transition-all duration-300",
      isHigh
        ? "border border-primary/30 bg-primary/10 text-primary shadow-md shadow-primary/20"
        : "text-foreground"
    )}
  >
    {isHigh && <SpeedLines />}
    {isHigh && <Zap className="relative z-10 h-3.5 w-3.5 animate-pulse" />}
    <span className="relative z-10">{speed}</span>
  </span>
));

const TONES = {
  primary: "from-primary to-primary/70",
  amber: "from-amber-500 to-amber-400",
  blue: "from-blue-500 to-blue-400",
  green: "from-green-500 to-green-400",
  muted: "from-muted-foreground/40 to-muted-foreground/30",
};

// One bar for every state: a filled value, or a sweep while the total is unknown
const ProgressBar = memo(({ value, tone = "primary", indeterminate, active = true }) => (
  <div className="relative h-1.5 overflow-hidden rounded-full bg-muted/60">
    {indeterminate ? (
      <div
        className={cn(
          "absolute inset-0 animate-shimmer bg-gradient-to-r opacity-70",
          TONES[tone]
        )}
      />
    ) : (
      <div
        className={cn(
          "absolute inset-y-0 left-0 overflow-hidden rounded-full bg-gradient-to-r transition-all duration-500",
          TONES[tone]
        )}
        style={{ width: `${Math.max(0, Math.min(100, value || 0))}%` }}
      >
        {active && (
          <div className="absolute inset-0 animate-shimmer bg-gradient-to-r from-transparent via-white/25 to-transparent" />
        )}
      </div>
    )}
  </div>
));

const formatFileBytes = bytes => {
  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = bytes || 0;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value.toFixed(unit < 2 ? 0 : 1)} ${units[unit]}`;
};
const BigPercent = ({ value, muted }) => (
  <span
    className={cn(
      "text-3xl font-bold tabular-nums leading-none tracking-tight",
      muted ? "text-muted-foreground" : "text-foreground"
    )}
  >
    {value.toFixed(1)}
    <span className="ml-0.5 text-base font-medium text-muted-foreground">%</span>
  </span>
);

export default function DownloadCard({job}){
 const {active:statusPulse,state:statusLabel,image:heroImage,stats={}}=job;
 const hasError=!!job.error,needsAction=job.state==='En pause',isFading=false;
 const statusColor=statusPulse?'bg-primary':hasError?'bg-red-500':job.state==='Terminé'?'bg-green-500':'bg-amber-500';
 const progress=stats.total?100*stats.done/stats.total:0;
 return <article data-state={statusLabel}
      className={cn(
        "group relative overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm transition-all duration-500",
        needsAction && "border-amber-500/40",
        hasError && "border-red-500/40",
        isFading && "scale-95 opacity-0"
      )}
    >
      {/* Game artwork, faded in from the right so text stays readable */}
      {heroImage && (
        <div
          className="pointer-events-none absolute inset-y-0 right-0 w-2/3"
          style={{
            backgroundImage: `url(${heroImage})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
            opacity: 0.14,
            maskImage: "linear-gradient(to left, black, transparent)",
            WebkitMaskImage: "linear-gradient(to left, black, transparent)",
          }}
        />
      )}

      <div className="relative space-y-4 p-5">
        {/* Header: artwork, name, status and actions */}
        <div className="flex items-center gap-4">
          <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-muted/60 ring-1 ring-border/60">
            {heroImage ? (
              <img src={heroImage} alt="" className="h-full w-full object-cover" />
            ) : (
              <Gamepad2 className="absolute inset-0 m-auto h-6 w-6 text-muted-foreground" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-base font-semibold text-foreground">
              {job.name}
            </h3>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-muted/60 px-2 py-0.5 font-medium text-foreground">
                <span className="relative flex h-1.5 w-1.5">
                  {statusPulse && (
                    <span
                      className={cn(
                        "absolute inline-flex h-full w-full animate-ping rounded-full opacity-75",
                        statusColor
                      )}
                    />
                  )}
                  <span
                    className={cn(
                      "relative inline-flex h-1.5 w-1.5 rounded-full",
                      statusColor
                    )}
                  />
                </span>
                {statusLabel}
              </span>
            </div>
          </div>
            <div className="flex shrink-0 items-center gap-0.5 rounded-xl bg-background/50 p-0.5 backdrop-blur-sm">

  {statusPulse?<Button onClick={job.pause}>Pause</Button>:<>
    {(hasError||needsAction)&&<Button onClick={job.resume}>Reprendre</Button>}
    <Button variant="ghost" onClick={job.remove}>Retirer</Button>
  </>}
  </div></div>
  {hasError&&<p role="alert" className="text-red-500">{job.error}</p>}
  {statusPulse&&<div className="space-y-2.5">
    <div className="flex items-end justify-between gap-3">
      <BigPercent value={progress}/>
      <SpeedIndicator speed={formatFileBytes(stats.speed)+'/s'} isHigh={stats.speed>50*1024*1024}/>
    </div>
    <ProgressBar value={progress} indeterminate={!stats.total}/>
    <div className="flex justify-between gap-3 text-xs text-muted-foreground">
      <span className="truncate">{stats.label||'Préparation…'}</span>
      <span className="shrink-0">{formatFileBytes(stats.done)} / {formatFileBytes(stats.total)}</span>
    </div>
  </div>}
  <p className="break-all text-xs text-muted-foreground">{job.path}</p>
 </div></article>
}
