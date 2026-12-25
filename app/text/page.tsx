import {notFound} from 'next/navigation';
import {localSingleUser} from '../../lib/accounts-config';
import {MediaTabs} from '../../web/features/audio/MediaTabs';
import styles from '../../web/features/audio/audio.module.css';
import {DaughterSandbox} from '../../web/features/text/DaughterSandbox';

export const metadata = {title:'Text sandbox — Old Models Local',description:'Run the preserved Daughter poetry model locally.'};
export const dynamic = 'force-dynamic';

export default function TextPage() {
  if (!localSingleUser) notFound();
  return <main className={styles.page} id="main">
    <MediaTabs current="Text" />
    <DaughterSandbox />
  </main>;
}
