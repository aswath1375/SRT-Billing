import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { BillSheet, Paper, SheetData } from './BillSheet';
import { Modal } from './ui';
import { T } from '../lib/lang';

export const usePaper = (): [Paper, (p: Paper) => void] => {
  const [p, setP] = useState<Paper>((localStorage.getItem('srt_paper') as Paper) || 'A4');
  return [p, (v) => { localStorage.setItem('srt_paper', v); setP(v); }];
};

export function PaperToggle({ paper, setPaper }: { paper: Paper; setPaper: (p: Paper) => void }) {
  return (
    <div className="inline-flex overflow-hidden rounded-lg border border-stone-300 text-sm font-semibold">
      {(['A4', 'A5'] as Paper[]).map((p) => (
        <button key={p} onClick={() => setPaper(p)} className={`px-3 py-2 ${paper === p ? 'bg-brand-700 text-white' : 'bg-white text-stone-700'}`}>{p}</button>
      ))}
    </div>
  );
}

/** Preview of an (unsaved) bill. Printing uses a hidden copy attached to <body>. */
export default function BillPreview({ data, onClose }: { data: SheetData; onClose: () => void }) {
  const [paper, setPaper] = usePaper();
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const fit = () => setScale(Math.min(1, (window.innerWidth - 60) / (paper === 'A4' ? 794 : 559)));
    fit(); window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [paper]);
  const w = paper === 'A4' ? 794 : 559, h = paper === 'A4' ? 1123 : 794;
  return (
    <>
      <Modal title={<T en="Bill Preview" ta="பில் முன்னோட்டம்" />} onClose={onClose} wide>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <PaperToggle paper={paper} setPaper={setPaper} />
          <button className="btn-primary" onClick={() => window.print()}>🖨 <T en="Print Bill" ta="பில் அச்சிடு" /></button>
          <span className="text-xs text-stone-500">Save the bill to download a PDF.</span>
        </div>
        <div className="overflow-auto rounded-lg bg-stone-200 p-2">
          <div style={{ width: w * scale, height: h * scale }}>
            <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left', width: w }} className="shadow-lg"><BillSheet data={data} paper={paper} printArea={false} /></div>
          </div>
        </div>
      </Modal>
      {createPortal(
        <div className="print-copy"><style>{`@page{size:${paper};margin:0}`}</style><BillSheet data={data} paper={paper} /></div>, document.body)}
    </>
  );
}
