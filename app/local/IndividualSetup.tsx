'use client';

import { useRef, useState } from 'react';
import styles from './local.module.css';

type Choice = { id: string; name: string; note?: string; experimental?: boolean; manual?: boolean };
const browser: Choice[] = [
  { id: 'efros-leung', name: 'Efros–Leung' },
  { id: 'image-quilting', name: 'Image Quilting' },
  { id: 'original-vae', name: 'Original VAE' },
  { id: 'draw', name: 'DRAW' },
];
const native: Choice[] = [
  { id: 'musicvae', name: 'MusicVAE' },
  { id: 'vits', name: 'VITS' },
  { id: 'riffusion', name: 'Riffusion' },
  { id: 'audioldm', name: 'AudioLDM' },
  { id: 'musicgen', name: 'MusicGen Small' },
  { id: 'modelscope', name: 'ModelScope', note: 'Video needs FFmpeg with libx264 and FFprobe. Tested on a 64 GiB Mac.' },
  { id: 'text2video-zero', name: 'Text2Video-Zero', note: 'Video needs FFmpeg with libx264 and FFprobe. Prefer at least 64 GiB of memory.' },
];
const docker: Choice[] = [
  { id: 'dcgan', name: 'DCGAN' },
  { id: 'biggan', name: 'BigGAN' },
  { id: 'deepdream', name: 'DeepDream', manual: true },
  { id: 'pix2pix', name: 'pix2pix' },
  { id: 'ganbreeder', name: 'Ganbreeder', manual: true },
  { id: 'aligndraw', name: 'alignDRAW' },
  { id: 'attngan-coco', name: 'AttnGAN COCO' },
  { id: 'stylegan', name: 'StyleGAN' },
  { id: 'dalle-mini', name: 'DALL·E Mini' },
  { id: 'vqgan-clip', name: 'VQGAN+CLIP' },
  { id: 'sd-1-4', name: 'Stable Diffusion 1.4' },
  { id: 'controlnet', name: 'ControlNet' },
  { id: 'laion400m', name: 'LAION 400M', experimental: true },
  { id: 'dalle-mega', name: 'DALL·E Mega', experimental: true },
  { id: 'disco-diffusion', name: 'Disco Diffusion', experimental: true },
  { id: 'sdxl', name: 'SDXL', experimental: true },
  { id: 'draw', name: 'DRAW (server worker)', manual: true },
  { id: 'cogvideo', name: 'Original CogVideo (A100)', manual: true },
];
const sketches: Choice[] = ['cat','dog','rabbit','dogbunny'].map(name => ({id:'sketch-rnn-'+name,name:'Sketch-RNN · '+name}));
const text: Choice[] = [{ id: 'eim1-daughter', name: 'Daughter 花兒 (EIM-1, 2026)' }];
const groups = [
  { key: 'browser', name: 'Browser · bundled with source', models: browser },
  { key: 'native', name: 'Apple silicon · individual downloads', models: native },
  { key: 'text', name: 'Text · optional browser model', models: text },
  { key: 'sketch', name: 'Sketch-RNN · optional native browser checkpoints', models: sketches },
  { key: 'docker', name: 'Linux + NVIDIA · experimental', models: docker },
] as const;

export function IndividualSetup() {
  const [selected, setSelected] = useState('native:vits');
  const [feedback, setFeedback] = useState('');
  const downloadRef = useRef<HTMLElement>(null);
  const setupRef = useRef<HTMLElement>(null);
  const [kind, id] = selected.split(':');
  const group = groups.find(item => item.key === kind)!;
  const model = group.models.find(item => item.id === id)!;
  const bundled = kind === 'browser';
  const optionalText = kind === 'text';
  const optionalSketch = kind === 'sketch';
  const experimental = kind === 'docker';
  const engine = experimental ? '--docker' : '--native';
  const args = engine + ' ' + id;
  const appArgs = bundled || optionalText || optionalSketch ? '--native' : args;
  const gpuArgs = model.experimental ? ' --experimental-gpu ' + id : '';
  const downloads = bundled ? [] : [
    './oldmodels download ' + args + ' --plan',
    './oldmodels download ' + args,
    './oldmodels verify ' + args,
  ];
  const setup = [
    './oldmodels doctor ' + appArgs,
    './oldmodels install ' + appArgs + gpuArgs,
    './oldmodels start ' + appArgs + gpuArgs,
  ];
  async function copy(target: HTMLElement | null, message: string) {
    if (!target?.textContent) return;
    try {
      await navigator.clipboard.writeText(target.textContent);
      setFeedback(message);
    } catch {
      window.getSelection()?.selectAllChildren(target);
      setFeedback('Copy the selected text manually.');
    }
  }

  return (
    <section className={styles.individual} aria-labelledby="individual-title" id="individual">
      <h3 id="individual-title">Download individual models</h3>
      <p>Choose one model to preview its files and download only what it needs. Previously downloaded files are reused; no collection download is required.</p>
      <label htmlFor="individual-model">Choose a model</label>
      <select id="individual-model" value={selected} onChange={event => { setSelected(event.target.value); setFeedback(''); }}>
        {groups.map(item => <optgroup label={item.name} key={item.key}>
          {item.models.map(entry => <option key={entry.id} value={item.key + ':' + entry.id}>{entry.name}</option>)}
        </optgroup>)}
      </select>
      {bundled && <p>{model.name} is already included in the browser source. It needs no separate model download; install and start the base app below.</p>}
      {optionalSketch && <p>Each Sketch-RNN checkpoint is a separate optional download from the publisher. After installing and starting the base app, open <code>http://127.0.0.1:4338/sketch</code>.</p>}
      {optionalText && <p>Daughter is optional, even with the full collection. Download its pinned files, then install and start the base app. Open <code>http://127.0.0.1:4338/text</code>.</p>}
      {experimental && <p>Requires a dedicated Linux NVIDIA machine and configured Docker with GPU support. These workers are candidates with pinned manifests; complete Docker hardware execution has not been verified.</p>}
      {model.manual && <p>This model includes files that must be imported from your authorized archive. Run the plan first; see the <a href="https://github.com/dnlklr/oldmodels-local/blob/main/docs/old-models-local.md#manual-imports">manual import instructions</a> before downloading.</p>}
      {model.note && <p>{model.note}</p>}
      {downloads.length > 0 && <>
        <p>Run these from the source folder. The first command checks the exact files and estimates disk space; the last checks their hashes.</p>
        <pre><code ref={downloadRef}>{downloads.join(' &&\n')}</code></pre>
        <div className={styles.copy}><button type="button" onClick={() => void copy(downloadRef.current, 'Download commands copied')}>Copy download commands</button></div>
      </>}
      <p>For a fresh installation of this model, then use:</p>
      <pre><code ref={setupRef}>{setup.join(' &&\n')}</code></pre>
      <div className={styles.copy}>
        <button type="button" onClick={() => void copy(setupRef.current, 'Setup commands copied')}>Copy individual setup commands</button>
        <span role="status">{feedback}</span>
      </div>
      <p>Already running Local? Stop it before installing. Keep any previously selected worker IDs in your usual install and start commands if you want all those models to stay enabled. Downloading a model does not delete earlier files or saved work.</p>
    </section>
  );
}
