import { useMemo, useState } from "react";
import {
  API,
  AdminLogin,
  AdminNav,
  adminFetch,
  adminHeaders,
  useConfirm,
} from "../components/AdminShared";
import seed from "../data/structuredSpecsSeed.json";

// One-time migration page: fill the structured-spec fields
// (sharedSpecs + per-variant structuredSpecs) for the existing AC
// products, using the drafts extracted from the existing description /
// specs text (see the checklist xlsx). The user asked for this on
// 02/12/2026 ("điền luôn các trường... lấy thông tin từ phần text
// sẵn có").
//
// How it runs: the admin opens this page in a logged-in browser and
// clicks "Áp dụng". The page GETs the full product list, merges the
// seed into it, and PUTs the WHOLE list back — the same save pattern
// the product admin uses (PUT /api/products replaces the whole
// collection, so a partial write is never sent).
//
// Safety:
// - Only EMPTY cells are filled. A value already entered by hand in
//   admin always wins over the seed draft.
// - Re-running is safe (idempotent): cells already filled are left
//   alone, so nothing is overwritten twice.
// - Flagged values (⚠ — the existing text looks inconsistent, e.g.
//   Toshiba BTU 12.200 for both 2HP and 2.5HP) ARE filled, because
//   they are what the text says — but they are listed below in amber
//   so the admin checks them against the catalogue afterwards.
// - Remove this page (and the seed file) after the fill is verified.

function isEmpty(v) {
  return v === undefined || v === null || String(v).trim() === "";
}

function fillEmpty(existing, draft) {
  const out = { ...(existing || {}) };
  let filled = 0;
  for (const [k, v] of Object.entries(draft || {})) {
    if (isEmpty(out[k]) && !isEmpty(v)) {
      out[k] = v;
      filled += 1;
    }
  }
  return { out, filled };
}

