import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/fredoka/400.css';
import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import '@fontsource/andika/400.css';
import '@fontsource/andika/700.css';
import './styles.css';
import './teacher/teacher.css';
import { App } from './App';
import { unlockAudio } from './lib/sound';

// Browsers allow sound only after a tap or key press: unlock on the first one, wherever it is.
addEventListener('pointerdown', unlockAudio, { once: true, capture: true });
addEventListener('keydown', unlockAudio, { once: true, capture: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
