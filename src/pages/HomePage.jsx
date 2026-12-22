import Hero from '../sections/Hero'
import NoelEvent from '../sections/NoelEvent'
import CategoryNav from '../sections/CategoryNav'
import CompanyIntro from '../sections/CompanyIntro'
import FeaturedProducts from '../sections/FeaturedProducts'
import SaleCountdown from '../sections/SaleCountdown'
import BestSellers from '../sections/BestSellers'
import MobileCatalogCTA from '../sections/MobileCatalogCTA'
import MobileFeaturedProducts from '../sections/MobileFeaturedProducts'
import RoomAreaGuide from '../sections/RoomAreaGuide'
import WhyUs from '../sections/WhyUs'
import Partners from '../sections/Partners'
import FacebookReels from '../sections/FacebookReels'
import Testimonials from '../sections/Testimonials'
import BlogPreview from '../sections/BlogPreview'
import HotKeywords from '../sections/HotKeywords'
import CTAForm from '../sections/CTAForm'

export default function HomePage() {
  return (
    <main>
      <Hero />
      <NoelEvent />
      <Partners />
      <CategoryNav />
      <SaleCountdown />
      {/* <CompanyIntro /> */}
      <WhyUs />
      {/* <MobileCatalogCTA /> */}
      <MobileFeaturedProducts />

      <div className="hidden sm:block">
        <FeaturedProducts />
      </div>
      {/* <BestSellers /> */}
      <RoomAreaGuide />
      <FacebookReels />
      <Testimonials />
      <BlogPreview />
      <HotKeywords />
      <CTAForm />
    </main>
  )
}
