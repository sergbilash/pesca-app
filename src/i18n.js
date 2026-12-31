// Тексти українською та іспанською.
const T = {
  uk: {
    appName: 'Риболовля Costa da Morte',
    tabToday: 'Сьогодні', tabSpots: 'Місця', tabWeek: 'Тиждень', tabChat: 'Чат ШІ', tabLog: 'Журнал', tabInfo: 'Довідка', tabSettings: 'Налаштування',
    loading: 'Завантажую прогноз…', updated: 'Оновлено', source: 'Джерело', refresh: 'Оновити',
    offline: 'Немає з’єднання — показую збережений прогноз від',
    errorLoad: 'Не вдалося завантажити дані',
    go: 'ЇХАТИ', maybe: 'МОЖНА СПРОБУВАТИ', no: 'НЕ ЇХАТИ',
    goLong: 'Гарні умови — варто їхати', maybeLong: 'Середні умови — якщо є час', noLong: 'Погані або небезпечні умови',
    confidence: 'Впевненість', conf_high: 'висока', conf_medium: 'середня', conf_low: 'низька',
    bestWindow: 'Найкраще вікно', bestSpot: 'Місце', species: 'Риба', score: 'Бал',
    lubina: 'Лубіна', sargo: 'Сарго',
    lubinaHow: 'спінінг: силіконові воблери, блешні',
    sargoHow: 'поплавок (болонська): креветка, gusano coreano',
    why: 'Чому так', plus: 'Плюси', minus: 'Мінуси', safety: 'Безпека',
    dayOver: 'Сьогоднішній світловий день закінчився. Дивіться прогноз на завтра.',
    tomorrow: 'Завтра', today: 'Сьогодні',
    noWindow: 'Немає гарних вікон',
    waves: 'Хвилі', wind: 'Вітер', tide: 'Приплив', pressure: 'Тиск', water: 'Вода', sst: 'Т° води', moon: 'Місяць', sun: 'Сонце',
    high: 'Повна вода', low: 'Мала вода',
    sunrise: 'Схід', sunset: 'Захід',
    hourly: 'Погодинно', allSpots: 'Усі місця', spotDetails: 'Деталі місця',
    rocks: 'скелі/пляж', port: 'порт',
    viva: 'сизигійний (marea viva)', muerta: 'квадратурний (marea muerta)', media: 'середній',
    // журнал
    logTitle: 'Журнал уловів', logAdd: 'Додати запис', logDate: 'Дата і час', logSpot: 'Місце', logFish: 'Риба',
    logCount: 'Кількість', logSize: 'Розмір, см', logBait: 'Наживка / приманка', logNotes: 'Нотатки', logSave: 'Зберегти',
    logNone: 'Записів ще немає. Після кожної риболовлі (навіть без улову!) додавайте запис — так прогноз підлаштується під вас.',
    logZero: '0 = без улову (це теж важливо!)', logExport: 'Експорт', logImport: 'Імпорт', logDelete: 'Видалити',
    logConditions: 'Умови записано автоматично',
    // чат
    chatTitle: 'Чат з ШІ', chatPlaceholder: 'Наприклад: Чи варто їхати завтра о 9:00 в Malpica на сарго?',
    chatSend: 'Надіслати', chatNoKey: 'Щоб користуватися чатом, додайте API-ключ у Налаштуваннях (є безкоштовний варіант — Google Gemini).',
    chatThinking: 'Думаю…', chatClear: 'Очистити', chatPaste: 'Можна вставити звіт з форуму або повідомлення від знайомих — ШІ врахує його.',
    // налаштування
    setLang: 'Мова', setAi: 'ШІ для чату', setGeminiKey: 'Ключ Google Gemini (безкоштовний)', setClaudeKey: 'Ключ Anthropic Claude (платний)',
    setClaudeModel: 'Модель Claude', setGeminiModel: 'Модель Gemini (порожньо = автовибір)',
    setKeyNote: 'Ключ зберігається тільки на цьому телефоні.',
    setSafety: 'Безпека', setWaveLimit: 'Межа хвилі для скель (м) — вище «НЕ ЇХАТИ»', setWaveCaution: 'Обережно від (м)', setGust: 'Межа поривів вітру (км/год)',
    setNotif: 'Сповіщення', setNotifEnable: 'Увімкнути сповіщення', setNotifHelp: 'На iPhone сповіщення працюють тільки якщо додаток додано на головний екран (Поділитися → «На екран Додому»), iOS 16.4+.',
    setVapid: 'VAPID публічний ключ', setSubscription: 'Ваша підписка (скопіюйте в GitHub Secret PUSH_SUBSCRIPTION)',
    setSpots: 'Мої місця', setSpotsHelp: 'Відредагуйте JSON: координати, напрямок берега (facing, °), захищеність (shelter 0..1).', setSave: 'Зберегти', setReset: 'Скинути до стандартних',
    saved: 'Збережено',
    install: 'Встановити на iPhone: Safari → Поділитися → «На екран Додому».',
    // причини
    r: {
      surf_unknown: 'Немає даних про хвилі', surf_flat: 'Майже штиль ({hs} м) — вода прозора, риба обережна', surf_low: 'Слабкий накат ({hs} м)',
      surf_good: 'Ідеальний накат з піною ({hs} м, період {tp} с)', surf_big: 'Сильний накат ({hs} м, {tp} с) — важко ловити', surf_too_big: 'Занадто великі хвилі ({hs} м, {tp} с)',
      surf_port_moving: 'У порту рух води (у морі {hs} м)', surf_port_calm: 'У порту тихо',
      light_dawn: 'Світанок — пік активності', light_dusk: 'Вечірні сутінки — пік активності', light_overcast: 'Хмарно ({cloud}%) — риба сміливіша', light_bright: 'Яскраво ({cloud}% хмар) — риба обережна',
      tide_unknown: 'Немає даних про приплив', tide_high: 'Біля повної води ({h} год)', tide_rising: 'Приплив піднімається ({h} год до повної)', tide_ebb_early: 'Початок відпливу (+{h} год)', tide_low: 'Біля малої води — слабо',
      wind_unknown: 'Немає даних про вітер', wind_calm: 'Майже без вітру ({w} км/год)', wind_onshore_ok: 'Помірний вітер ({w} км/год, пориви {g})', wind_offshore: 'Вітер з берега ({w} км/год) — згладжує хвилю',
      wind_strong: 'Сильний вітер ({w} км/год, пориви {g})', wind_too_strong: 'Дуже сильний вітер ({w} км/год, пориви {g})',
      pres_unknown: 'Немає даних тиску', pres_falling_slow: 'Тиск повільно падає ({d3} гПа/3год) — перед фронтом риба активна', pres_stable: 'Тиск стабільний ({p} гПа)',
      pres_high_stable: 'Високий стабільний тиск ({p} гПа) — клює гірше', pres_falling_fast: 'Тиск різко падає ({d3} гПа/3год) — шторм', pres_rising_fast: 'Тиск різко росте ({d3} гПа/3год) — після фронту', pres_rising: 'Тиск росте',
      water_muddy: 'Багато дощу ({rain48} мм за 48 год) — каламутна вода', water_post_storm: 'Після шторму море заспокоюється — дуже гарно', water_clear_calm: 'Кілька днів штилю — вода дуже прозора',
      water_rain_ok: 'Невеликий дощ — трохи каламутна вода, добре', water_normal: 'Звичайна вода',
      sst_unknown: 'Немає температури води', sst_cold: 'Холодна вода ({sst}°C)', sst_cool: 'Прохолодна вода ({sst}°C)', sst_ok: 'Гарна температура води ({sst}°C)', sst_warm: 'Тепла вода ({sst}°C)', sst_drop: 'Вода різко охолола ({d24}°C за добу, апвелінг)',
      season_good: 'Найкращий сезон', season_ok: 'Нормальний сезон', season_low: 'Слабкий сезон',
      sol_major: 'Головний місячний період', sol_minor: 'Другорядний місячний період', sol_none: '—',
      safe_storm: 'Гроза!', safe_gust: 'Небезпечні пориви вітру ({g} км/год)', safe_gust_caution: 'Сильні пориви ({g} км/год)',
      safe_waves: 'НЕБЕЗПЕЧНО на скелях: хвилі {hs} м, період {tp} с', safe_waves_caution: 'Обережно на скелях: хвилі {hs} м, період {tp} с — стежте за серіями',
      safe_port_overtop: 'Хвилі можуть перехльостувати мол ({hs} м у морі)', safe_fog: 'Туман / погана видимість', safe_no_wave_data: 'Немає даних про хвилі — оцініть море на місці',
    },
  },
  es: {
    appName: 'Pesca Costa da Morte',
    tabToday: 'Hoy', tabSpots: 'Pesqueros', tabWeek: 'Semana', tabChat: 'Chat IA', tabLog: 'Diario', tabInfo: 'Info', tabSettings: 'Ajustes',
    loading: 'Cargando previsión…', updated: 'Actualizado', source: 'Fuente', refresh: 'Actualizar',
    offline: 'Sin conexión — mostrando la previsión guardada de',
    errorLoad: 'No se pudieron cargar los datos',
    go: 'IR', maybe: 'SE PUEDE PROBAR', no: 'NO IR',
    goLong: 'Buenas condiciones: merece la pena', maybeLong: 'Condiciones regulares: si tienes tiempo', noLong: 'Condiciones malas o peligrosas',
    confidence: 'Fiabilidad', conf_high: 'alta', conf_medium: 'media', conf_low: 'baja',
    bestWindow: 'Mejor ventana', bestSpot: 'Pesquero', species: 'Especie', score: 'Puntuación',
    lubina: 'Lubina', sargo: 'Sargo',
    lubinaHow: 'spinning: vinilos, cucharillas',
    sargoHow: 'boya (boloñesa): gamba, gusano coreano',
    why: 'Por qué', plus: 'A favor', minus: 'En contra', safety: 'Seguridad',
    dayOver: 'La luz de hoy ya terminó. Mira la previsión de mañana.',
    tomorrow: 'Mañana', today: 'Hoy',
    noWindow: 'Sin buenas ventanas',
    waves: 'Olas', wind: 'Viento', tide: 'Marea', pressure: 'Presión', water: 'Agua', sst: 'T° agua', moon: 'Luna', sun: 'Sol',
    high: 'Pleamar', low: 'Bajamar',
    sunrise: 'Salida', sunset: 'Puesta',
    hourly: 'Por horas', allSpots: 'Todos los pesqueros', spotDetails: 'Detalle del pesquero',
    rocks: 'rocas/playa', port: 'puerto',
    viva: 'marea viva', muerta: 'marea muerta', media: 'media',
    logTitle: 'Diario de capturas', logAdd: 'Añadir', logDate: 'Fecha y hora', logSpot: 'Pesquero', logFish: 'Especie',
    logCount: 'Cantidad', logSize: 'Talla, cm', logBait: 'Cebo / señuelo', logNotes: 'Notas', logSave: 'Guardar',
    logNone: 'Aún no hay registros. Después de cada salida (¡aunque no pesques nada!) añade un registro: así la previsión se adapta a ti.',
    logZero: '0 = sin capturas (¡también cuenta!)', logExport: 'Exportar', logImport: 'Importar', logDelete: 'Borrar',
    logConditions: 'Condiciones guardadas automáticamente',
    chatTitle: 'Chat con IA', chatPlaceholder: 'Ej.: ¿Merece la pena ir mañana a las 9:00 a Malpica a por sargos?',
    chatSend: 'Enviar', chatNoKey: 'Para usar el chat añade una clave API en Ajustes (hay opción gratuita: Google Gemini).',
    chatThinking: 'Pensando…', chatClear: 'Borrar', chatPaste: 'Puedes pegar un parte de un foro o un mensaje de otro pescador: la IA lo tendrá en cuenta.',
    setLang: 'Idioma', setAi: 'IA del chat', setGeminiKey: 'Clave Google Gemini (gratis)', setClaudeKey: 'Clave Anthropic Claude (de pago)',
    setClaudeModel: 'Modelo Claude', setGeminiModel: 'Modelo Gemini (vacío = automático)',
    setKeyNote: 'La clave solo se guarda en este teléfono.',
    setSafety: 'Seguridad', setWaveLimit: 'Límite de ola en rocas (m): por encima «NO IR»', setWaveCaution: 'Precaución desde (m)', setGust: 'Límite de rachas (km/h)',
    setNotif: 'Notificaciones', setNotifEnable: 'Activar notificaciones', setNotifHelp: 'En iPhone solo funcionan si la app está en la pantalla de inicio (Compartir → «Añadir a pantalla de inicio»), iOS 16.4+.',
    setVapid: 'Clave pública VAPID', setSubscription: 'Tu suscripción (cópiala al GitHub Secret PUSH_SUBSCRIPTION)',
    setSpots: 'Mis pesqueros', setSpotsHelp: 'Edita el JSON: coordenadas, orientación de la costa (facing, °), abrigo (shelter 0..1).', setSave: 'Guardar', setReset: 'Restablecer',
    saved: 'Guardado',
    install: 'Instalar en iPhone: Safari → Compartir → «Añadir a pantalla de inicio».',
    r: {
      surf_unknown: 'Sin datos de oleaje', surf_flat: 'Casi calma ({hs} m): agua clara, peces desconfiados', surf_low: 'Poca mar ({hs} m)',
      surf_good: 'Mar ideal con espuma ({hs} m, periodo {tp} s)', surf_big: 'Mucha mar ({hs} m, {tp} s): difícil pescar', surf_too_big: 'Olas demasiado grandes ({hs} m, {tp} s)',
      surf_port_moving: 'Agua movida en el puerto (fuera {hs} m)', surf_port_calm: 'Puerto en calma',
      light_dawn: 'Amanecer: pico de actividad', light_dusk: 'Atardecer: pico de actividad', light_overcast: 'Nublado ({cloud}%): peces más confiados', light_bright: 'Mucha luz ({cloud}% nubes): peces desconfiados',
      tide_unknown: 'Sin datos de marea', tide_high: 'Cerca de la pleamar ({h} h)', tide_rising: 'Marea subiendo ({h} h a pleamar)', tide_ebb_early: 'Inicio de la vaciante (+{h} h)', tide_low: 'Cerca de la bajamar: flojo',
      wind_unknown: 'Sin datos de viento', wind_calm: 'Casi sin viento ({w} km/h)', wind_onshore_ok: 'Viento moderado ({w} km/h, rachas {g})', wind_offshore: 'Viento de tierra ({w} km/h): alisa la mar',
      wind_strong: 'Viento fuerte ({w} km/h, rachas {g})', wind_too_strong: 'Viento muy fuerte ({w} km/h, rachas {g})',
      pres_unknown: 'Sin datos de presión', pres_falling_slow: 'Presión bajando despacio ({d3} hPa/3h): actividad antes del frente', pres_stable: 'Presión estable ({p} hPa)',
      pres_high_stable: 'Presión alta y estable ({p} hPa): pican peor', pres_falling_fast: 'Presión cayendo rápido ({d3} hPa/3h): temporal', pres_rising_fast: 'Presión subiendo rápido ({d3} hPa/3h): post-frente', pres_rising: 'Presión subiendo',
      water_muddy: 'Mucha lluvia ({rain48} mm en 48 h): agua turbia', water_post_storm: 'La mar se calma tras el temporal: muy bueno', water_clear_calm: 'Varios días de calma: agua muy clara',
      water_rain_ok: 'Algo de lluvia: agua algo tomada, bien', water_normal: 'Agua normal',
      sst_unknown: 'Sin temperatura del agua', sst_cold: 'Agua fría ({sst}°C)', sst_cool: 'Agua fresca ({sst}°C)', sst_ok: 'Buena temperatura ({sst}°C)', sst_warm: 'Agua templada ({sst}°C)', sst_drop: 'El agua se enfrió de golpe ({d24}°C en 24 h, afloramiento)',
      season_good: 'Mejor temporada', season_ok: 'Temporada normal', season_low: 'Temporada floja',
      sol_major: 'Periodo lunar mayor', sol_minor: 'Periodo lunar menor', sol_none: '—',
      safe_storm: '¡Tormenta!', safe_gust: 'Rachas peligrosas ({g} km/h)', safe_gust_caution: 'Rachas fuertes ({g} km/h)',
      safe_waves: 'PELIGRO en rocas: olas {hs} m, periodo {tp} s', safe_waves_caution: 'Precaución en rocas: olas {hs} m, periodo {tp} s; vigila las series',
      safe_port_overtop: 'Las olas pueden saltar el espigón ({hs} m fuera)', safe_fog: 'Niebla / poca visibilidad', safe_no_wave_data: 'Sin datos de oleaje: valora la mar en el sitio',
    },
  },
};

let lang = (typeof localStorage !== 'undefined' && localStorage.getItem('pesca.lang')) || 'uk';
export const getLang = () => lang;
export function setLang(l) { lang = l; localStorage.setItem('pesca.lang', l); }

export function t(key) {
  return T[lang][key] ?? T.uk[key] ?? key;
}

export function reason(code, data = {}, l = lang) {
  let s = T[l].r[code] ?? code;
  return s.replace(/\{(\w+)\}/g, (_, k) => (data[k] ?? '?'));
}

export function fmtTime(ts) {
  return new Date(ts).toLocaleTimeString(lang === 'uk' ? 'uk-UA' : 'es-ES', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' });
}
export function fmtDay(ts) {
  return new Date(ts).toLocaleDateString(lang === 'uk' ? 'uk-UA' : 'es-ES', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Europe/Madrid' });
}
export function dirName(deg) {
  if (deg == null) return '—';
  const n = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  return n[Math.round(deg / 22.5) % 16];
}
