import { createRoot } from 'react-dom/client';
import { loadSite } from '~/shared/config/site';
import { followPreferences } from '~/shared/lib/language';
import { App } from './App';
import { NotLoaded } from './NotLoaded';
import './styles.css';

followPreferences();
const root = createRoot(document.querySelector('#site')!);
loadSite().then(
  () => root.render(<App />),
  (error: Error) => {
    console.error(error);
    root.render(<NotLoaded />);
  },
);
