import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { spustitMereni } from './ui/telemetrie';
import { Zachrana } from './ui/zachrana';
import { odlozitSezeni } from './net/sezeni';

spustitMereni();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Zachrana onUvod={odlozitSezeni}>
      <App />
    </Zachrana>
  </StrictMode>,
);