export default function AdminApplyStructuredSpecsPage() {
  const [askConfirm, confirmDialog] = useConfirm();
  const [authed, setAuthed] = useState(() => sessionStorage.getItem("qmg_admin") === "1");
  const [status, setStatus] = useState("idle"); // idle | applying | done | error
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const stats = useMemo(() => {
    let fields = 0;
    let flags = 0;
    for (const p of seed.products) {
      fields += Object.keys(p.sharedSpecs || {}).length;
      for (const v of p.variants || []) {
        fields += Object.keys(v.structuredSpecs || {}).length;
        flags += (v.flags || []).length;
      }
      flags += (p.flags || []).length;
    }
    return { products: seed.products.length, fields, flags };
  }, []);

  async function handleApply() {
    const ok = await askConfirm({
      title: "Điền thông số có cấu trúc?",
      message: `Điền ${stats.fields} ô thông số cho ${stats.products} sản phẩm máy lạnh (chỉ điền ô đang trống, giá trị đã nhập tay được giữ nguyên). ${stats.flags} giá trị bị gắn cờ ⚠ sẽ được điền theo đúng text gốc — kiểm tra lại catalogue sau khi áp dụng.`,
      confirmLabel: "Áp dụng",
    });
    if (!ok) return;
    setStatus("applying");
    setError("");
    try {
      const res = await adminFetch(`${API}/api/products`, { headers: adminHeaders() });
      if (!res.ok) throw new Error(`GET /api/products → HTTP ${res.status}`);
      const all = await res.json();
      const list = Array.isArray(all) ? all : [];
      const byId = new Map(seed.products.map((p) => [Number(p.id), p]));
      let filled = 0;
      let productsTouched = 0;
      const next = list.map((p) => {
        const s = byId.get(Number(p.id));
        if (!s) return p;
        let touched = false;
        const out = { ...p };
        if (s.sharedSpecs) {
          const r = fillEmpty(p.sharedSpecs, s.sharedSpecs);
          if (r.filled > 0) {
            out.sharedSpecs = r.out;
            filled += r.filled;
            touched = true;
          }
        }
        if (s.variants) {
          out.variants = (p.variants || []).map((v) => {
            const sv = s.variants.find(
              (x) => (x.label || "").trim() === (v.label || "").trim(),
            );
            if (!sv) return v;
            const r = fillEmpty(v.structuredSpecs, sv.structuredSpecs);
            if (r.filled > 0) {
              filled += r.filled;
              touched = true;
              return { ...v, structuredSpecs: r.out };
            }
            return v;
          });
        }
        if (touched) productsTouched += 1;
        return out;
      });
      const putRes = await adminFetch(`${API}/api/products`, {
        method: "PUT",
        headers: adminHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(next),
      });
      if (!putRes.ok) throw new Error(`PUT /api/products → HTTP ${putRes.status}`);
      setResult({ filled, productsTouched, total: list.length });
      setStatus("done");
    } catch (e) {
      setError(e?.message || "Lỗi không xác định");
      setStatus("error");
    }
  }

  if (!authed) return <AdminLogin onAuth={() => setAuthed(true)} />;

  return (
    <div className="max-w-6xl mx-auto p-6 mt-3">
      <AdminNav title="Điền thông số có cấu trúc" />
      <h1 className="text-xl font-bold mt-4 mb-2">Điền thông số có cấu trúc cho máy lạnh</h1>
      <p className="text-sm text-gray-600 leading-relaxed mb-4">
        Nguồn dữ liệu: bản nháp trích từ mô tả / specs sẵn có của từng sản phẩm
        (file checklist <code>QMG_Checklist_Thong_So_Co_Cau_Truc_2026-12-02.xlsx</code>, ngày {seed.generated}).
        Chỉ điền ô đang trống — giá trị nào đã nhập tay trong admin sẽ được giữ nguyên.
        Chạy lại trang này cũng an toàn (không ghi đè lần 2).
      </p>

      <div className="grid grid-cols-3 gap-3 mb-4">
        <div className="bg-gray-50 rounded-xl p-3 text-center">
          <div className="text-2xl font-bold text-primary">{stats.products}</div>
          <div className="text-xs text-gray-500">sản phẩm</div>
        </div>
        <div className="bg-gray-50 rounded-xl p-3 text-center">
          <div className="text-2xl font-bold text-primary">{stats.fields}</div>
          <div className="text-xs text-gray-500">ô thông số sẽ điền</div>
        </div>
        <div className="bg-amber-50 rounded-xl p-3 text-center">
          <div className="text-2xl font-bold text-amber-600">{stats.flags}</div>
          <div className="text-xs text-gray-500">giá trị cần kiểm tra lại ⚠</div>
        </div>
      </div>

      {stats.flags > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-4 text-sm text-amber-800 leading-relaxed">
          <b>⚠ Giá trị cần kiểm tra lại catalogue sau khi áp dụng</b> (vẫn được điền theo đúng text gốc):
          <ul className="list-disc ml-5 mt-1">
            {seed.products.flatMap((p) => [
              ...(p.flags || []).map((f) => <li key={`${p.id}-s`}>{p.name}: {f}</li>),
              ...(p.variants || []).flatMap((v) =>
                (v.flags || []).map((f) => (
                  <li key={`${p.id}-${v.label}`}>{p.name} ({v.label}): {f}</li>
                )),
              ),
            ])}
          </ul>
        </div>
      )}

      <details className="mb-4 text-sm">
        <summary className="cursor-pointer font-semibold text-gray-700">Xem danh sách {stats.products} sản phẩm</summary>
        <ul className="mt-2 space-y-1 text-gray-600">
          {seed.products.map((p) => (
            <li key={p.id} className="flex justify-between gap-3 border-b border-gray-100 py-1">
              <span className="min-w-0 truncate">{p.name}</span>
              <span className="shrink-0 text-xs text-gray-400">
                chung {Object.keys(p.sharedSpecs || {}).length} ô · theo loại{" "}
                {(p.variants || []).reduce((n, v) => n + Object.keys(v.structuredSpecs || {}).length, 0)} ô
              </span>
            </li>
          ))}
        </ul>
      </details>

      {status === "done" && result && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-4 mb-4 text-sm text-green-800">
          ✅ Đã áp dụng: điền <b>{result.filled} ô</b> cho <b>{result.productsTouched} sản phẩm</b>{" "}
          (tổng {result.total} sản phẩm trong danh mục). Kiểm tra lại trong{" "}
          <a href="/admin/products" className="underline font-semibold">/admin/products</a> — các mục
          “Thông số chung” và “Thông số có cấu trúc” giờ đã có số liệu. Trang so sánh /so-sanh dùng đúng các số này.
        </div>
      )}
      {status === "error" && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-4 text-sm text-red-700">
          ❌ Lỗi: {error}. Kiểm tra lại phiên đăng nhập admin rồi thử lại.
        </div>
      )}

      <button
        type="button"
        onClick={handleApply}
        disabled={status === "applying"}
        className="bg-primary text-white font-bold px-6 py-3 rounded-full hover:bg-primary-dark disabled:opacity-50"
      >
        {status === "applying" ? "Đang áp dụng…" : status === "done" ? "Áp dụng lại (an toàn)" : "Áp dụng cho 16 sản phẩm"}
      </button>
      <p className="text-xs text-gray-400 mt-3">
        Sau khi kiểm chứng xong, trang này sẽ được gỡ khỏi web (chỉ là công cụ nạp dữ liệu 1 lần).
      </p>
      {confirmDialog}
    </div>
  );
}
