// Site content managed in the admin: projects (video công trình), homepage
// reels and the project photo gallery. These defaults match the database
// seed, so the site keeps showing the same content if the API is down.

export const DEFAULT_PROJECTS = [
  {
    id: 'vinfast-minh-quan',
    title: 'Lắp máy lạnh Funiki 1.5HP tại xưởng sửa chữa VinFast Minh Quân',
    date: '12/09/2026',
    reelUrl: 'https://www.facebook.com/reel/28106749032349974',
    desc: 'Một công trình thực tế được Điện lạnh Quang Minh trực tiếp thi công và lắp đặt. Từ khâu lựa chọn máy đến hoàn thiện, đội ngũ kỹ thuật chú trọng lắp đặt đúng kỹ thuật, gọn gàng và phù hợp với không gian thực tế.',
    order: 1,
  },
  {
    id: 'may-lanh-am-tran',
    title: 'Giải pháp máy lạnh âm trần cho showroom, nhà hàng, khách sạn, văn phòng',
    date: '23/10/2026',
    reelUrl: 'https://www.facebook.com/reel/2495183597630707',
    desc: 'Luồng gió phân phối nhiều hướng, mang lại cảm giác dễ chịu. Thiết kế âm trần gọn gàng, tiết kiệm diện tích, giữ không gian kinh doanh thông thoáng và hiện đại.',
    order: 2,
  },
  {
    id: 'tcl-65-inch',
    title: 'Giao và lắp đặt TV TCL 65 inch tại nhà khách',
    date: '24/11/2026',
    reelUrl: 'https://www.facebook.com/reel/1848614049613393',
    desc: 'Đội ngũ kỹ thuật cẩn thận trong từng khâu: tư vấn kích thước màn hình phù hợp, vận chuyển an toàn, đến lắp đặt gọn gàng, thẩm mỹ tại nhà khách.',
    order: 3,
  },
  {
    id: 'thi-cong-lap-dat',
    title: 'Thi công lắp đặt máy lạnh: từ tư vấn đến hoàn thiện',
    date: '29/11/2026',
    reelUrl: 'https://www.facebook.com/reel/1722414412723141',
    desc: 'Từ tư vấn chọn máy đến thi công lắp đặt, đội ngũ kỹ thuật thực hiện cẩn thận, gọn gàng, giúp máy lạnh sớm đi vào hoạt động.',
    order: 4,
  },
]

export const DEFAULT_REELS = [
  { id: '2325349384888127', title: 'Midea 1.5HP cho phòng trọ, tặng vệ sinh máy 250K', views: '11K lượt xem', reelUrl: 'https://www.facebook.com/reel/2325349384888127', order: 1 },
  { id: '1386941446298322', title: 'Chốt đơn máy lạnh Midea 2.5HP cho khách', views: '5,8K lượt xem', reelUrl: 'https://www.facebook.com/reel/1386941446298322', order: 2 },
  { id: '1173648982272391', title: 'Tìm máy lạnh giá tốt: Funiki, Midea, Nagakawa, AUX', views: '419 lượt xem', reelUrl: 'https://www.facebook.com/reel/1173648982272391', order: 3 },
  { id: '1750330402873184', title: 'Kho máy lạnh Funiki tại cửa hàng', views: '397 lượt xem', reelUrl: 'https://www.facebook.com/reel/1750330402873184', order: 4 },
  { id: '1536158891573657', title: 'Máy lạnh âm trần LG & Toshiba mới về', views: '321 lượt xem', reelUrl: 'https://www.facebook.com/reel/1536158891573657', order: 5 },
  { id: '2476349786186368', title: 'Máy lạnh giá tốt cho nhà ở xã hội, phòng trọ', views: '308 lượt xem', reelUrl: 'https://www.facebook.com/reel/2476349786186368', order: 6 },
  { id: '1609006074017220', title: 'Nhận lắp, sửa, bảo trì & vệ sinh máy lạnh', views: '278 lượt xem', reelUrl: 'https://www.facebook.com/reel/1609006074017220', order: 7 },
  { id: '2862329284139717', title: 'Ai cần lắp máy lạnh? Liên hệ Quang Minh ngay', views: '238 lượt xem', reelUrl: 'https://www.facebook.com/reel/2862329284139717', order: 8 },
]

export const DEFAULT_PHOTOS = [
  { id: 'giao-hang-xe-may-1', src: 'https://res.cloudinary.com/dflar7nvn/image/upload/v1796114303/qmg/products/buzduni98vahcccstwap.jpg', caption: 'Giao máy tận nơi bằng xe máy', date: '28/11/2026', order: 1 },
  { id: 'bao-duong-may-lanh', src: 'https://res.cloudinary.com/dflar7nvn/image/upload/v1796114326/qmg/products/iecbjnu6noaonqoz9t0u.jpg', caption: 'Bảo dưỡng, vệ sinh máy lạnh định kỳ', date: '26/11/2026', order: 2 },
  { id: 'kho-hang-junger', src: 'https://res.cloudinary.com/dflar7nvn/image/upload/v1796114342/qmg/products/cvhizccrqnwtfnognsxg.jpg', caption: 'Hàng về kho: máy hút mùi Junger HRJ-701', date: '28/11/2026', order: 3 },
]

// Extract the numeric reel id from a facebook.com/reel/<id> URL (or a bare id).
export function reelIdFromUrl(url) {
  const m = String(url || '').match(/reel\/(\d+)/) || String(url || '').match(/^(\d{6,})$/)
  return m ? m[1] : null
}

export function newContentId(prefix) {
  return `${prefix}-${Date.now().toString(36)}`
}
