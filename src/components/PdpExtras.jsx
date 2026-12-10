import { useEffect, useState } from 'react'
import { submitWeb3Forms } from '../lib/web3forms'
import UiIcon from './UiIcon'

// B1 — "QMG cam kết": compact box, ONLY facts already stated in the
// policy blocks on the PDP (warranty / install / shipping). No prices,
// fees or new promises.
const COMMITMENTS = [
  '100% hàng chính hãng — bảo hành toàn quốc, hãng xuống kiểm tra tại nhà',
  'Miễn phí lắp đặt cơ bản tại TP.HCM (Bình Dương) khi đã có sẵn đường nước thoát',
  'Đổi trả nhanh chỉ cần SĐT mua hàng',
  'Quay video khi nhận/khui hàng để được hỗ trợ đổi trả nhanh nhất',
]

export function QmgCommitment() {
  return (
    <div className="mt-4 rounded-2xl border border-primary/20 bg-primary-light/60 p-4">
      <h3 className="font-bold text-gray-800 text-sm mb-2.5"><UiIcon name="check-circle" className="mr-1.5 h-4 w-4 text-primary" />QMG cam kết</h3>
      <ul className="space-y-2">
        {COMMITMENTS.map((item) => (
          <li key={item} className="flex items-start gap-2 text-xs sm:text-sm text-gray-700 leading-relaxed">
            <span className="text-primary font-bold mt-0.5 shrink-0">✓</span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

// B2 — Hỏi & đáp: answers use ONLY facts already on the site
// (install / shipping / warranty policy blocks on this page).
const QA_ITEMS = [
  {
    q: 'Giá đã bao gồm công lắp đặt và vật tư chưa?',
    a: 'Miễn phí lắp đặt cơ bản tại TP.HCM (Bình Dương) nếu khách hàng đã có sẵn đường nước thoát; có tính phí nếu phát sinh đi đường nước. Khách hàng có nhu cầu lắp đặt có tính phí, vui lòng liên hệ chatbot để được báo giá và thời gian lắp đặt chi tiết.',
  },
  {
    q: 'Giao hàng khu vực nào, có miễn phí không?',
    a: 'Khu vực TP.HCM (Bình Dương): miễn phí giao hàng, thời gian giao hàng trong ngày hoặc 1–3 ngày tùy sản phẩm và khu vực giao hàng. Một số khu vực TP.HCM (Bình Dương) – tỉnh lân cận: khách hàng liên hệ chatbot để được báo phí cụ thể.',
  },
  {
    q: 'Bảo hành như thế nào?',
    a: 'Toàn bộ sản phẩm do Điện Lạnh Quang Minh bán ra 100% là hàng chính hãng, bảo hành toàn quốc; khi có lỗi sản phẩm, hãng sẽ xuống kiểm tra bảo hành trực tiếp tại nhà. Mỗi sản phẩm có thời gian bảo hành và chính sách bảo hành khác nhau theo quy định của hãng.',
  },
]

// B2 — Hỏi & đáp: accordion with 3 pre-written Q&As from policy text.
// The "Đặt câu hỏi" form is PdpAskForm (right column of the PDP Q&A
// section) and the satisfaction survey is PdpSurvey.
export function PdpQA() {
  const [openIndex, setOpenIndex] = useState(0)

  return (
    <div>
      <h2 className="text-xl font-bold text-gray-800 mb-6">Hỏi &amp; đáp</h2>
      <div className="space-y-3">
        {QA_ITEMS.map((item, i) => (
          <div key={item.q} className="rounded-2xl border border-gray-200 bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => setOpenIndex(openIndex === i ? null : i)}
              className="w-full flex items-center justify-between gap-3 text-left px-4 sm:px-5 py-4"
              aria-expanded={openIndex === i}
            >
              <span className="font-semibold text-sm text-gray-800">{item.q}</span>
              <span className="text-primary font-bold shrink-0">{openIndex === i ? '▲' : '▼'}</span>
            </button>
            {openIndex === i && (
              <p className="px-4 sm:px-5 pb-4 text-sm text-gray-600 leading-relaxed">{item.a}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

// B2 — "Đặt câu hỏi" form (right column of the PDP Q&A section).
// Sends via Web3Forms; the 3 pre-written Q&As live in PdpQA.
export function PdpAskForm({ product }) {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [question, setQuestion] = useState('')
  const [status, setStatus] = useState('idle') // idle | sending | sent | error
  const [error, setError] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    if (!question.trim()) {
      setError('Vui lòng nhập câu hỏi của bạn.')
      return
    }
    setStatus('sending')
    setError('')
    try {
      const result = await submitWeb3Forms({
        subject: `QMG HVAC – Câu hỏi về sản phẩm – ${product.name}`,
        name: name.trim(),
        phone: phone.trim(),
        question: question.trim(),
        product: product.name,
        slug: product.slug,
      })
      if (result.ok) setStatus('sent')
      else {
        setStatus('error')
        setError(result.message || 'Gửi thất bại. Vui lòng thử lại sau hoặc liên hệ chatbot.')
      }
    } catch {
      setStatus('error')
      setError('Gửi thất bại. Vui lòng thử lại sau hoặc liên hệ chatbot.')
    }
  }

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5">
      <h3 className="font-bold text-gray-800 text-sm mb-1">Đặt câu hỏi</h3>
      <p className="text-xs text-gray-500 mb-4">
        Bạn còn thắc mắc về sản phẩm này? Gửi câu hỏi, QMG sẽ liên hệ lại để tư vấn.
      </p>
      {status === 'sent' ? (
        <p className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-xl px-4 py-3">
          ✓ Cảm ơn bạn đã gửi câu hỏi! QMG sẽ liên hệ lại để tư vấn cho bạn.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Họ tên (không bắt buộc)"
              className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30"
            />
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Số điện thoại (không bắt buộc)"
              className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>
          <textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Câu hỏi của bạn về sản phẩm này *"
            rows={3}
            required
            className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30 resize-y"
          />
          {status === 'error' && error && (
            <p className="text-sm text-red-600">{error}</p>
          )}
          <button
            type="submit"
            disabled={status === 'sending'}
            className="bg-primary text-white font-bold py-2.5 px-6 rounded-full text-sm shadow hover:bg-primary-dark transition-colors disabled:opacity-60"
          >
            {status === 'sending' ? 'Đang gửi...' : 'Gửi câu hỏi'}
          </button>
        </form>
      )}
    </div>
  )
}

// B3 — 1-question satisfaction survey. Vote is remembered in localStorage
// per product slug so the widget is not shown again after voting.
export function PdpSurvey({ product }) {
  const storageKey = `qmg_pdp_survey_${product.slug}`
  const [voted, setVoted] = useState(null)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    try {
      setVoted(window.localStorage.getItem(storageKey))
    } catch {
      setVoted(null)
    }
  }, [storageKey])

  async function vote(answer) {
    if (sending) return
    setSending(true)
    setError('')
    try {
      const result = await submitWeb3Forms({
        subject: `QMG HVAC – Khảo sát hài lòng – ${product.name}`,
        answer,
        product: product.name,
        slug: product.slug,
      })
      if (result.ok) {
        try {
          window.localStorage.setItem(storageKey, answer)
        } catch {
          // localStorage unavailable — still show the thank-you state
        }
        setVoted(answer)
      } else {
        setError(result.message || 'Không gửi được khảo sát lúc này, vui lòng thử lại sau.')
      }
    } catch {
      setError('Không gửi được khảo sát lúc này, vui lòng thử lại sau.')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5">
      {voted ? (
            <p className="text-sm text-gray-700">
              ✓ Cảm ơn bạn đã chia sẻ ý kiến! Phản hồi của bạn giúp QMG cải thiện trang sản phẩm tốt hơn.
            </p>
          ) : (
            <>
              <p className="font-semibold text-sm text-gray-800 mb-3">
                Bạn có hài lòng với trang sản phẩm này không?
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => vote('Hài lòng')}
                  disabled={sending}
                  className="bg-primary text-white font-bold py-2.5 px-6 rounded-full text-sm shadow hover:bg-primary-dark transition-colors disabled:opacity-60"
                >
                  <UiIcon name="thumbs-up" className="mr-1.5 h-4 w-4" />Hài lòng
                </button>
                <button
                  type="button"
                  onClick={() => vote('Không hài lòng')}
                  disabled={sending}
                  className="bg-white text-gray-700 font-bold py-2.5 px-6 rounded-full text-sm border-2 border-gray-300 hover:border-primary hover:text-primary transition-colors disabled:opacity-60"
                >
                  <UiIcon name="thumbs-down" className="mr-1.5 h-4 w-4" />Không hài lòng
                </button>
              </div>
              {error && <p className="text-sm text-red-600 mt-3">{error}</p>}
            </>
          )}
    </div>
  )
}

// B4 — "Báo khi giảm giá": inline form (email or phone) to be notified
// if this product's price drops. No discount or future price is promised.
export function PriceAlert({ product }) {
  const [open, setOpen] = useState(false)
  const [contact, setContact] = useState('')
  const [status, setStatus] = useState('idle') // idle | sending | sent | error
  const [error, setError] = useState('')

  function isValidContact(value) {
    const v = value.trim()
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return true
    const digits = v.replace(/\D/g, '')
    return digits.length >= 9 && digits.length <= 12
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!isValidContact(contact)) {
      setError('Vui lòng nhập email hoặc số điện thoại hợp lệ.')
      return
    }
    setStatus('sending')
    setError('')
    try {
      const result = await submitWeb3Forms({
        subject: `QMG HVAC – Báo khi giảm giá – ${product.name}`,
        contact: contact.trim(),
        product: product.name,
        slug: product.slug,
      })
      if (result.ok) setStatus('sent')
      else {
        setStatus('error')
        setError(result.message || 'Gửi thất bại. Vui lòng thử lại sau.')
      }
    } catch {
      setStatus('error')
      setError('Gửi thất bại. Vui lòng thử lại sau.')
    }
  }

  if (status === 'sent') {
    return (
      <p className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-xl px-4 py-3 mb-4">
        ✓ Đã đăng ký! QMG sẽ báo cho bạn qua {contact.trim()} khi giá sản phẩm này giảm.
      </p>
    )
  }

  return (
    <div className="mb-4">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 text-sm font-semibold text-primary border border-primary/40 bg-white hover:bg-primary-light rounded-full px-4 py-2 transition-colors"
        >
          <UiIcon name="bell" className="h-4 w-4" />Báo khi giảm giá
        </button>
      ) : (
        <form onSubmit={handleSubmit} className="rounded-2xl border border-gray-200 bg-gray-50 p-4 max-w-md">
          <p className="text-sm font-semibold text-gray-800 mb-1">Báo khi giảm giá</p>
          <p className="text-xs text-gray-500 mb-3">
            Nhập email hoặc số điện thoại, QMG sẽ báo cho bạn khi giá sản phẩm này giảm.
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="Email hoặc số điện thoại"
              className="flex-1 border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30 bg-white"
            />
            <button
              type="submit"
              disabled={status === 'sending'}
              className="bg-primary text-white font-bold py-2.5 px-5 rounded-full text-sm shadow hover:bg-primary-dark transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              {status === 'sending' ? 'Đang gửi...' : 'Đăng ký'}
            </button>
          </div>
          {status === 'error' && error && (
            <p className="text-sm text-red-600 mt-2">{error}</p>
          )}
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="mt-2 text-xs text-gray-500 hover:text-primary hover:underline"
          >
            Đóng
          </button>
        </form>
      )}
    </div>
  )
}
