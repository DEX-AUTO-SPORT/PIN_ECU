CREATE TABLE IF NOT EXISTS vehicles (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  year SMALLINT NOT NULL,
  make TEXT NOT NULL,
  model TEXT NOT NULL,
  engine TEXT NOT NULL,
  ecu TEXT NOT NULL,
  file TEXT NOT NULL,
  pdf_data TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Pastikan kolom pdf_data & created_at ada jika tabel vehicles sudah dibuat sebelumnya
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS pdf_data TEXT;
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE TABLE IF NOT EXISTS users (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin',
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS buyer_tokens (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  buyer_name TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  max_devices SMALLINT NOT NULL DEFAULT 1,
  bound_devices JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  expires_at TIMESTAMPTZ,
  last_accessed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO vehicles (year, make, model, engine, ecu, file)
SELECT * FROM (VALUES
  (2022::smallint, 'Toyota', 'Avanza 1.5 G', '2NR-VE', 'Denso - 89661-BZK70', 'Toyota-Avanza-2NR-VE.pdf'),
  (2021::smallint, 'Honda', 'Brio Satya 1.2', 'L12B', 'Keihin - 37820-5YS', 'Honda-Brio-L12B.pdf'),
  (2020::smallint, 'Mitsubishi', 'Xpander 1.5', '4A91', 'Mitsubishi - E6T', 'Mitsubishi-Xpander-4A91.pdf'),
  (2019::smallint, 'Suzuki', 'Ertiga 1.5', 'K15B', 'Denso - 33920-80P', 'Suzuki-Ertiga-K15B.pdf'),
  (2018::smallint, 'Daihatsu', 'Terios 1.5', '2NR-VE', 'Denso - 89560-BZ', 'Daihatsu-Terios-2NR-VE.pdf'),
  (2017::smallint, 'Toyota', 'Innova 2.0', '1TR-FE', 'Denso - 89661-OK', 'Toyota-Innova-1TR-FE.pdf'),
  (2016::smallint, 'Honda', 'Mobilio 1.5', 'L15Z1', 'Keihin - 37820-5RL', 'Honda-Mobilio-L15Z1.pdf'),
  (2015::smallint, 'Nissan', 'Grand Livina 1.5', 'HR15DE', 'Hitachi - MEC', 'Nissan-Livina-HR15DE.pdf')
) AS seed(year, make, model, engine, ecu, file)
WHERE NOT EXISTS (SELECT 1 FROM vehicles LIMIT 1);

-- 1 akun Admin bawaan (admin / admin123)
INSERT INTO users (username, name, role, password_hash) VALUES
  ('admin', 'Admin DEX', 'admin', 'dex-admin-salt:5ae713a4c49d3b7c5daf3713afaa9eced7045be4309c37e46bb97e823fb8bedd29a1aeffdc649a5f0a53e85c30fa81bf452b08dda54ecad28d62815743492f71')
ON CONFLICT (username) DO NOTHING;
