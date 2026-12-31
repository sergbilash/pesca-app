// Місця риболовлі. Координати приблизні — їх можна змінити або додати свої в Налаштуваннях.
// facing — напрямок (у градусах), куди «дивиться» берег у море (звідки приходить відкритий накат).
// shelter — 0..1, наскільки місце захищене від накату (1 = повністю відкрите, 0.2 = порт за молом).
// sea — точка в морі за 1–4 км, з якої беруться дані хвиль (модель хвиль не працює на суші).
// type: 'rocks' (скелі/пляж) або 'port'.

export const DEFAULT_SPOTS = [
  {
    id: 'baldaio',
    name: 'Baldaio',
    lat: 43.300, lon: -8.677,
    sea: { lat: 43.330, lon: -8.690 },
    facing: 320, shelter: 1.0, type: 'rocks',
    species: ['lubina', 'sargo'],
    note: { uk: 'Відкритий пляж і скелі по краях. Лубіна на спінінг у піні.', es: 'Playa abierta con rocas en los extremos. Lubina a spinning en la espuma.' },
  },
  {
    id: 'razo',
    name: 'Razo',
    lat: 43.292, lon: -8.712,
    sea: { lat: 43.320, lon: -8.725 },
    facing: 330, shelter: 1.0, type: 'rocks',
    species: ['lubina', 'sargo'],
    note: { uk: 'Довгий пляж, дуже відкритий накату з NW. Скелі на кінцях.', es: 'Playa larga muy expuesta al mar del NW. Rocas en los extremos.' },
  },
  {
    id: 'malpica',
    name: 'Malpica (rocas)',
    lat: 43.326, lon: -8.812,
    sea: { lat: 43.350, lon: -8.820 },
    facing: 345, shelter: 1.0, type: 'rocks',
    species: ['sargo', 'lubina'],
    note: { uk: 'Скелі біля мису, класичне місце на сарго. Дуже відкрито — обережно з накатом.', es: 'Rocas junto al cabo, clásico de sargo. Muy expuesto: cuidado con el mar.' },
  },
  {
    id: 'malpica-porto',
    name: 'Porto de Malpica',
    lat: 43.322, lon: -8.807,
    sea: { lat: 43.350, lon: -8.800 },
    facing: 60, shelter: 0.35, type: 'port',
    species: ['sargo', 'lubina'],
    note: { uk: 'Порт — запасний варіант, коли на скелях великий накат.', es: 'Puerto: alternativa cuando hay mucho mar en las rocas.' },
  },
  {
    id: 'caion',
    name: 'Caión',
    lat: 43.316, lon: -8.606,
    sea: { lat: 43.340, lon: -8.610 },
    facing: 340, shelter: 1.0, type: 'rocks',
    species: ['sargo', 'lubina'],
    note: { uk: 'Скелі навколо села і порту. Сарго і лубіна.', es: 'Rocas alrededor del pueblo y el puerto. Sargo y lubina.' },
  },
  {
    id: 'caion-porto',
    name: 'Porto de Caión',
    lat: 43.314, lon: -8.604,
    sea: { lat: 43.340, lon: -8.600 },
    facing: 20, shelter: 0.45, type: 'port',
    species: ['sargo'],
    note: { uk: 'Маленький порт, частково захищений.', es: 'Puerto pequeño, parcialmente protegido.' },
  },
  {
    id: 'coruna-porto',
    name: 'A Coruña (porto)',
    lat: 43.366, lon: -8.392,
    sea: { lat: 43.400, lon: -8.400 },
    facing: 20, shelter: 0.2, type: 'port',
    species: ['sargo', 'lubina'],
    note: { uk: 'Великий порт, добре захищений. Перевіряйте, де дозволено ловити.', es: 'Puerto grande y protegido. Comprueba dónde está permitido pescar.' },
  },
  {
    id: 'oza',
    name: 'Oza (A Coruña)',
    lat: 43.364, lon: -8.381,
    sea: { lat: 43.400, lon: -8.380 },
    facing: 30, shelter: 0.25, type: 'port',
    species: ['lubina', 'sargo'],
    note: { uk: 'Всередині затоки, захищено від заходу. Варіант у шторм.', es: 'Dentro de la ría, protegido del oeste. Opción con temporal.' },
  },
];

const KEY = 'pesca.spots.v1';

export function loadSpots() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return DEFAULT_SPOTS;
}

export function saveSpots(spots) {
  localStorage.setItem(KEY, JSON.stringify(spots));
}
