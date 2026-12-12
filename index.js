/**
 * Host half of the desk-hud bundle.
 *
 * The floating widget in the browser polls one same-origin endpoint,
 * `GET /desk-hud`, and this module owns everything that must not happen in the
 * page: the public-IP geolocation lookup (ipwho.is), the current weather
 * (wttr.in, keyed by those coordinates) and the DeepSeek wallet balance owned
 * by the harness account service. Every section is cached and refreshed lazily,
 * so the widget's polling cycle never hammers an upstream, and each section
 * fails on its own instead of taking the whole response down.
 *
 * The route lives beside the harness routes on the loopback listener. It
 * answers only this read-only snapshot, never forwards a caller-supplied URL,
 * and sends no credentials anywhere.
 */

const ROUTE_PATH = '/desk-hud'
const GEO_TTL = 30 * 60 * 1000
const WEATHER_TTL = 10 * 60 * 1000
const BALANCE_TTL = 60 * 1000
/** A failed section is retried sooner than a successful one. */
const RETRY_TTL = 60 * 1000

const IPWHO_ENDPOINT = 'https://ipwho.is/'
const IPIP_ENDPOINT = 'https://myip.ipip.net'
const IPSB_ENDPOINT = 'https://api.ip.sb/geoip'
const IPIFY_ENDPOINT = 'https://api.ipify.org?format=json'
const WTTR_ENDPOINT = 'https://wttr.in/'
const REQUEST_LABEL = 'dsh-desk-hud/1.0'

/**
 * Carrier words that end an ipip.net location line. Their Chinese database is
 * the most accurate one for mainland addresses, while global providers often
 * disagree with each other about the same carrier NAT address.
 */
const ISP_WORDS = ['移动', '联通', '电信', '铁通', '广电网', '广电', '教育网', '长城宽带', '鹏博士', '中信', '数据中心', '阿里云', '腾讯云', '华为云', '亚马逊', '微软', '谷歌']

/** Activation waits for the browser HTTP carrier that owns the widget route. */
export const inject = ['webServer']

function textOrEmpty(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function numberOrNull(value) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

/** First `{ value }` entry of a wttr.in list field, or an empty string. */
function firstValue(entry) {
  if (!Array.isArray(entry) || entry.length === 0) return ''
  const first = entry[0]
  return first !== null && typeof first === 'object' ? textOrEmpty(first.value) : ''
}

/** Short, log-safe failure text. */
function describe(error) {
  const message = error instanceof Error ? error.message : String(error)
  return message.length > 180 ? `${message.slice(0, 177)}...` : message
}

/** Sentinel for a promise that outlived its deadline. */
const TIMED_OUT = { timedOut: true }

/**
 * Bound one awaited operation.
 * @param promise - the operation.
 * @param timeoutMs - deadline.
 * @param fallback - value used when the deadline passes or the operation rejects.
 * @returns the operation's value, or the fallback.
 */
function withTimeout(promise, timeoutMs, fallback) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(fallback), timeoutMs)
    promise.then(
      (value) => { clearTimeout(timer); resolve(value) },
      () => { clearTimeout(timer); resolve(fallback) },
    )
  })
}

/** Decimal amount text to integer cents, rounded half-up at the third digit. */
function toCents(value) {
  const text = typeof value === 'number' ? String(value) : typeof value === 'string' ? value.trim() : ''
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(text)
  if (match === null) return 0
  const sign = match[1] === '-' ? -1 : 1
  const whole = Number(match[2])
  const fraction = match[3] === undefined ? '' : match[3]
  const cents = Number((fraction + '00').slice(0, 2))
  const rounding = Number((fraction + '000').charAt(2))
  return sign * (whole * 100 + cents + (rounding >= 5 ? 1 : 0))
}

/** Integer cents back to a fixed two-decimal amount text. */
function centsToText(cents) {
  const sign = cents < 0 ? '-' : ''
  const absolute = Math.abs(cents)
  const whole = Math.floor(absolute / 100)
  const fraction = String(absolute % 100).padStart(2, '0')
  return `${sign}${whole}.${fraction}`
}

/**
 * Read one upstream response as text with a bounded wait.
 * @param url - absolute upstream URL.
 * @param timeoutMs - abort deadline.
 * @returns the response body.
 */
