CREATE TABLE IF NOT EXISTS vehicles (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  year SMALLINT NOT NULL,
  make TEXT NOT NULL,
  model TEXT NOT NULL,
  engine TEXT NOT NULL,
  ecu TEXT NOT NULL,
  file TEXT NOT NULL
);

INSERT INTO vehicles (year, make, model, engine, ecu, file) VALUES
  (2022, 'Toyota', 'Avanza 1.5 G', '2NR-VE', 'Denso - 89661-BZK70', 'Toyota-Avanza-2NR-VE.pdf'),
  (2021, 'Honda', 'Brio Satya 1.2', 'L12B', 'Keihin - 37820-5YS', 'Honda-Brio-L12B.pdf'),
  (2020, 'Mitsubishi', 'Xpander 1.5', '4A91', 'Mitsubishi - E6T', 'Mitsubishi-Xpander-4A91.pdf'),
  (2019, 'Suzuki', 'Ertiga 1.5', 'K15B', 'Denso - 33920-80P', 'Suzuki-Ertiga-K15B.pdf'),
  (2018, 'Daihatsu', 'Terios 1.5', '2NR-VE', 'Denso - 89560-BZ', 'Daihatsu-Terios-2NR-VE.pdf'),
  (2017, 'Toyota', 'Innova 2.0', '1TR-FE', 'Denso - 89661-OK', 'Toyota-Innova-1TR-FE.pdf'),
  (2016, 'Honda', 'Mobilio 1.5', 'L15Z1', 'Keihin - 37820-5RL', 'Honda-Mobilio-L15Z1.pdf'),
  (2015, 'Nissan', 'Grand Livina 1.5', 'HR15DE', 'Hitachi - MEC', 'Nissan-Livina-HR15DE.pdf');

-- Contoh penambahan satu data baru. Jalankan perintah INSERT ini di Neon SQL Editor.
INSERT INTO vehicles (year, make, model, engine, ecu, file)
VALUES (2015, 'Faris', 'Grand Livina 1.5', 'HR15DE', 'Hitachi - MEC', 'Nissan-Livina-HR15DE.pdf');
  (2015, 'Faris', 'Grand Livina 1.5', 'HR15DE', 'Hitachi - MEC', 'Nissan-Livina-HR15DE.pdf');
