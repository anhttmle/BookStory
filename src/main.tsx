import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/manrope/wght.css';
import '@fontsource-variable/newsreader/wght.css';
import '@fontsource-variable/newsreader/wght-italic.css';
import '@fontsource-variable/fraunces/wght.css';
import '@fontsource-variable/archivo/wght.css';
import '@fontsource/dm-serif-display/400.css';
import '@fontsource-variable/jetbrains-mono/wght.css';
import './styles.css';
import Root from './Root';

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
