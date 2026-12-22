import { forwardRef } from 'react';
import { ddmmyy } from '../lib/money';

export type Paper = 'A4' | 'A5';
export interface SheetData {
  bill_no: string | number; date: string; customer_name: string; village: string;
  items: { rate: string; name: string; weight: string; bags: string; amount: string }[];
  total_weight: string; total_bags: string; total_amount: string;
  previous: string; payment: string; balance: string;
}

const GREEN = '#3B6B2A', DK = '#355E2B', BLUE = '#2A48B0', RED = '#B5352B';
const line = `0.07em solid ${GREEN}`;
const tamil = "'Noto Sans Tamil','Latha','Nirmala UI',sans-serif";
const serif = "'Times New Roman','Noto Serif Tamil',serif";

/** The printed SRT & Co. bill. All sizes are in `em`, so A4 and A5 are the same design at two scales. */
export const BillSheet = forwardRef<HTMLDivElement, { data: SheetData; paper: Paper; minRows?: number; printArea?: boolean }>(
  function BillSheet({ data, paper, minRows, printArea = true }, ref) {
    const a4 = paper === 'A4';
    const rowsMin = minRows ?? (a4 ? 18 : 12);
    const blanks = Math.max(0, rowsMin - data.items.length);
    const cols = ['13%', '35%', '15%', '13%', '24%'];
    const cell = (extra: React.CSSProperties = {}): React.CSSProperties => ({ borderLeft: line, borderRight: line, padding: '0.2em 0.5em', fontFamily: tamil, color: BLUE, height: '1.75em', lineHeight: 1.25, ...extra });
    return (
      <div ref={ref} className={printArea ? 'print-area' : undefined} style={{
        width: a4 ? '210mm' : '148mm', minHeight: a4 ? '297mm' : '210mm', fontSize: a4 ? 15 : 10.6, background: '#fff',
        boxSizing: 'border-box', padding: a4 ? '9mm 11mm' : '6mm 8mm', fontFamily: 'Arial, Helvetica, sans-serif', color: '#222', position: 'relative',
        display: 'flex', flexDirection: 'column',
      }}>
        <div style={{ textAlign: 'center', fontFamily: tamil, color: GREEN, fontWeight: 700, fontSize: '0.95em' }}>ஸ்ரீ முருகன் துணை</div>

        {/* header */}
        <div style={{ display: 'flex', alignItems: 'flex-start', marginTop: '0.3em' }}>
          <img src="/murugan.jpg" alt="" style={{ width: '8.2em', height: '10.6em', objectFit: 'cover', flex: 'none' }} />
          <div style={{ flex: 1, textAlign: 'center', paddingTop: '1.2em' }}>
            <img src="/logo.png" alt="SRT & Co." style={{ width: '17em', display: 'inline-block' }} />
            <div style={{ fontFamily: serif, fontWeight: 700, color: DK, fontSize: '1.1em', marginTop: '0.5em' }}>VEGETABLE COMMISSION AGENT.</div>
            <div style={{ fontFamily: serif, fontWeight: 700, color: DK, fontSize: '0.82em', lineHeight: 1.25 }}>ODDANCHATRAM , GANDHIMARKET<br />THANGACHIYAMMAPATTI</div>
          </div>
          <div style={{ flex: 'none', textAlign: 'right', fontWeight: 700, color: DK, fontSize: '0.75em', lineHeight: 1.4, width: '10.5em' }}>
            Elango : 73731 96666<br />Senthil : 99423 48899
          </div>
        </div>

        {/* customer box */}
        <div style={{ border: line, marginTop: '0.6em', padding: '0.3em 0.6em', fontFamily: tamil }}>
          {[
            ['திரு.', data.customer_name, 'எண்:', String(data.bill_no), true],
            ['ஊர்.', data.village, 'தேதி:', ddmmyy(data.date), false],
          ].map(([l1, v1, l2, v2, big], i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'flex-end', minHeight: '1.9em' }}>
              <span style={{ width: '3.4em', fontSize: '0.85em', color: '#333' }}>{l1}</span>
              <span style={{ flex: 1, borderBottom: '0.06em dotted #666', color: BLUE, fontSize: big ? '1.15em' : '1.05em', paddingBottom: '0.05em', minHeight: '1.2em' }}>{v1}</span>
              <span style={{ width: '3.6em', textAlign: 'right', paddingRight: '0.5em', fontSize: '0.85em', color: '#333' }}>{l2}</span>
              <span style={{ width: '8em', color: BLUE, fontSize: '1.1em' }}>{v2}</span>
            </div>
          ))}
        </div>

        {/* items */}
        <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', marginTop: '0.7em', border: line }}>
          <colgroup>{cols.map((w, i) => <col key={i} style={{ width: w }} />)}</colgroup>
          <thead>
            <tr style={{ borderBottom: `0.14em solid ${DK}` }}>
              {['ரேட் ₹/KG', 'விபரம்', 'எடை KG', 'மூடை', 'தொகை'].map((h) => (
                <th key={h} style={{ ...cell({ color: RED, fontWeight: 600, textAlign: 'center', height: '2.1em', fontSize: '0.95em' }) }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.items.map((it, i) => (
              <tr key={i}>
                <td style={cell({ textAlign: 'right' })}>{it.rate}</td>
                <td style={cell({ textAlign: 'left' })}>{it.name}</td>
                <td style={cell({ textAlign: 'center' })}>{it.weight}</td>
                <td style={cell({ textAlign: 'center' })}>{it.bags}</td>
                <td style={cell({ textAlign: 'right' })}>{it.amount}</td>
              </tr>
            ))}
            {Array.from({ length: blanks }).map((_, i) => (
              <tr key={'b' + i}>{cols.map((_, k) => <td key={k} style={cell()}>&nbsp;</td>)}</tr>
            ))}
            <tr style={{ borderTop: line }}>
              <td colSpan={2} style={cell({ height: '2em' })} />
              <td style={cell({ textAlign: 'center', borderLeft: line, borderRight: 'none' })}>{data.total_weight}</td>
              <td style={cell({ textAlign: 'center', borderLeft: 'none', borderRight: 'none' })}>{data.total_bags}</td>
              <td style={cell({ textAlign: 'right', borderLeft: 'none', fontWeight: 700 })}>{data.total_amount}</td>
            </tr>
            {([['Previous Balance', data.previous, false], ['Payment', data.payment, false], ['Total Balance', data.balance, true]] as const).map(([label, val, big]) => (
              <tr key={label} style={{ borderTop: label === 'Previous Balance' ? line : undefined }}>
                <td colSpan={2} style={{ ...cell({ textAlign: 'right', fontFamily: serif, fontWeight: 700, fontSize: '1.05em', height: big ? '2.5em' : '2em' }) }}>{label}</td>
                <td colSpan={3} style={{ ...cell({ textAlign: 'right', fontWeight: big ? 700 : 400, fontSize: big ? '1.45em' : '1.05em', borderTop: label === 'Previous Balance' ? undefined : line, height: big ? '2.5em' : '2em' }) }}>{val}</td>
              </tr>
            ))}
            <tr><td colSpan={5} style={{ borderTop: line, height: 0, padding: 0 }} /></tr>
          </tbody>
        </table>

        {/* signature + footer */}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 'auto', paddingTop: a4 ? '3.2em' : '2em', fontSize: '0.78em', color: '#444' }}>
          <div style={{ textAlign: 'center', width: '14em' }}>
            <div style={{ borderTop: '0.06em solid #555', paddingTop: '0.25em', fontFamily: tamil }}>வாடிக்கையாளர் கையொப்பம்<br />Customer Signature</div>
          </div>
          <div style={{ textAlign: 'center', width: '14em' }}>
            <div style={{ borderTop: '0.06em solid #555', paddingTop: '0.25em' }}>For SRT &amp; Co.<br />Authorised Signature</div>
          </div>
        </div>
        <div style={{ textAlign: 'center', fontFamily: tamil, color: GREEN, fontWeight: 700, marginTop: '1.1em', fontSize: '1em' }}>நன்றி! மீண்டும் வருக.</div>
      </div>
    );
  });
