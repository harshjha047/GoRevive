import React from 'react'
import HomeCategoryStrip from './HomeCategoryStrip'
import OfferBanners from './OfferBanners'
import SuggestedSection from './SuggestedSection'
import CategoriesSection from './CategoriesSection'
import BrandsSection from './BrandsSection'
import CertificationsStrip from './CertificationsStrip'

// Homepage below the site header. The company / ITAD / sustainability
// sections now live on the About page (/about).
function Hero({ initialBanners = [] }) {
  return (
    <>
      <HomeCategoryStrip />
      <OfferBanners initialBanners={initialBanners} />
      <SuggestedSection />
      <CategoriesSection />
      <BrandsSection />
      <CertificationsStrip />
    </>
  )
}

export default Hero
