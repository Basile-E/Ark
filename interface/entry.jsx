import DownloadHero from './DownloadHero';
import DownloadCard from './DownloadCard';
import ThemeButton from './ThemeButton';
import {createRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';
import {MotionConfig} from 'framer-motion';
import Navigation,{navItems} from './Navigation';
import QuickAccess from './QuickAccess';
import Home from './Home';
import HomeGameCard from './HomeGameCard';
const roots=new Map();
function mount(id,element){
  if(!roots.has(id))roots.set(id,createRoot(document.getElementById(id)));
  flushSync(()=>roots.get(id).render(element));
}
const animations=()=>document.getElementById('motion').checked&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
window.ascendara={
  hero(data){mount('hero',<DownloadHero gameData={data}/>)},
  themes(names,currentTheme,onSelect){
    mount('themes',names.map(id=><ThemeButton key={id} theme={{id,name:id[0].toUpperCase()+id.slice(1).replace('-',' ')}} {...{currentTheme,onSelect}}/>));
  },
  transfers(jobs){
    mount('jobs',jobs.length?jobs.map(job=><DownloadCard key={job.id} job={job}/>):<p>Ajoute un jeu partagé depuis sa fiche dans la bibliothèque.</p>);
  },
  quick(navigate){mount("quick",<QuickAccess navigate={navigate}/>);},
  label:tab=>navItems.find(item=>item.path===tab).label,
  dock(active,navigate,downloadCount){
    mount('dock',<MotionConfig reducedMotion={animations()?'user':'always'}>
      <Navigation {...{active,navigate,downloadCount}} collapse={document.getElementById('compact').checked}/>
    </MotionConfig>);
  },
  home(games){mount('featured',games.length?<Home games={games} animations={animations()}/>:null)},
  cards(id,games,message){
    mount(id,games.length?games.map(g=><HomeGameCard key={g.key} game={g}/>):message?<p>{message}</p>:null);
  }
};
