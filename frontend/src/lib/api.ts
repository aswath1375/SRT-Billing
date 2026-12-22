import axios from 'axios';

export const api = axios.create({ baseURL: import.meta.env.VITE_API_BASE_URL || '/api' });
const KEY = 'srt_token';
export const getToken = () => localStorage.getItem(KEY);
export const setToken = (t: string | null) => (t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY));

api.interceptors.request.use((cfg) => {
  const t = getToken();
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});
api.interceptors.response.use((r) => r, (e) => {
  if (e.response?.status === 401 && !String(e.config?.url).includes('/auth/login')) {
    setToken(null);
    window.dispatchEvent(new Event('srt-logout'));
  }
  return Promise.reject(e);
});

export function errMsg(e: unknown): string {
  const x = e as { response?: { data?: { error?: string } | Blob }; message?: string };
  const d = x.response?.data;
  if (d && typeof d === 'object' && 'error' in d && typeof (d as { error?: string }).error === 'string') return (d as { error: string }).error;
  if (!x.response) return 'Cannot reach the server. Check your connection.';
  return x.message || 'Something went wrong';
}

/** Download a file (Excel / JSON backup) with the login token attached */
export async function download(url: string, params: Record<string, unknown>, filename: string) {
  const r = await api.get(url, { params, responseType: 'blob' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(r.data);
  a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export interface Customer { id: number; name: string; village: string; phone: string; opening_balance: string; total_purchases: string; total_payments: string; outstanding: string }
export interface BillRow { id: number; bill_no: number; bill_date: string; customer_id: number; customer_name: string; village: string; previous_balance: string; bill_total: string; payment: string; total_balance: string; total_bags: string }
export interface BillItem { line_no: number; vegetable_name: string; rate: string; weight: string; bags: string; amount: string }
export interface BillFull extends BillRow { total_weight: string; notes: string; items: BillItem[] }
export interface Vegetable { id: number; name_ta: string; name_en: string }
export interface LedgerRow { id: number; entry_date: string; entry_type: string; amount: string; note: string; bill_id: number | null; bill_no: number | null; running_balance: string }
