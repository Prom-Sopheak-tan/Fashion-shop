const express = require('express')
const axios = require('axios')
const { BakongKHQR, IndividualInfo, khqrData } = require('bakong-khqr')
const { pool } = require('../db')
const { authMiddleware } = require('../middleware/auth')
const asyncHandler = require('../middleware/asyncHandler')

const router = express.Router()
const PAYMENT_EXPIRY_MINUTES = 15

function getBakongConfig() {
  return {
    apiUrl: (process.env.BAKONG_API_URL || 'https://api-bakong.nbc.gov.kh').replace(/\/+$/, ''),
    token: process.env.BAKONG_API_TOKEN?.trim()|| 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJkYXRhIjp7ImlkIjoiYzhlOTJmOGJiYzMyNDljNCJ9LCJpYXQiOjE3OTcxMjczNjIsImV4cCI6MTgwNDkwMzM2Mn0.6SM2Ia09sChNZdb2MqQ8WA9n8gBS6pGiW9hj6yB0wqY',
    accountId: process.env.BAKONG_ACCOUNT_ID?.trim()|| 'cadikhppxxx@cadi',
    merchantName: process.env.BAKONG_MERCHANT_NAME || 'PROM SOPHEAK',
    merchantCity: process.env.BAKONG_MERCHANT_CITY || 'Phnom Penh',
    currency: (process.env.BAKONG_CURRENCY || 'USD').trim().toUpperCase(),
    accountInformation: process.env.BAKONG_ACCOUNT_INFORMATION?.trim() || undefined,
  }
}

function paymentConfigError(config, includeAccount) {
  if (!config.token || /^(your_|replace-with|change-me)/i.test(config.token)) {
    return 'Bakong payments are unavailable: configure a real BAKONG_API_TOKEN in server/.env.'
  }
  if (includeAccount && (!config.accountId || /^(your_|replace-with|change-me)/i.test(config.accountId))) {
    return 'Bakong payments are unavailable: BAKONG_ACCOUNT_ID is not configured.'
  }
  if (includeAccount && config.currency !== 'USD') {
    return 'Bakong payments require BAKONG_CURRENCY=USD because store order totals are in USD.'
  }
  return null
}

router.post('/create', authMiddleware, asyncHandler(async (req, res) => {
  const orderId = typeof req.body.orderId === 'string' ? req.body.orderId.trim() : ''
  if (!orderId) return res.status(400).json({ error: 'orderId is required.' })

  const config = getBakongConfig()
  const configError = paymentConfigError(config, true)
  if (configError) return res.status(503).json({ error: configError })

  const [[order]] = await pool.execute(
    `SELECT id, user_id, total, payment_method_id, payment_status
     FROM orders WHERE id = ? LIMIT 1`,
    [orderId]
  )
  if (!order) return res.status(404).json({ error: 'Order not found.' })
  if (Number(order.user_id) !== Number(req.user.id)) {
    return res.status(403).json({ error: 'Forbidden.' })
  }
  if (order.payment_method_id !== 'aba') {
    return res.status(400).json({ error: 'This order does not use Bakong KHQR.' })
  }
  if (order.payment_status === 'paid') {
    return res.json({ orderId: order.id, status: 'paid' })
  }

  const amount = Number(order.total)
  if (!Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({ error: 'The order total is invalid for Bakong payment.' })
  }

  const currencyCode = config.currency === 'KHR' ? khqrData.currency.khr : khqrData.currency.usd
  const expiresAt = new Date(Date.now() + PAYMENT_EXPIRY_MINUTES * 60 * 1000)
  let qrResponse
  try {
    qrResponse = new BakongKHQR().generateIndividual(new IndividualInfo(
      config.accountId,
      config.merchantName,
      config.merchantCity,
      {
        currency: currencyCode,
        amount,
        billNumber: order.id,
        storeLabel: config.merchantName,
        accountInformation: config.accountInformation,
        expirationTimestamp: expiresAt.getTime(),
      }
    ))
  } catch (error) {
    console.error('Bakong KHQR generation failed:', error.message)
    return res.status(400).json({ error: 'Bakong account settings are invalid; check BAKONG_ACCOUNT_ID and merchant settings.' })
  }
  if (qrResponse.status.code !== 0 || !qrResponse.data?.qr || !qrResponse.data?.md5) {
    console.error('Bakong KHQR generation failed:', qrResponse.status.message || 'Invalid SDK response')
    return res.status(502).json({ error: 'Bakong could not generate a payment QR for this order.' })
  }

  await pool.execute(
    `UPDATE orders
     SET payment_md5 = ?, payment_expires_at = ?, payment_status = 'pending'
     WHERE id = ? AND user_id = ? AND COALESCE(payment_status, '') <> 'paid'`,
    [qrResponse.data.md5, expiresAt, order.id, req.user.id]
  )

  res.json({
    orderId: order.id,
    qrString: qrResponse.data.qr,
    md5: qrResponse.data.md5,
    amount,
    currency: config.currency,
    accountName: config.accountInformation || config.merchantName,
    expiresAt: expiresAt.toISOString(),
    status: 'pending',
  })
}))

