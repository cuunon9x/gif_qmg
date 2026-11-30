import { Link } from 'react-router-dom'
import useInView from '../hooks/useInView'

const PROJECTS = [
  {
    id: 'vinfast-minh-quan',
    title: 'Lắp máy lạnh Funiki 1.5HP tại xưởng sửa chữa VinFast Minh Quân',
    date: '12/09/2026',
    reelUrl: 'https://www.facebook.com/reel/28106749032349974',
    desc: 'Một công trình thực tế được Điện lạnh Quang Minh trực tiếp thi công và lắp đặt. Từ khâu lựa chọn máy đến hoàn thiện, đội ngũ kỹ thuật chú trọng lắp đặt đúng kỹ thuật, gọn gàng và phù hợp với không gian thực tế.',
  },
  {
    id: 'may-lanh-am-tran',
    title: 'Giải pháp máy lạnh âm trần cho showroom, nhà hàng, khách sạn, văn phòng',
    date: '23/10/2026',
    reelUrl: 'https://www.facebook.com/reel/2495183597630707',
    desc: 'Luồng gió phân phối nhiều hướng, mang lại cảm giác dễ chịu. Thiết kế âm trần gọn gàng, tiết kiệm diện tích, giữ không gian kinh doanh thông thoáng và hiện đại.',
  },
  {
    id: 'tcl-65-inch',
    title: 'Giao và lắp đặt TV TCL 65 inch tại nhà khách',
    date: '24/11/2026',
    reelUrl: 'https://www.facebook.com/reel/1848614049613393',
    desc: 'Đội ngũ kỹ thuật cẩn thận trong từng khâu: tư vấn kích thước màn hình phù hợp, vận chuyển an toàn, đến lắp đặt gọn gàng, thẩm mỹ tại nhà khách.',
  },
  {
    id: 'thi-cong-lap-dat',
    title: 'Thi công lắp đặt máy lạnh: từ tư vấn đến hoàn thiện',
    date: '29/11/2026',
    reelUrl: 'https://www.facebook.com/reel/1722414412723141',
    desc: 'Từ tư vấn chọn máy đến thi công lắp đặt, đội ngũ kỹ thuật thực hiện cẩn thận, gọn gàng, giúp máy lạnh sớm đi vào hoạt động.',
  },
]

const PHOTOS = [
  {
    src: '/projects/giao-hang-xe-may-1.jpg',
    caption: 'Giao máy tận nơi bằng xe máy',
    date: '28/11/2026',
  },
  {
    src: '/projects/bao-duong-may-lanh.jpg',
    caption: 'Bảo dưỡng, vệ sinh máy lạnh định kỳ',
    date: '26/11/2026',
  },
  {
    src: '/projects/kho-hang-junger.jpg',
    caption: 'Hàng về kho: máy hút mùi Junger HRJ-701',
    date: '28/11/2026',
  },
]

function FacebookReel({ url, title }) {
  const src = `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&show_text=false&width=500`
  return (
    <iframe
      src={src}
      title={title}
      className="w-full aspect-[9/16] border-0 overflow-hidden bg-gray-100"
      loading="lazy"
      scrolling="no"
      frameBorder="0"
      allowFullScreen
      allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
    />
  )
}

function ProjectCard({ p }) {
  const [ref, inView] = useInView()
  return (
    <article ref={ref} className={`fade-up ${inView ? 'in-view' : ''} bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-col`}>
      <FacebookReel url={p.reelUrl} title={p.title} />
      <div className="p-5 flex flex-col gap-2 flex-1">
        <p className="text-xs text-gray-400">{p.date}</p>
        <h3 className="font-bold text-gray-800 leading-snug">{p.title}</h3>
        <p className="text-sm text-gray-600 leading-relaxed flex-1">{p.desc}</p>
        <a
          href={p.reelUrl}
          target="_blank"
          rel="noreferrer"
          className="text-sm font-semibold text-primary hover:text-primary-dark transition-colors"
        >
          Xem video trên Facebook →
        </a>
      </div>
    </article>
  )
}

export default function ProjectsPage() {
  const [headRef, headIn] = useInView()
  const [photosRef, photosIn] = useInView()

  return (
    <main className="pt-20 min-h-screen">
      <section className="py-10 bg-white">
        <div className="max-w-7xl mx-auto px-4">
          <div ref={headRef} className={`text-center mb-10 fade-up ${headIn ? 'in-view' : ''}`}>
            <span className="text-primary font-semibold text-xs uppercase tracking-widest">Công trình thực tế</span>
            <h1 className="text-2xl md:text-3xl font-bold mt-1 text-gray-800">Các công trình đã thi công</h1>
            <p className="text-gray-500 text-sm mt-3 leading-relaxed max-w-2xl mx-auto">
              Những công trình lắp đặt, giao hàng và bảo dưỡng thực tế của đội ngũ kỹ thuật QMG HVAC,
              được ghi lại trên fanpage của cửa hàng.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {PROJECTS.map((p) => (
              <ProjectCard key={p.id} p={p} />
            ))}
          </div>
        </div>
      </section>

      <section className="py-10 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4">
          <div ref={photosRef} className={`text-center mb-8 fade-up ${photosIn ? 'in-view' : ''}`}>
            <span className="text-primary font-semibold text-xs uppercase tracking-widest">Hình ảnh thực tế</span>
            <h2 className="text-2xl md:text-3xl font-bold mt-1 text-gray-800">Giao hàng & thi công</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {PHOTOS.map((photo) => (
              <figure key={photo.src} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <img src={photo.src} alt={photo.caption} className="w-full aspect-square object-cover" loading="lazy" decoding="async" />
                <figcaption className="p-4">
                  <p className="font-semibold text-sm text-gray-800">{photo.caption}</p>
                  <p className="text-xs text-gray-400 mt-1">{photo.date}</p>
                </figcaption>
              </figure>
            ))}
          </div>

          <div className="text-center mt-10">
            <p className="text-gray-600 text-sm mb-4">Cần tư vấn máy lạnh, tủ lạnh hay thi công cho công trình của bạn?</p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link
                to="/dich-vu"
                className="bg-primary text-white font-bold px-6 py-3 rounded-full text-sm shadow hover:bg-primary-dark transition-colors"
              >
                Xem dịch vụ thi công
              </Link>
              <a
                href="tel:0938777888"
                className="bg-white text-primary font-bold px-6 py-3 rounded-full text-sm shadow border border-primary hover:bg-primary-light transition-colors"
              >
                Gọi 0938 777 888
              </a>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
