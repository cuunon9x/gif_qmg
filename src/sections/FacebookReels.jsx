import { useEffect } from 'react'
import useInView from '../hooks/useInView'
import { useCatalog } from '../context/CatalogContext'
import { DEFAULT_REELS } from '../lib/siteContent'

function ReelCard({ reel }) {
  const url = reel.reelUrl || `https://www.facebook.com/reel/${reel.id}`
  const src = `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&show_text=false&width=500`
  return (
    <article className="w-[220px] sm:w-[240px] shrink-0 snap-start bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-col">
      <iframe
        src={src}
        title={reel.title}
        className="w-full aspect-[9/16] border-0 overflow-hidden bg-gray-100"
        loading="lazy"
        scrolling="no"
        frameBorder="0"
        allowFullScreen
        allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
      />
      <div className="p-3 flex flex-col gap-1 flex-1">
        <h3 className="font-semibold text-sm text-gray-800 leading-snug line-clamp-2">{reel.title}</h3>
        <p className="text-xs text-gray-400">{reel.views} · Facebook</p>
      </div>
    </article>
  )
}

export default function FacebookReels() {
  const [headRef, headIn] = useInView()
  const { reels, refreshSiteContent } = useCatalog()
  // Admin-managed content, refreshed live on every visit (no redeploy needed).
  useEffect(() => { refreshSiteContent() }, [])
  const list = reels.length ? reels : DEFAULT_REELS

  return (
    <section className="py-10 bg-white border-y border-gray-100">
      <div className="max-w-7xl mx-auto px-4">
        <div ref={headRef} className={`text-center mb-8 fade-up ${headIn ? 'in-view' : ''}`}>
          <span className="text-primary font-semibold text-xs uppercase tracking-widest">Video thực tế</span>
          <h2 className="text-2xl md:text-3xl font-bold mt-1 text-gray-800">Xem QMG trên Facebook</h2>
          <p className="text-gray-500 text-sm mt-3 leading-relaxed max-w-2xl mx-auto">
            Video lắp đặt, giao hàng và giới thiệu máy lạnh thực tế tại cửa hàng — xem ngay trên trang,
            bấm vào video để phát.
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4">
        <div className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
          {list.map((reel) => (
            <ReelCard key={reel.id} reel={reel} />
          ))}
        </div>

        <div className="text-center mt-6">
          <a
            href="https://www.facebook.com/qmghvac/reels/"
            target="_blank"
            rel="noreferrer"
            className="inline-block bg-primary text-white font-bold px-6 py-3 rounded-full text-sm shadow hover:bg-primary-dark transition-colors"
          >
            Xem thêm trên Facebook
          </a>
        </div>
      </div>
    </section>
  )
}
