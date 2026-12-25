'use client';
import {useEffect,useRef,useState} from 'react';
import {appPath} from '../../lib/app-path';
import styles from '../audio/audio.module.css';
import lock from '../../../config/daughter-artifact-lock.json';

const base = appPath('/api/local/daughter/');
const example = '~花兒';
type Message = {ready?: boolean; text?: string; done?: boolean; error?: string};

export function DaughterSandbox() {
  const [prompt,setPrompt] = useState(example);
  const [seed,setSeed] = useState(2);
  const [length,setLength] = useState(16);
  const [temperature,setTemperature] = useState(1);
  const [output,setOutput] = useState('');
  const [usedPrompt,setUsedPrompt] = useState('');
  const [busy,setBusy] = useState(false);
  const [status,setStatus] = useState('Ready to generate on this device.');
  const [error,setError] = useState(false);
  const task = useRef<{worker?:Worker; controller:AbortController} | null>(null);
  function stop(message='Canceled.') {
    const running = task.current;
    if (running) { running.controller.abort(); running.worker?.terminate(); task.current=null; }
    setBusy(false); setStatus(message);
  }
  useEffect(() => () => {
    task.current?.controller.abort(); task.current?.worker?.terminate(); task.current=null;
  }, []);
  function reset() {
    setPrompt(example); setSeed(2); setLength(16); setTemperature(1);
  }
  async function generate() {
    if (task.current) return;
    const input = prompt.trim() || '~';
    if (Array.from(input).length > 128 || !Number.isInteger(seed) || seed<0 || seed>0xffffffff ||
        !Number.isInteger(length) || length<1 || length>256 || !Number.isFinite(temperature) || temperature<0.1 || temperature>2) {
      setError(true); setStatus('Check prompt, seed, length and temperature.'); return;
    }
    const running:{worker?:Worker;controller:AbortController}={controller:new AbortController()};
    task.current=running; setBusy(true);setError(false);setUsedPrompt(input); setOutput('');setStatus('Verifying and loading preserved model…');
    const fail = (message:string) => {if(task.current!==running)return;setError(true);stop(message);};
    try {
      const get = async (asset:string) => {
        const r = await fetch(base+asset,{signal:running.controller.signal,cache:'no-store'});
        if (!r.ok) throw new Error('Model files unavailable or invalid. Run ./oldmodels download eim1-daughter and ./oldmodels verify eim1-daughter.');
        return r;
      };
      const [meta,bytes] = await Promise.all([get('daughter-meta.json').then(r=>r.json()),get('daughter-packed.f32').then(r=>r.arrayBuffer())]);
      if(task.current!==running)return;
      const worker = new Worker(base+'daughter-model.js');
      running.worker=worker;
      worker.onmessage=({data}:MessageEvent<Message>)=>{
        if(task.current!==running)return;
        if(data.error){fail(data.error);return;}
        if(data.ready){setStatus('Generating locally…');worker.postMessage({input,seed,length,temperature,count:1});}
        if(typeof data.text==='string')setOutput(data.text);
        if(data.done){setError(false);stop('Complete. No prompt or output left this browser.');}
      };
      worker.onerror=()=>fail('The local model worker could not start. Verify the downloaded runtime files.');
      worker.postMessage({meta,bytes},[bytes]);
    } catch (e) {if(task.current===running)fail(e instanceof Error?e.message:'Model unavailable.');}
  }
  function download() {
    const a=document.createElement('a');
    const url=URL.createObjectURL(new Blob([usedPrompt.replace(/^~/,'')+output+'\n'],{type:'text/plain;charset=utf-8'}));
    a.href=url;a.download='daughter-poem.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return <>
    <div className={styles.modelRail}>
      <div><div className={styles.year}>2026 · Text</div><button className={styles.node} aria-pressed={true}>Daughter 花兒</button></div>
    </div>
    <section className={styles.sandbox} aria-label="Daughter poetry generator">
      <div className={styles.controls}>
        <h1>Daughter 花兒</h1>
        <p>Step 400 · 491,520 parameters · Chinese character-level transformer with a copy head. A preserved research artifact trained by EIM-1 agents on their own poetry.</p>
        <fieldset disabled={busy}>
          <label className={styles.field}>Prompt (Chinese; ~ starts a poem)<textarea rows={3} maxLength={128} value={prompt} onChange={e=>setPrompt(e.target.value)} /></label>
          <label className={styles.field}>Seed<input type="number" min={0} max={4294967295} step={1} value={seed} onChange={e=>setSeed(e.target.valueAsNumber)} /></label>
          <label className={styles.field}>New characters<input type="number" min={1} max={256} step={1} value={length} onChange={e=>setLength(e.target.valueAsNumber)} /></label>
          <label className={styles.field}>Temperature <span>{temperature.toFixed(1)}</span><input type="range" min={0.1} max={2} step={0.1} value={temperature} onChange={e=>setTemperature(e.target.valueAsNumber)} /></label>
          <div className={styles.actions}><button type="button" onClick={reset}>Restore reference settings</button></div>
        </fieldset>
        <button type="button" className={styles.generate} disabled={busy} onClick={generate}>Generate poem</button>
        {busy && <div className={styles.actions}><button type="button" onClick={()=>stop()}>Cancel</button></div>}
        <p role={error?'alert':'status'} className={styles.status}>{status}</p>
      </div>
      <div className={styles.result}>
        <h2>Output</h2>
        <div style={{minHeight:160,whiteSpace:'pre-wrap',overflowWrap:'anywhere',fontSize:26,lineHeight:1.8}} lang="zh">
          {usedPrompt.replace(/^~/,'')}<span>{output.replace(/~/g,'\n')}</span>
        </div>
        {!usedPrompt && <p>The poem will appear here.</p>}
        {output && !busy && <div className={styles.actions}><button type="button" onClick={download}>Download text</button></div>}
        <details>
          <summary>Preservation and sources</summary>
          <p>Original sampler-derived float32 weights and the Lares Lab browser implementation, pinned to {lock.revision.slice(0,7)}. All served artifacts are checked against SHA-256. This is a local access version, not a claim of original training-runtime reproduction.</p>
          <p><a href="https://openai.com/index/surprising-agent-behavior-in-eim1/">Original research report ↗</a></p>
          <p><a href={'https://huggingface.co/'+lock.repo+'/tree/'+lock.revision}>Preserved repository and card ↗</a></p>
          <p><a href={base+'LICENSE'}>Software license</a>. Weight redistribution rights have not been established; this copy is for private local use.</p>
        </details>
      </div>
    </section>
  </>;
}
