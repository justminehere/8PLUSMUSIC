import React, {useEffect, useState} from 'react';
import {remainingLabel} from './levelSchedule.mjs';
// loadStatus must call the authenticated server, returning serverNow, nextLevel,
// unlockAt, unlocked, finished. All timestamps are ISO strings.
export default function LevelGate({loadStatus, children}) {
 const [state,setState]=useState(null),[error,setError]=useState(''),[tick,setTick]=useState(0);
 useEffect(()=>{let active=true; const refresh=async()=>{try{const s=await loadStatus();if(active){setState({...s,receivedAt:performance.now()});setError('');}}catch(e){if(active)setError('Unable to check level access. Please retry.');}};refresh();const id=setInterval(refresh,30000);const focus=()=>refresh();window.addEventListener('focus',focus);return()=>{active=false;clearInterval(id);window.removeEventListener('focus',focus);};},[loadStatus]);
 useEffect(()=>{const id=setInterval(()=>setTick(x=>x+1),1000);return()=>clearInterval(id);},[]);
 if(error)return <p role="alert">{error}</p>;
 if(!state)return <p>Checking your next level…</p>;
 if(state.finished)return <p>You completed all 20 levels! Revisit your games while we prepare more.</p>;
 const serverTime=Date.parse(state.serverNow)+(performance.now()-state.receivedAt);
 const left=Math.max(0,Date.parse(state.unlockAt)-serverTime);
 if(!state.unlocked)return <section className="eight-game"><h2>Level {state.nextLevel}</h2><p>Your next level opens <time dateTime={state.unlockAt}>{new Date(state.unlockAt).toLocaleString()}</time>.</p><p role="timer">{remainingLabel(left)}</p>{left===0&&<p>Checking your unlock…</p>}<p>Replay completed games and enjoy music while you wait.</p></section>;
 return children(state.nextLevel);
}
