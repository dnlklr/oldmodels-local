import {appPath} from '../../lib/app-path';
import styles from './audio.module.css';
import { localSingleUser } from '../../../lib/accounts-config';

export function MediaTabs({current}:{current:'Image'|'Audio'|'Video'|'Text'}) {
  return <nav className={styles.tabs} aria-label="Archive medium">
    {(localSingleUser ? ['Image','Audio','Video','Text'] : ['Image','Audio','Video']).map(name=>
      <a key={name} href={appPath(name==='Image'?'/':'/'+name.toLowerCase())}
        aria-current={name===current?'page':undefined}>{name}</a>)}
    <a href={appPath('/media')}>My media</a>
    {current !== 'Text' && <a className={styles.archiveLink} href={appPath('/archive/'+current.toLowerCase())}>{current} timeline ↗</a>}
  </nav>;
}
