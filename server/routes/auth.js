const express = require('express')
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const { pool } = require('../db')
const { authMiddleware } = require('../middleware/auth')
const asyncHandler = require('../middleware/asyncHandler')

const router = express.Router()
const USER_FIELDS = 'id, name, email, role, phone, address, profile_image, created_at'

function makeToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role, name: user.name },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  )
}

router.post('/register', asyncHandler(async (req, res) => {
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : ''
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : ''
  const password = typeof req.body.password === 'string' ? req.body.password : ''
  if (!name || !email || !password) return res.status(400).json({ error: 'Name, email and password are required.' })
  if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' })

  const passwordHash = await bcrypt.hash(password, 10)
  try {
    const [result] = await pool.execute(
      'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?) RETURNING id',
      [name, email, passwordHash, 'customer']
    )
    const [[user]] = await pool.execute(
      `SELECT ${USER_FIELDS} FROM users WHERE id = ?`,
      [result.insertId]
    )
    res.status(201).json({ token: makeToken(user), user })
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Email already registered.' })
    throw error
  }
}))

router.post('/login', asyncHandler(async (req, res) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : ''
  const password = typeof req.body.password === 'string' ? req.body.password : ''
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' })

  const [[user]] = await pool.execute('SELECT * FROM users WHERE email = ? LIMIT 1', [email])

  if (!user || !await bcrypt.compare(password, user.password)) {
    return res.status(401).json({ error: 'Invalid credentials.' })
  }

  const { password: _, ...safeUser } = user
  res.json({ token: makeToken(safeUser), user: safeUser })
}))

router.get('/me', authMiddleware, asyncHandler(async (req, res) => {
  const [[user]] = await pool.execute(
    `SELECT ${USER_FIELDS} FROM users WHERE id = ? LIMIT 1`,
    [req.user.id]
  )
  if (!user) return res.status(404).json({ error: 'User not found.' })
  res.json({ user })
}))

router.put('/me', authMiddleware, asyncHandler(async (req, res) => {
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : ''
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : ''
  const phone = typeof req.body.phone === 'string' ? req.body.phone.trim() : ''
  const address = typeof req.body.address === 'string' ? req.body.address.trim() : ''
  const profileImage = typeof req.body.profile_image === 'string' ? req.body.profile_image.trim() : ''
  if (!name) return res.status(400).json({ error: 'Name is required.' })
  if (name.length > 100) return res.status(400).json({ error: 'Name must be 100 characters or fewer.' })
  if (!email || email.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Enter a valid email address.' })
  }
  if (profileImage.length > 1500000) return res.status(400).json({ error: 'Profile image is too large.' })
  if (profileImage) {
    const validUrl = /^https?:\/\/\S+$/i.test(profileImage)
    const validImageData = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(profileImage)
    if (!validUrl && !validImageData) {
      return res.status(400).json({ error: 'Choose a valid image or enter an HTTP(S) image URL.' })
    }
  }

  const [[currentUser]] = await pool.execute(
    'SELECT email, password FROM users WHERE id = ? LIMIT 1',
    [req.user.id]
  )
  if (!currentUser) return res.status(404).json({ error: 'User not found.' })

  const currentPassword = typeof req.body.current_password === 'string' ? req.body.current_password : ''
  const newPassword = typeof req.body.new_password === 'string' ? req.body.new_password : ''
  const emailChanged = email !== currentUser.email.toLowerCase()
  if (emailChanged || newPassword) {
    if (!currentPassword) return res.status(400).json({ error: 'Enter your current password to change email or password.' })
    if (!await bcrypt.compare(currentPassword, currentUser.password)) {
      return res.status(400).json({ error: 'Your current password is incorrect.' })
    }
  }
  if (newPassword && newPassword.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters.' })
  }

  const updates = {
    name,
    email,
    phone,
    address,
    profile_image: profileImage || null,
  }
  if (newPassword) updates.password = await bcrypt.hash(newPassword, 10)

  const fields = Object.keys(updates)
  try {
    await pool.execute(
      `UPDATE users SET ${fields.map((field) => `\`${field}\` = ?`).join(', ')} WHERE id = ?`,
      [...fields.map((field) => updates[field]), req.user.id]
    )
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Email already registered.' })
    throw error
  }
  const [[user]] = await pool.execute(
    `SELECT ${USER_FIELDS} FROM users WHERE id = ? LIMIT 1`,
    [req.user.id]
  )
  if (!user) return res.status(404).json({ error: 'User not found.' })
  res.json({ user })
}))

module.exports = router