async function readText(url, timeoutMs) {
  if (typeof fetch !== 'function') throw new Error('this host has no global fetch')
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { accept: 'text/plain', 'user-agent': REQUEST_LABEL },
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return await response.text()
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Read one JSON upstream response with a bounded wait.
 * @param url - absolute upstream URL.
 * @param timeoutMs - abort deadline.
 * @returns parsed JSON body.
 */
async function readJson(url, timeoutMs) {
  if (typeof fetch !== 'function') throw new Error('this host has no global fetch')
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { accept: 'application/json', 'user-agent': REQUEST_LABEL },
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return await response.json()
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Resolve the public IP and its approximate location.
 *
 * Chinese IP databases are consulted first: for carrier NAT addresses the global
 * providers disagree with each other, and ipip.net/pconline carry the accurate
 * mainland city. Each provider is tried in turn so one outage cannot hide the IP.
 * @param locale - active UI locale, used by the global fallbacks.
 * @returns the geo section value.
 */
async function loadGeo(locale) {
  const failures = []
  for (const loader of [loadIpip, loadIpSb, () => loadIpwho(locale)]) {
    try {
      const geo = await loader()
      if (geo.ip !== '' || geo.city !== '') return geo
      failures.push('empty result')
    } catch (error) {
      failures.push(describe(error))
    }
  }
  throw new Error(failures.join(' | '))
}

/**
 * Read ipip.net's plain-text lookup, the primary source for mainland addresses.
 * @returns the geo section value.
 */
async function loadIpip() {
  const text = await readText(IPIP_ENDPOINT, 9000)
  const parsed = parseIpipPayload(text)
  if (parsed === null) throw new Error('ipip: unexpected payload')
  return {
    ...parsed,
    latitude: null,
    longitude: null,
    timezone: '',
    utcOffset: '',
    source: 'ipip.net',
    partial: '',
  }
}

/**
 * Parse one ipip.net reply such as
 * `当前 IP：1.2.3.4 来自于：中国 内蒙古 赤峰 移动`.
 * @param text - the reply body.
 * @returns the address parts, or null when the reply is not that shape.
 */
function parseIpipPayload(text) {
  const match = /当前\s*IP[：:]\s*([^\s]+)\s*来自于[：:]\s*([^\r\n]+)/.exec(text)
  if (match === null) return null
  const ip = match[1].trim()
  const parts = match[2].trim().split(/\s+/).filter((part) => part !== '' && part !== '-')
  if (parts.length === 0) return null
  let isp = ''
  if (parts.length > 1 && ISP_WORDS.some((word) => parts[parts.length - 1].includes(word))) isp = parts.pop()
  const country = parts[0]
  const region = parts.length >= 3 ? parts[1] : ''
  const city = parts.length >= 3 ? parts[2] : (parts.length === 2 ? parts[1] : '')
  return { ip, country, region, city, isp }
}

/**
 * Read ip.sb's JSON lookup; its coordinates are the fallback when no city name
 * is available for the weather query.
 * @returns the geo section value.
 */
async function loadIpSb() {
  const payload = await readJson(IPSB_ENDPOINT, 9000)
  if (payload === null || typeof payload !== 'object' || typeof payload.ip !== 'string') {
    throw new Error('ip.sb: unexpected payload')
  }
  return {
    ip: textOrEmpty(payload.ip),
    city: textOrEmpty(payload.city),
    region: textOrEmpty(payload.region),
    country: textOrEmpty(payload.country),
    latitude: numberOrNull(payload.latitude),
    longitude: numberOrNull(payload.longitude),
    isp: textOrEmpty(payload.isp) === '' ? textOrEmpty(payload.organization) : textOrEmpty(payload.isp),
    timezone: textOrEmpty(payload.timezone),
    utcOffset: '',
    source: 'ip.sb',
    partial: '',
  }
}

/**
 * Read ipwho.is, the last global fallback.
 *
 * The IP stays available when the geolocation provider refuses the lookup: the
 * widget still shows the address even with no city next to it.
 * @param locale - active UI locale, used for the provider's language.
 * @returns the geo section value.
 */
async function loadIpwho(locale) {
  const language = /^zh/i.test(locale) ? 'zh-CN' : 'en'
  let payload
  try {
    payload = await readJson(`${IPWHO_ENDPOINT}?lang=${encodeURIComponent(language)}`, 9000)
    if (payload === null || typeof payload !== 'object' || payload.success !== true) {
      const reason = textOrEmpty(payload !== null && typeof payload === 'object' ? payload.message : '')
      throw new Error(`ipwho: ${reason === '' ? 'lookup failed' : reason}`)
    }
  } catch (error) {
    // A refused or blocked geolocation lookup must not take the address with it.
    const fallback = await readJson(IPIFY_ENDPOINT, 6000)
    return {
      ip: textOrEmpty(fallback === null || typeof fallback !== 'object' ? '' : fallback.ip),
      city: '',
      region: '',
      country: '',
      latitude: null,
      longitude: null,
      isp: '',
      timezone: '',
      utcOffset: '',
      source: 'ipify.org',
      partial: describe(error),
    }
  }
  const connection = payload.connection !== null && typeof payload.connection === 'object' ? payload.connection : {}
  const timezone = payload.timezone !== null && typeof payload.timezone === 'object' ? payload.timezone : {}
  return {
    ip: textOrEmpty(payload.ip),
    city: textOrEmpty(payload.city),
    region: textOrEmpty(payload.region),
    country: textOrEmpty(payload.country),
    latitude: numberOrNull(payload.latitude),
    longitude: numberOrNull(payload.longitude),
    isp: textOrEmpty(connection.isp),
    timezone: textOrEmpty(timezone.id),
    utcOffset: textOrEmpty(timezone.utc),
    source: 'ipwho.is',
    partial: '',
  }
}

/**
 * Read the current weather for the resolved place.
 *
 * A city name is preferred over coordinates: it keeps the weather on the same
 * place the panel names, and it also lets the user correct a bad IP location.
 * @param geo - a geo section value, or null when the lookup failed.
 * @param cityOverride - a user-supplied city name, or an empty string.
 * @returns the weather section value.
 */
async function loadWeather(geo, cityOverride) {
  const override = typeof cityOverride === 'string' ? cityOverride.trim() : ''
  const located = geo !== null && typeof geo === 'object'
  const city = override !== '' ? override : (located ? textOrEmpty(geo.city) : '')
  const usable = located && Number.isFinite(geo.latitude) && Number.isFinite(geo.longitude)
  const place = city !== ''
    ? encodeURIComponent(city)
    : (usable ? `${geo.latitude.toFixed(3)},${geo.longitude.toFixed(3)}` : '')
  const payload = await readJson(`${WTTR_ENDPOINT}${place}?format=j1&lang=zh`, 12000)
  const current = Array.isArray(payload.current_condition) ? payload.current_condition[0] : undefined
  if (current === null || typeof current !== 'object') throw new Error('wttr: missing current condition')
  const today = Array.isArray(payload.weather) ? payload.weather[0] : undefined
  const astronomy = today !== undefined && Array.isArray(today.astronomy) ? today.astronomy[0] : undefined
  const area = Array.isArray(payload.nearest_area) ? payload.nearest_area[0] : undefined
  return {
    tempC: numberOrNull(current.temp_C),
    feelsLikeC: numberOrNull(current.FeelsLikeC),
    humidity: numberOrNull(current.humidity),
    code: numberOrNull(current.weatherCode),
    description: firstValue(current.weatherDesc),
    windKmph: numberOrNull(current.windspeedKmph),
    highC: today === undefined ? null : numberOrNull(today.maxtempC),
    lowC: today === undefined ? null : numberOrNull(today.mintempC),
    sunrise: astronomy === undefined ? '' : textOrEmpty(astronomy.sunrise),
    sunset: astronomy === undefined ? '' : textOrEmpty(astronomy.sunset),
    area: area === undefined ? '' : firstValue(area.areaName),
    region: area === undefined ? '' : firstValue(area.region),
    country: area === undefined ? '' : firstValue(area.country),
    observedAt: Date.now(),
  }
}

/**
 * Read the DeepSeek wallet balance from the account service the harness owns.
 * @param account - `ctx.get('deepseekAccount')`, or undefined without the service.
 * @param locale - active UI locale for the platform request headers.
 * @returns a balance value whose own `status` says which outcome it is.
 */
async function loadBalance(account, locale) {
  if (account === undefined || typeof account.getBalance !== 'function') return { status: 'unavailable' }
  const metadata = {
    version: '1.0.0',
    locale: /^zh/i.test(locale) ? 'zh-CN' : 'en-US',
    timezoneOffsetSeconds: -new Date().getTimezoneOffset() * 60,
  }
  const snapshot = await withTimeout(account.getBalance(metadata), 8000, TIMED_OUT)
  if (snapshot === TIMED_OUT) return { status: 'unavailable', reason: 'timeout' }
  if (snapshot === null || snapshot === undefined) return { status: 'signed-out' }
  if (snapshot.status !== 'ready') return { status: 'failed' }
  const wallets = Array.isArray(snapshot.value) ? snapshot.value : []
  const primary = wallets[0]
  if (primary === null || typeof primary !== 'object') return { status: 'empty' }
  const currency = primary.currency === 'USD' ? 'USD' : 'CNY'
  const bonuses = Array.isArray(snapshot.bonusWallets) ? snapshot.bonusWallets : []
  let toppedUpCents = 0
  for (const wallet of wallets) {
    if (wallet !== null && typeof wallet === 'object' && wallet.currency === currency) toppedUpCents += toCents(wallet.balance)
  }
  let grantedCents = 0
  for (const wallet of bonuses) {
    if (wallet !== null && typeof wallet === 'object' && wallet.currency === currency) grantedCents += toCents(wallet.balance)
  }
  return {
    status: 'ready',
    currency,
    total: centsToText(toppedUpCents + grantedCents),
    toppedUp: centsToText(toppedUpCents),
    granted: centsToText(grantedCents),
  }
}

/**
 * Register the widget's data endpoint.
 * @param ctx - host plugin context.
 */
export function apply(ctx) {
  const webServer = typeof ctx.get === 'function' ? ctx.get('webServer') : undefined
  if (webServer === undefined || typeof webServer.register !== 'function') {
    if (typeof ctx.logger?.warn === 'function') {
      ctx.logger.warn('[desk-hud] the webserver is unavailable, so the widget data route is disabled')
    }
    return
  }

  /** @type {Record<string, { value: unknown, error: string | null, at: number, key: string }>} */
  const cache = {
    geo: { value: null, error: null, at: 0, key: '' },
    weather: { value: null, error: null, at: 0, key: '' },
    balance: { value: null, error: null, at: 0, key: '' },
  }
  const inflight = new Map()

  /** Run one section's loader at most once at a time. */
  const once = (name, run) => {
    const running = inflight.get(name)
    if (running !== undefined) return running
    const task = (async () => {
      try {
        return await run()
      } finally {
        inflight.delete(name)
      }
    })()
    inflight.set(name, task)
    return task
  }

  /**
   * Refresh one cached section when its key or age says it is stale.
   * @returns the cache entry, whose `value` is null when the last read failed.
   */
  const ensure = async (name, ttl, key, force, loader) => {
    const entry = cache[name]
    if (entry.key !== key) {
      // A different place or locale: the cached value no longer describes this
      // request, so a failed reload must not report it as the current reading.
      entry.value = null
      entry.error = null
      entry.at = 0
    }
    const age = entry.at === 0 ? Number.POSITIVE_INFINITY : Date.now() - entry.at
    const effectiveTtl = entry.value === null ? Math.min(ttl, RETRY_TTL) : ttl
    if (!force && entry.key === key && age < effectiveTtl) return entry
    await once(name, async () => {
      try {
        entry.value = await loader()
        entry.error = null
      } catch (error) {
        entry.error = describe(error)
      }
      entry.at = Date.now()
      entry.key = key
    })
    return entry
  }

  /** One section of the response: its value and cache age, or why it has none. */
  const sectionOf = (entry) => entry.value === null
    ? { status: 'error', error: entry.error === null ? 'unavailable' : entry.error, at: entry.at }
    : { status: 'ready', value: entry.value, at: entry.at, error: entry.error }

  const sendJson = (res, status, payload, extraHeaders) => {
    if (res.writableEnded === true || res.headersSent === true) return
    const body = JSON.stringify(payload)
    res.writeHead(status, {
      'content-type': 'application/json; charset=utf-8',
      'content-length': Buffer.byteLength(body),
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      ...extraHeaders,
    })
    res.end(body)
  }

  const handleRequest = async (req, res) => {
    if (req.method !== 'GET') {
      sendJson(res, 405, { error: 'method not allowed' }, { allow: 'GET' })
      return
    }
    let requestUrl
    try {
      requestUrl = new URL(typeof req.url === 'string' ? req.url : ROUTE_PATH, 'http://127.0.0.1')
    } catch {
      requestUrl = new URL(ROUTE_PATH, 'http://127.0.0.1')
    }
    const locale = textOrEmpty(requestUrl.searchParams.get('locale')) || 'zh-CN'
    const force = requestUrl.searchParams.get('force') === '1'
    const cityOverride = textOrEmpty(requestUrl.searchParams.get('city')).slice(0, 40)
    try {
      const account = typeof ctx.get === 'function' ? ctx.get('deepseekAccount') : undefined
      // Location and wallet are independent reads, so they do not wait on each other.
      const [geo, balance] = await Promise.all([
        ensure('geo', GEO_TTL, /^zh/i.test(locale) ? 'zh' : 'en', force, () => loadGeo(locale)),
        ensure('balance', BALANCE_TTL, 'account', force, () => loadBalance(account, locale)),
      ])
      const located = geo.value !== null && typeof geo.value === 'object'
      const coordsKey = located && Number.isFinite(geo.value.latitude) && Number.isFinite(geo.value.longitude)
        ? `${geo.value.latitude},${geo.value.longitude}`
        : 'auto'
      const cityKey = cityOverride !== '' ? cityOverride : (located ? textOrEmpty(geo.value.city) : '')
      const weather = await ensure('weather', WEATHER_TTL, `${cityKey}|${coordsKey}`, force, () => loadWeather(geo.value, cityOverride))
      sendJson(res, 200, {
        sections: {
          geo: sectionOf(geo),
          weather: sectionOf(weather),
          balance: sectionOf(balance),
        },
        fetchedAt: Date.now(),
      })
    } catch (error) {
      sendJson(res, 500, { error: describe(error) })
    }
  }

  ctx.effect(
    () => webServer.register({
      kind: 'exact',
      path: ROUTE_PATH,
      handler: (req, res) => handleRequest(req, res),
    }),
    'desk-hud: widget data route',
  )
}
