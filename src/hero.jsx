import React, {useEffect, useRef} from 'react';
import {createRoot} from 'react-dom/client';
import {Player} from '@remotion/player';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';

const huruf = 'Andika, Nunito, "Segoe UI", sans-serif';
const WARNA = ['#2563EB', '#C2410C', '#15803D', '#7E22CE', '#BE185D'];

/* Melati, maskot buatan sendiri (Yasmin = bunga melati) */
const Melati = ({frame}) => {
  const kedip = frame % 75 > 69 ? 0.12 : 1;
  return (
    <svg viewBox="-110 -110 220 220" width="210" height="210">
      <g transform={`rotate(${Math.sin(frame / 22) * 8})`}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <ellipse key={i} cx="0" cy="-64" rx="30" ry="44" fill="#fff" stroke="#A7D7B8" strokeWidth="4" transform={`rotate(${i * 60})`} />
        ))}
      </g>
      <circle r="50" fill="#FDE047" />
      {[-18, 18].map((x) => <ellipse key={x} cx={x} cy="-8" rx="7" ry={10 * kedip} fill="#1F2937" />)}
      {[-32, 32].map((x) => <circle key={x} cx={x} cy="12" r="8" fill="#FB7185" opacity="0.6" />)}
      <path d="M-20 14Q0 38 20 14" fill="none" stroke="#1F2937" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
};

const Pembuka = () => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const muncul = (mulai) => spring({frame: frame - mulai, fps, config: {damping: 9, stiffness: 120}});
  const pudar = interpolate(frame, [durationInFrames - 20, durationInFrames - 1], [1, 0], {extrapolateLeft: 'clamp'});
  const kata = (teks, mulai, ukuran) => (
    <div style={{display: 'flex', justifyContent: 'center', fontSize: ukuran, fontWeight: 700, lineHeight: 1.15}}>
      {[...teks].map((h, i) => (
        <span key={i} style={{display: 'inline-block', whiteSpace: 'pre', color: WARNA[i % WARNA.length],
          transform: `translateY(${(1 - muncul(mulai + i * 2)) * -60}px) scale(${muncul(mulai + i * 2)})`}}>{h}</span>
      ))}
    </div>
  );
  return (
    <AbsoluteFill style={{background: 'linear-gradient(#BAE6FD, #FFF9EF 75%)', fontFamily: huruf, overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: 36, top: 30, fontSize: 90, transform: `rotate(${frame}deg)`}}>☀️</div>
      {[[60, 0.9, 0], [170, 0.6, 420], [330, 0.5, 200]].map(([y, v, x], i) => (
        <div key={i} style={{position: 'absolute', top: y, left: ((x + frame * v) % 960) - 130, fontSize: 80, opacity: 0.9}}>☁️</div>
      ))}
      {['🎈', '⭐', '🦋', '🎈'].map((e, i) => (
        <div key={i} style={{position: 'absolute', left: [70, 690, 630, 725][i] + Math.sin(frame / 15 + i) * 16,
          top: [300, 90, 250, 370][i] + Math.sin(frame / 20 + i * 2) * 22, fontSize: 52}}>{e}</div>
      ))}
      <AbsoluteFill style={{opacity: pudar, alignItems: 'center', paddingTop: 24}}>
        <div style={{transform: `scale(${muncul(0)}) translateY(${-Math.abs(Math.sin(frame / 12)) * 14}px)`}}><Melati frame={frame} /></div>
        {kata('Rumah Belajar', 12, 70)}
        {kata('Yasmin', 40, 96)}
        <div style={{display: 'flex', gap: 22, marginTop: 14}}>
          {[['📖', 'Baca', '#FBCFE8'], ['✏️', 'Tulis', '#FDE68A'], ['🔢', 'Hitung', '#BBF7D0']].map(([ikon, nama, warna], i) => (
            <div key={nama} style={{background: warna, borderRadius: 24, padding: '8px 26px', fontSize: 34, fontWeight: 700, color: '#1F2937',
              boxShadow: '0 6px 0 rgba(31,41,55,.15)',
              transform: `scale(${muncul(60 + i * 8)}) rotate(${Math.sin(frame / 10 + i * 2) * 4}deg)`}}>{ikon} {nama}</div>
          ))}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Sapaan = () => {
  const ref = useRef(null);
  const diam = matchMedia('(prefers-reduced-motion: reduce)').matches;
  useEffect(() => {
    const atur = () => {
      if (!ref.current) return;
      if (document.getElementById('sapaan').hidden || diam) ref.current.pause();
      else ref.current.play();
    };
    addEventListener('sapaan', atur);
    atur();
    return () => removeEventListener('sapaan', atur);
  }, []);
  return (
    <Player ref={ref} component={Pembuka} durationInFrames={300} fps={30} compositionWidth={800} compositionHeight={600}
      loop autoPlay={!diam} initialFrame={diam ? 150 : 0} controls={false} clickToPlay={false} initiallyMuted
      numberOfSharedAudioTags={0} style={{width: '100%'}} />
  );
};

createRoot(document.getElementById('animasi')).render(<Sapaan />);