router.post('/check', authMiddleware, asyncHandler(async (req, res) => {
  const orderId = typeof req.body.orderId === 'string' ? req.body.orderId.trim() : ''
  if (!orderId) return res.status(400).json({ error: 'orderId is required.' })

  const config = getBakongConfig()
  const configError = paymentConfigError(config, true)
  if (configError) return res.status(503).json({ error: configError })

  const [[order]] = await pool.execute(
    `SELECT id, user_id, total, payment_method_id, payment_status, payment_md5,
            payment_expires_at
     FROM orders WHERE id = ? LIMIT 1`,
    [orderId]
  )
  if (!order) return res.status(404).json({ error: 'Order not found.' })
  if (Number(order.user_id) !== Number(req.user.id)) {
    return res.status(403).json({ error: 'Forbidden.' })
  }
  if (order.payment_method_id !== 'aba') {
    return res.status(400).json({ error: 'This order does not use Bakong KHQR.' })
  }
  if (order.payment_status === 'paid') return res.json({ orderId, status: 'paid' })
  if (!order.payment_md5) {
    return res.status(409).json({ error: 'A Bakong payment QR has not been created for this order.' })
  }
  if (order.payment_expires_at && new Date(order.payment_expires_at).getTime() <= Date.now()) {
    return res.json({ orderId, status: 'expired' })
  }

  try {
    const { data: result } = await axios.post(
      `${config.apiUrl}/v1/check_transaction_by_md5`,
      { md5: order.payment_md5 },
      {
        headers: {
          Authorization: `Bearer ${config.token}`,
          'Content-Type': 'application/json',
        },
        timeout: 10000,
      }
    )

    const transaction = result?.data
    const matchesOrder = Number(result?.responseCode) === 0 &&
      transaction &&
      transaction.trackingStatus === 'SUCCESS' &&
      Number(transaction.amount) === Number(order.total) &&
      String(transaction.currency).toUpperCase() === config.currency &&
      transaction.toAccountId === config.accountId

    if (matchesOrder) {
      await pool.execute(
        `UPDATE orders SET payment_status = 'paid'
         WHERE id = ? AND user_id = ? AND payment_md5 = ? AND payment_status = 'pending'`,
        [order.id, req.user.id, order.payment_md5]
      )
      const [[updatedOrder]] = await pool.execute(
        'SELECT payment_status FROM orders WHERE id = ? AND user_id = ? LIMIT 1',
        [order.id, req.user.id]
      )
      return res.json({ orderId, status: updatedOrder.payment_status })
    }

    return res.json({ orderId, status: 'pending' })
  } catch (error) {
    console.error('Bakong transaction check failed:', error.response?.status || error.message)
    return res.status(502).json({ error: 'Bakong payment status could not be checked. Please retry.' })
  }
}))

module.exports = router
