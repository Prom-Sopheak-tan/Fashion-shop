export function getCompareAtPrice(product) {
  const price = Number(product?.price)
  const compareAt = Number(product?.compare_at_price ?? product?.compare_at)
  const onSale = product?.is_on_sale === true || product?.is_on_sale === 1

  return onSale && Number.isFinite(price) && price > 0 &&
    Number.isFinite(compareAt) && compareAt > price
    ? compareAt
    : null
}

export function getDiscountPercent(product) {
  const exactPercentage = getExactDiscountPercent(product)
  return exactPercentage === null ? 0 : Math.round(exactPercentage)
}

export function getExactDiscountPercent(product) {
  const compareAt = getCompareAtPrice(product)
  if (compareAt === null) return null
  return (compareAt - Number(product.price)) / compareAt * 100
}
