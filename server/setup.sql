CREATE DATABASE IF NOT EXISTS `better-sopheak`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_general_ci;

USE `better-sopheak`;

CREATE TABLE IF NOT EXISTS users (
  id INT NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL,
  password VARCHAR(255) NOT NULL,
  role ENUM('customer', 'admin') NOT NULL DEFAULT 'customer',
  phone VARCHAR(30) DEFAULT NULL,
  address TEXT DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  profile_image MEDIUMTEXT DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS products (
  id VARCHAR(30) NOT NULL,
  name VARCHAR(200) NOT NULL,
  category VARCHAR(80) NOT NULL,
  price DECIMAL(10,2) NOT NULL,
  compare_at DECIMAL(10,2) DEFAULT NULL,
  is_on_sale TINYINT(1) NOT NULL DEFAULT 0,
  color VARCHAR(80) DEFAULT NULL,
  sizes JSON NOT NULL,
  stock INT NOT NULL DEFAULT 0,
  badge VARCHAR(50) DEFAULT '',
  image VARCHAR(255) DEFAULT NULL,
  description TEXT DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

ALTER TABLE products
  ADD COLUMN IF NOT EXISTS is_on_sale TINYINT(1) DEFAULT NULL;
UPDATE products
SET is_on_sale = 1
WHERE compare_at IS NOT NULL AND compare_at > price AND is_on_sale IS NULL;
UPDATE products
SET is_on_sale = 0
WHERE is_on_sale IS NULL;
ALTER TABLE products
  MODIFY COLUMN is_on_sale TINYINT(1) NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS cart_items (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  product_id VARCHAR(30) NOT NULL,
  size VARCHAR(20) NOT NULL,
  quantity INT NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  UNIQUE KEY uq_cart (user_id, product_id, size),
  KEY idx_cart_product (product_id),
  CONSTRAINT fk_cart_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_cart_product FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS orders (
  id VARCHAR(30) NOT NULL,
  user_id INT DEFAULT NULL,
  customer JSON NOT NULL,
  items JSON NOT NULL,
  total DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  subtotal DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  discount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  promo_code VARCHAR(60) DEFAULT NULL,
  delivery_fee DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  status ENUM('Processing', 'Shipped', 'Delivered', 'Cancelled') NOT NULL DEFAULT 'Processing',
  shipping JSON DEFAULT NULL,
  payment VARCHAR(100) DEFAULT NULL,
  payment_method_id VARCHAR(40) DEFAULT NULL,
  payment_status ENUM('pending', 'paid') DEFAULT NULL,
  payment_md5 CHAR(32) DEFAULT NULL,
  payment_expires_at DATETIME DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_orders_user (user_id),
  CONSTRAINT fk_orders_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS subtotal DECIMAL(10,2) NOT NULL DEFAULT 0.00;
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS discount DECIMAL(10,2) NOT NULL DEFAULT 0.00;
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS promo_code VARCHAR(60) DEFAULT NULL;
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS delivery_fee DECIMAL(10,2) NOT NULL DEFAULT 0.00;
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS payment_method_id VARCHAR(40) DEFAULT NULL;
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS payment_status ENUM('pending', 'paid') DEFAULT NULL;
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS payment_md5 CHAR(32) DEFAULT NULL;
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS payment_expires_at DATETIME DEFAULT NULL;

CREATE TABLE IF NOT EXISTS wishlist (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  product_id VARCHAR(30) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_wish (user_id, product_id),
  KEY idx_wishlist_product (product_id),
  CONSTRAINT fk_wishlist_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_wishlist_product FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS promotions (
  id INT NOT NULL AUTO_INCREMENT,
  code VARCHAR(60) NOT NULL,
  discount DECIMAL(10,2) NOT NULL,
  type ENUM('Percentage', 'Fixed amount') NOT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  banner_badge VARCHAR(100) DEFAULT NULL,
  banner_title VARCHAR(200) DEFAULT NULL,
  title_highlight VARCHAR(200) DEFAULT NULL,
  banner_subtitle VARCHAR(500) DEFAULT NULL,
  banner_image_url VARCHAR(2048) DEFAULT NULL,
  cta_primary_text VARCHAR(80) NOT NULL DEFAULT 'Shop Now',
  cta_primary_link VARCHAR(255) NOT NULL DEFAULT '/shop',
  cta_secondary_text VARCHAR(80) DEFAULT NULL,
  cta_secondary_link VARCHAR(255) NOT NULL DEFAULT '/support',
  display_mode ENUM('hero', 'slider', 'popup', 'top_bar', 'below_hero') NOT NULL DEFAULT 'slider',
  starts_at DATETIME DEFAULT NULL,
  ends_at DATETIME DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (code),
  UNIQUE KEY uq_promotions_id (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

ALTER TABLE promotions
  ADD COLUMN IF NOT EXISTS id INT NOT NULL AUTO_INCREMENT UNIQUE FIRST;
ALTER TABLE promotions
  ADD COLUMN IF NOT EXISTS banner_badge VARCHAR(100) DEFAULT NULL;
ALTER TABLE promotions
  ADD COLUMN IF NOT EXISTS banner_title VARCHAR(200) DEFAULT NULL;
ALTER TABLE promotions
  ADD COLUMN IF NOT EXISTS title_highlight VARCHAR(200) DEFAULT NULL;
ALTER TABLE promotions
  ADD COLUMN IF NOT EXISTS banner_subtitle VARCHAR(500) DEFAULT NULL;
ALTER TABLE promotions
  ADD COLUMN IF NOT EXISTS banner_image_url VARCHAR(2048) DEFAULT NULL;
ALTER TABLE promotions
  ADD COLUMN IF NOT EXISTS cta_primary_text VARCHAR(80) NOT NULL DEFAULT 'Shop Now';
ALTER TABLE promotions
  ADD COLUMN IF NOT EXISTS cta_primary_link VARCHAR(255) NOT NULL DEFAULT '/shop';
ALTER TABLE promotions
  ADD COLUMN IF NOT EXISTS cta_secondary_text VARCHAR(80) DEFAULT NULL;
ALTER TABLE promotions
  ADD COLUMN IF NOT EXISTS cta_secondary_link VARCHAR(255) NOT NULL DEFAULT '/support';
ALTER TABLE promotions
  ADD COLUMN IF NOT EXISTS display_mode ENUM('hero', 'slider', 'popup', 'top_bar', 'below_hero') NOT NULL DEFAULT 'slider';
ALTER TABLE promotions
  MODIFY COLUMN display_mode ENUM('hero', 'slider', 'popup', 'top_bar', 'below_hero') NOT NULL DEFAULT 'slider';
ALTER TABLE promotions
  ADD COLUMN IF NOT EXISTS starts_at DATETIME DEFAULT NULL;
ALTER TABLE promotions
  ADD COLUMN IF NOT EXISTS ends_at DATETIME DEFAULT NULL;

CREATE TABLE IF NOT EXISTS delivery_settings (
  setting_key VARCHAR(40) NOT NULL,
  payment_methods JSON NOT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (setting_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

INSERT IGNORE INTO delivery_settings (setting_key, payment_methods)
VALUES (
  'checkout',
  '[{"id":"cod","name":"Cash on delivery","enabled":true},{"id":"aba","name":"ABA / KHQR","enabled":true},{"id":"card","name":"Credit or debit card","enabled":true}]'
);

CREATE TABLE IF NOT EXISTS delivery_rules (
  id INT NOT NULL AUTO_INCREMENT,
  min_qty INT NOT NULL,
  max_qty INT DEFAULT NULL,
  standard_fee DECIMAL(10,2) NOT NULL,
  express_fee DECIMAL(10,2) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  KEY idx_delivery_rules_active_qty (is_active, min_qty, max_qty)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

INSERT IGNORE INTO delivery_rules
  (id, min_qty, max_qty, standard_fee, express_fee, is_active)
VALUES
  (1, 1, 1, 2.00, 3.00, 1),
  (2, 2, NULL, 0.00, 0.00, 1);
