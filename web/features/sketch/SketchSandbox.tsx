'use client';

import {useEffect,useRef,useState} from 'react';
import {appPath} from '../../lib/app-path';
import styles from '../audio/audio.module.css';
type Stroke = [number,number,number,number,number];
const options = ['cat','dog','rabbit','dogbunny'] as const;
type Kind = typeof options[number];
type Model = {initialize():Promise<void>;zeroState():unknown;zeroInput():Stroke;update(stroke:Stroke,state:unknown):unknown;getPDF(state:unknown,temp:number):unknown;sample(pdf:unknown):Stroke;dispose():void};
type Runtime = {SketchRNN:new (url:string)=>Model};
let runtimePromise: Promise<Runtime> | undefined;
function loadRuntime() {
  if (!runtimePromise) {
    runtimePromise = new Promise<Runtime>((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=appPath('/sketch/vendor/magentasketch-0.2.0.js');
      script.onload=()=>{
        const runtime=(window as unknown as {ms?:Runtime}).ms;
        if(runtime?.SketchRNN) resolve(runtime);else reject(new Error('Sketch-RNN runtime missing'));
      };
      script.onerror=()=>{script.remove();reject(new Error('Sketch-RNN runtime failed to load'));};
      document.head.append(script);
    }).catch(error=>{runtimePromise=undefined;throw error;});
  }
  return runtimePromise;
}

function sketch(strokes:Stroke[]) {
  let x=0,y=0,down=true,minX=0,maxX=0,minY=0,maxY=0;
  let path='M0 0';
  for (const [dx,dy,p] of strokes) {
    x+=dx;y+=dy;
    path+=(down?'L':'M')+x.toFixed(3)+' '+y.toFixed(3)+' ';
    minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
    down=p===1;
  }
  const scale=Math.max(maxX-minX,maxY-minY,1);
  const padding=scale*0.08;
  return {path,viewBox:[minX-padding,minY-padding,Math.max(1,maxX-minX)+2*padding,Math.max(1,maxY-minY)+2*padding].join(' '),width:scale/110};
}

export function SketchSandbox() {
  const [kind,setKind]=useState<Kind>('cat');
  const [temperature,setTemperature]=useState(.65);
  const [status,setStatus]=useState('Select a downloaded checkpoint.');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(false);
  const [result,setResult]=useState<ReturnType<typeof sketch>|null>(null);
  const task=useRef<object|null>(null);
  const svg=useRef<SVGSVGElement>(null);
  function stop(message:string, failed=false) {
    task.current=null;setBusy(false);setStatus(message);setError(failed);
  }
  useEffect(()=>()=>{task.current=null;},[]);
  async function generate() {
    if(task.current) return;
    const running={};task.current=running;
    setBusy(true);setResult(null);setError(false);setStatus('Loading the local checkpoint and sampling strokes…');
    let model:Model|undefined;
    try {
      const runtime=await loadRuntime();
      if(task.current!==running)return;
      model=new runtime.SketchRNN(appPath('/api/local/sketch/')+kind+'.gen.json');
      await model.initialize();
      if(task.current!==running)return;
      const strokes:Stroke[]=[];
      let state=model.zeroState(),stroke=model.zeroInput();
      for(let i=0;i<256;i++){
        if(task.current!==running)return;
        state=model.update(stroke,state);
        stroke=model.sample(model.getPDF(state,temperature));
        if(!stroke.every(Number.isFinite))throw new Error('Invalid stroke');
        if(stroke[4])break;
        strokes.push(stroke);
        // Yield to the browser so Cancel remains responsive on CPU.
        if(i%4===3) await new Promise(resolve=>setTimeout(resolve,0));
      }
      if(task.current!==running)return;
      if(!strokes.length)throw new Error('Empty sketch');
      setResult(sketch(strokes));stop('Complete. Drawing generated on this device.');
    } catch {
      if(task.current===running)stop('Sketch-RNN model unavailable or invalid. Verify its local checkpoint; retry if the sample was empty.',true);
    } finally {model?.dispose();}
  }
  function download() {
    if(!svg.current)return;
    const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg.current)],{type:'image/svg+xml'}));
    const a=document.createElement('a');a.href=url;a.download='sketch-rnn-'+kind+'.svg';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return <section className={styles.sandbox} aria-label="Sketch-RNN local generator">
    <div className={styles.controls}>
      <h1>Sketch-RNN (2017)</h1>
      <p>Generate an original vector sketch using the publisher’s decoder-only Quick, Draw! checkpoint and the Magenta.js browser implementation.</p>
      <fieldset disabled={busy}>
        <label className={styles.field}>Checkpoint<select value={kind} onChange={e=>{setKind(e.target.value as Kind);setResult(null);}}>
          {options.map(option=><option key={option}>{option}</option>)}
        </select></label>
        <label className={styles.field}>Temperature <span>{temperature.toFixed(2)}</span><input type="range" min={.1} max={1.2} step={.05} value={temperature} onChange={e=>setTemperature(e.target.valueAsNumber)} /></label>
      </fieldset>
      <p>Download only this checkpoint, then verify it:</p>
      <pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{'./oldmodels download --native sketch-rnn-'+kind+'\n./oldmodels verify --native sketch-rnn-'+kind}</pre>
      <button className={styles.generate} disabled={busy} onClick={generate}>Generate sketch</button>
      {busy&&<button type="button" onClick={()=>stop('Canceled.')}>Cancel</button>}
      <p role={error?'alert':'status'}>{status}</p>
    </div>
    <div className={styles.result}>
      <h2>Output</h2>
      {result?<><svg xmlns="http://www.w3.org/2000/svg" ref={svg} aria-label="Generated vector sketch" role="img" viewBox={result.viewBox} width="100%" height="400">
        <path d={result.path} stroke="#111" strokeWidth={result.width} strokeLinecap="round" strokeLinejoin="round" fill="none" /></svg>
        <div className={styles.actions}><button type="button" onClick={download}>Download SVG</button></div></>:<p>The vector drawing will appear here.</p>}
      <p><a href="https://arxiv.org/abs/1704.03477">Original paper ↗</a> · <a href="https://github.com/magenta/magenta-js/tree/master/sketch">Publisher implementation ↗</a></p>
      <p>Independent local execution. The runtime is Apache-2.0; checkpoint redistribution rights have not been established, so weights are downloaded directly to your computer and are not bundled.</p>
    </div>
  </section>;
}
