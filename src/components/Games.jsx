import React, {useEffect,useRef,useState} from 'react';
import './games.css';
const shuffle=a=>[...a].sort(()=>Math.random()-.5);
// onSubmit sends evidence to the authenticated backend; it NEVER writes progress.
// Success is displayed only after the backend accepts the submission.
function Finish({evidence,onSubmit}){const [busy,setBusy]=useState(false),[message,setMessage]=useState('');return <><button disabled={busy||message==='Completed!'} onClick={async()=>{setBusy(true);try{await onSubmit(evidence);setMessage('Completed!');}catch(e){setMessage(e.message||'Could not save. Please retry.');}finally{setBusy(false);}}}>Save completion</button><p role="status">{message}</p></>;}
function Sound({clip}){return <audio key={clip.id} controls preload="none" src={clip.url} aria-label={clip.label||'Mystery sound'}/>;}
export function BeatCatch({onSubmit}){
 const [playing,setPlaying]=useState(false),[target,setTarget]=useState(-1),[hits,setHits]=useState(0),[round,setRound]=useState(0);
 const [log,setLog]=useState([]);const hit=useRef(false),start=useRef(0);
 useEffect(()=>{if(!playing)return;start.current=performance.now();hit.current=false;setTarget(Math.floor(Math.random()*9));const timer=setInterval(()=>{hit.current=false;setRound(r=>r+1);setTarget(Math.floor(Math.random()*9));},1200);return()=>clearInterval(timer);},[playing]);
 useEffect(()=>{if(round>=20){setPlaying(false);setTarget(-1);}},[round]);
 return <section className="eight-game"><h2>Bunny Beat Catch</h2><p>Tap the pink pad. Catch at least 12 of 20 beats. Keyboard: Tab, then Enter or Space.</p><p>{hits} catches · {Math.min(round+1,20)}/20 beats</p><div className="eight-grid">{Array.from({length:9},(_,i)=><button className={'eight-pad '+(target===i?'active':'')} key={i} disabled={!playing} aria-label={'Pad '+(i+1)+(target===i?', catch now':'')} onClick={()=>{if(target===i&&!hit.current){hit.current=true;setHits(h=>h+1);setLog(l=>[...l,{round,pad:i,elapsed:Math.round(performance.now()-start.current)}]);}}}>{target===i?'🐰':'♪'}</button>)}</div>{!playing&&<button onClick={()=>{setHits(0);setRound(0);setLog([]);setPlaying(true);}}>Start / retry</button>}{!playing&&round>=20&&hits>=12&&<Finish onSubmit={onSubmit} evidence={{type:'beat_catch',hits,rounds:20,events:log}}/>}</section>;
}
export function MysterySounds({clips,onSubmit}){
 const [index,setIndex]=useState(0),[answers,setAnswers]=useState([]),[choice,setChoice]=useState('');
 if(!clips?.length)return <p>Add approved sound clips to enable this game.</p>;
 const done=index===clips.length;
 return <section className="eight-game"><h2>Mystery Sounds</h2>{done?<Finish onSubmit={onSubmit} evidence={{type:'mystery_sounds',answers}}/>:<><Sound clip={clips[index]}/><p>Which sound do you hear?</p>{clips[index].options.map(o=><button key={o.id} aria-pressed={choice===o.id} onClick={()=>setChoice(o.id)}>{o.label}</button>)}<button disabled={!choice} onClick={()=>{setAnswers(a=>[...a,{questionId:clips[index].id,choiceId:choice}]);setIndex(i=>i+1);setChoice('');}}>Next</button></>}</section>;
}
export function ThisOrThat({questions,onSubmit}){
 const [index,setIndex]=useState(0),[answers,setAnswers]=useState([]);
 if(!questions?.length)return <p>Add music personality questions to enable this activity.</p>;
 return <section className="eight-game"><h2>Your Music Personality</h2>{index===questions.length?<Finish onSubmit={onSubmit} evidence={{type:'this_or_that',answers}}/>:<><p>{questions[index].label}</p>{questions[index].options.map(o=><button key={o.id} onClick={()=>{setAnswers(a=>[...a,{questionId:questions[index].id,choiceId:o.id}]);setIndex(i=>i+1);}}>{o.label}</button>)}</>}</section>;
}
export function TinyDJ({samples,onSubmit}){
 const [steps,setSteps]=useState(()=>Array.from({length:3},()=>Array(8).fill(false))),[beat,setBeat]=useState(-1),[playing,setPlaying]=useState(false),[loops,setLoops]=useState(0),[error,setError]=useState('');
 const audio=useRef([]),pattern=useRef(steps);pattern.current=steps;
 useEffect(()=>{audio.current=(samples||[]).slice(0,3).map(s=>new Audio(s.url));return()=>audio.current.forEach(a=>a.pause());},[samples]);
 useEffect(()=>{if(!playing)return;let step=0;const id=setInterval(()=>{setBeat(step);pattern.current.forEach((row,i)=>{if(row[step]&&audio.current[i]){const a=audio.current[i];a.currentTime=0;a.play().catch(()=>setError('Audio unavailable. Check sound playback.'));}});step=(step+1)%8;if(step===0)setLoops(x=>x+1);},300);return()=>clearInterval(id);},[playing]);
 if(samples?.length<3)return <p>Add three licensed drum samples to enable Tiny DJ.</p>;
 return <section className="eight-game"><h2>Tiny DJ</h2><p>Create an eight-step beat. Use all three instruments and play two loops.</p>{steps.map((row,r)=><div key={r}><p>{samples[r].label}</p><div className="eight-sequence">{row.map((v,c)=><button key={c} className={v?'active':''} aria-pressed={v} aria-label={samples[r].label+' step '+(c+1)} onClick={()=>{setLoops(0);setSteps(old=>old.map((x,i)=>i===r?x.map((s,j)=>j===c?!s:s):x));}}>{beat===c?'▶':c+1}</button>)}</div></div>)}<button onClick={()=>setPlaying(p=>!p)}>{playing?'Stop':'Play'}</button><p role="status">{error||`${loops} loops played`}</p>{loops>=2&&steps.every(r=>r.some(Boolean))&&<Finish onSubmit={onSubmit} evidence={{type:'tiny_dj',steps,loops}}/>}</section>;
}
export function WorldMatch({pairs,onSubmit}){
 const [order]=useState(()=>shuffle(pairs||[])),[answers,setAnswers]=useState({});
 if(!pairs?.length)return <p>Add approved world music pairs to enable this game.</p>;
 return <section className="eight-game"><h2>World Match</h2><p>Match each music clue to its place.</p>{pairs.map(p=><div className="eight-pair" key={p.id}><span>{p.clue}</span><select aria-label={'Match '+p.clue} value={answers[p.id]||''} onChange={e=>setAnswers(a=>({...a,[p.id]:e.target.value}))}><option value="">Choose…</option>{order.map(o=><option key={o.id} value={o.id}>{o.label}</option>)}</select></div>)}{Object.keys(answers).length===pairs.length&&<Finish onSubmit={onSubmit} evidence={{type:'world_match',answers}}/>}</section>;
}
export function CoverDetective({cards,onSubmit}){
 const [deck]=useState(()=>shuffle((cards||[]).flatMap(c=>[{...c,key:c.id+'a'},{...c,key:c.id+'b'}]))),[open,setOpen]=useState([]),[matched,setMatched]=useState([]),[moves,setMoves]=useState(0);
 useEffect(()=>{if(open.length!==2)return;const [a,b]=open;if(deck[a].id===deck[b].id){setMatched(m=>[...m,deck[a].id]);setOpen([]);return;}const id=setTimeout(()=>setOpen([]),900);return()=>clearTimeout(id);},[open,deck]);
 if(!cards?.length)return <p>Add real EP cover assets to enable this game.</p>;
 return <section className="eight-game"><h2>Cover Detective</h2><p>Find the matching cover pairs.</p><div className="eight-grid">{deck.map((c,i)=><button key={c.key} disabled={open.length===2||matched.includes(c.id)||open.includes(i)} aria-label={open.includes(i)||matched.includes(c.id)?c.title:'Hidden cover '+(i+1)} onClick={()=>{setOpen(o=>[...o,i]);setMoves(m=>m+1);}}>{open.includes(i)||matched.includes(c.id)?<img src={c.url} alt={c.title}/>: '?'}</button>)}</div>{matched.length===cards.length&&<Finish onSubmit={onSubmit} evidence={{type:'cover_detective',matched,moves}}/>}</section>;
}
export function AnimalBand({animals,instruments,onSubmit}){
 const [members,setMembers]=useState({});
 if(!animals?.length||!instruments?.length)return <p>Add animal and instrument options to enable this activity.</p>;
 return <section className="eight-game"><h2>Your Animal Band</h2><p>Choose instruments for at least three animals.</p>{animals.map(a=><div className="eight-pair" key={a.id}><img src={a.url} alt={a.label}/><select aria-label={'Instrument for '+a.label} value={members[a.id]||''} onChange={e=>setMembers(m=>({...m,[a.id]:e.target.value}))}><option value="">Choose instrument…</option>{instruments.map(i=><option key={i.id} value={i.id}>{i.label}</option>)}</select></div>)}{Object.values(members).filter(Boolean).length>=3&&<Finish onSubmit={onSubmit} evidence={{type:'animal_band',members}}/>}</section>;
}
export default function LevelGame({level,content,onSubmit}){
 const components={4:BeatCatch,7:MysterySounds,9:ThisOrThat,12:TinyDJ,13:WorldMatch,14:CoverDetective,16:AnimalBand};
 const Component=components[level];return Component?<Component key={level} {...content} onSubmit={onSubmit}/>:<p>This level uses the existing profile/music/activity component.</p>;
}
