// Lightweight dataLayer helper for Google Tag Manager / GA4 events.
// GTM creates window.dataLayer on every page; these pushes are harmless
// when GTM is absent (they just queue on a plain array).

export function trackEvent(event, params = {}) {
  try {
    window.dataLayer = window.dataLayer || []
    window.dataLayer.push({ event, ...params })
  } catch {}
}

export function toEcommerceItem(item, qty) {
  const quantity = qty || item?.qty || 1
  const price = typeof item?.priceNum === 'number' ? item.priceNum : 0
  return {
    item_id: item?.slug || item?.cartKey || '',
    item_name: item?.name || '',
    item_variant: item?.variantLabel || '',
    price,
    quantity,
  }
}

export function trackAddToCart(product, qty = 1) {
  const item = toEcommerceItem(product, qty)
  trackEvent('add_to_cart', {
    ecommerce: { currency: 'VND', value: item.price * item.quantity, items: [item] },
  })
}

export function trackBeginCheckout(items) {
  const list = (items || []).map((i) => toEcommerceItem(i))
  const value = list.reduce((s, i) => s + i.price * i.quantity, 0)
  trackEvent('begin_checkout', { ecommerce: { currency: 'VND', value, items: list } })
}

export function trackPurchase({ transactionId, items, value }) {
  const list = (items || []).map((i) => toEcommerceItem(i))
  trackEvent('purchase', {
    ecommerce: {
      transaction_id: transactionId || '',
      currency: 'VND',
      value: typeof value === 'number' ? value : list.reduce((s, i) => s + i.price * i.quantity, 0),
      items: list,
    },
  })
}

export function trackGenerateLead() {
  trackEvent('generate_lead')
}
