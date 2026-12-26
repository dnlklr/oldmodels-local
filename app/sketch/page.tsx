import {notFound} from 'next/navigation';
import {localSingleUser} from '../../lib/accounts-config';
import {appPath} from '../../web/lib/app-path';
import {SketchSandbox} from '../../web/features/sketch/SketchSandbox';
import styles from '../../web/features/audio/audio.module.css';

export const metadata = {title:'Sketch-RNN — Old Models Local',description:'Run the historical Sketch-RNN browser model locally.'};
export const dynamic='force-dynamic';
export default function SketchPage() {
  if (!localSingleUser) notFound();
  return <main className={styles.page} id="main"><p><a href={appPath('/local#individual')}>← Local model setup</a></p><SketchSandbox /></main>;
}
