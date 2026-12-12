window.__ModuleLoader__.load({
  id: '@local/desk-hud',
  factory(require) {
    const React = require('react')
    const { useCallback, useEffect, useRef, useState } = React
    const h = React.createElement

    const NS = 'desk-hud'
    const ROUTE = '/desk-hud'
    const STORAGE_KEY = 'dsh.desk-hud.v1'
    const POLL_MS = 15000
    const CARD_WIDTH = 300
    const PILL_WIDTH = 152
    const EDGE = 8
    const DEFAULT_ZONE = 'Asia/Tokyo'

    /* ------------------------------------------------------------------ *
     * Localized UI copy
     * ------------------------------------------------------------------ */

    const DICT = {
      en: {
        title: 'Info panel',
        collapse: 'Collapse',
        expand: 'Expand',
        settings: 'Settings',
        closeSettings: 'Close settings',
        refresh: 'Refresh now',
        countdown: 'Countdown',
        stopwatch: 'Stopwatch',
        set: 'Set',
        edit: 'Edit',
        clear: 'Clear',
        start: 'Start',
        pause: 'Pause',
        reset: 'Reset',
        notSet: 'Not set',
        finished: 'Finished',
        balance: 'Balance',
        signedOut: 'Signed out',
        unavailable: 'Unavailable',
        noWallet: 'No balance',
        bonus: 'incl. {amount} bonus',
        accountHint: 'Sign in under Settings › Account',
        accountServiceHint: 'The DeepSeek account service is not available',
        humidity: 'Humidity {value}%',
        wind: 'Wind {value} km/h',
        windCalm: 'Calm',
        copyIp: 'Copy IP address',
        copied: 'Copied',
        copyFailed: 'Copy failed',
        refreshing: 'Refreshing…',
        unknown: 'unknown',
        justNow: 'just now',
        minutesAgo: '{n} min ago',
        days: 'days',
        hours: 'hrs',
        minutes: 'min',
        seconds: 'sec',
        festivalToday: 'Today: {name}',
        festivalNext: 'In {days} days: {name}',
        festivalNextOne: 'Tomorrow: {name}',
        noFestival: 'No festival today',
        settingsZone: 'Second time zone',
        settingsCountdown: 'Countdown target',
        settingsBalance: 'Show balance',
        settingsRefresh: 'Refresh weather, IP and balance',
        settingsNote: 'Drag the title bar to move the panel; the position is saved in the browser. The panel syncs every 15 seconds, weather and location refresh every 10–30 minutes, and the balance every minute.',
        settingsOffline: 'Not connected to the harness data route; retrying automatically.',
        dataFresh: 'Weather {weather} · IP {ip} · Balance {balance}',
        settingsCity: 'City (manual location)',
        settingsCityPlaceholder: 'e.g. Chifeng',
        settingsCityNote: 'Leave empty to locate by public IP. A filled city is also used for the weather query.',
        geoSource: 'Location source: {source}',
        sourceManual: 'manual',
        loading: 'Loading…',
        dataUnavailable: 'Data unavailable',
        placeUnknown: 'Location unknown',
        targetHint: 'Target time',
        dragHint: 'Drag the title bar to move the panel',
      },
      zh: {
        title: '悬浮信息窗',
        collapse: '收起',
        expand: '展开',
        settings: '设置',
        closeSettings: '关闭设置',
        refresh: '立即刷新',
        countdown: '倒计时',
        stopwatch: '正计时',
        set: '设定',
        edit: '编辑',
        clear: '清除',
        start: '开始',
        pause: '暂停',
        reset: '重置',
        notSet: '未设置',
        finished: '已结束',
        balance: '余额',
        signedOut: '未登录',
        unavailable: '不可用',
        noWallet: '暂无余额',
        bonus: '含赠送 {amount}',
        accountHint: '在「设置 › 账户」登录后显示',
        accountServiceHint: 'DeepSeek 账户服务不可用',
        humidity: '湿度 {value}%',
        wind: '风速 {value} km/h',
        windCalm: '无风',
        copyIp: '复制 IP',
        copied: '已复制',
        copyFailed: '复制失败',
        refreshing: '刷新中…',
        unknown: '未知',
        justNow: '刚刚',
        minutesAgo: '{n} 分钟前',
        days: '天',
        hours: '时',
        minutes: '分',
        seconds: '秒',
        festivalToday: '今天 {name}',
        festivalNext: '距{name}还有{days}天',
        festivalNextOne: '明天 {name}',
        noFestival: '今日无节日',
        settingsZone: '第二时区',
        settingsCountdown: '倒计时目标',
        settingsBalance: '显示余额',
        settingsRefresh: '刷新天气、IP 与余额',
        settingsNote: '拖动标题栏移动窗口，位置保存在浏览器；面板每 15 秒同步一次，天气与位置约 10–30 分钟刷新，余额约每分钟刷新。',
        settingsOffline: '与 Harness 的数据通道中断，正在自动重试。',
        dataFresh: '天气 {weather} · IP {ip} · 余额 {balance}',
        settingsCity: '城市（手动定位）',
        settingsCityPlaceholder: '例如 赤峰',
        settingsCityNote: '留空则按公网 IP 定位；填写的城市同时用于天气查询（需为可识别的城市名）。',
        geoSource: '定位来源：{source}',
        sourceManual: '手动',
        loading: '加载中…',
        dataUnavailable: '数据不可用',
        placeUnknown: '位置未知',
        targetHint: '目标时间',
        dragHint: '拖动标题栏可移动窗口',
      },
    }

    /* ------------------------------------------------------------------ *
     * Locale plumbing: the slot entry renders outside the slot's own t seat,
     * so the plugin binds its namespace once and hands the function down.
     * ------------------------------------------------------------------ */

    const localeListeners = new Set()
    let readActiveLocale = () => 'zh-CN'

    /** @returns the active UI locale id, or a sane fallback. */
    function activeLocale() {
      try {
        const value = readActiveLocale()
        return typeof value === 'string' && value !== '' ? value : 'zh-CN'
      } catch (error) {
        return 'zh-CN'
      }
    }

    /** @param locale - active locale id. @returns 'zh' or 'en'. */
    function languageOf(locale) {
      return /^zh/i.test(locale) ? 'zh' : 'en'
    }

    /** Re-render the widget when the UI language changes. */
    function useLocaleRevision() {
      const [, bump] = useState(0)
      useEffect(() => {
        const listener = () => bump((value) => value + 1)
        localeListeners.add(listener)
        return () => { localeListeners.delete(listener) }
      }, [])
    }

    /* ------------------------------------------------------------------ *
     * Formatters
     * ------------------------------------------------------------------ */

    const formatters = new Map()

    function formatterFor(locale, options, timeZone) {
      const key = `${locale}|${timeZone === undefined ? '' : timeZone}|${JSON.stringify(options)}`
      const cached = formatters.get(key)
      if (cached !== undefined) return cached
      let built = null
      try {
        built = new Intl.DateTimeFormat(locale, timeZone === undefined ? options : { ...options, timeZone })
      } catch (error) {
        built = null
      }
      formatters.set(key, built)
      return built
    }

    function formatDate(date, locale, options, timeZone) {
      const built = formatterFor(locale, options, timeZone)
      if (built === null) return ''
      try {
        return built.format(date)
      } catch (error) {
        return ''
      }
    }

    const pad2 = (value) => String(value).padStart(2, '0')

    /** @returns a valid IANA location for the select, or the fallback. */
    function isTimeZone(value) {
      if (typeof value !== 'string' || value === '') return false
      try {
        new Intl.DateTimeFormat('en-US', { timeZone: value })
        return true
      } catch (error) {
        return false
      }
    }

    /* ------------------------------------------------------------------ *
     * Chinese lunar calendar (1900-2100), festivals, ganzhi
     * ------------------------------------------------------------------ */

    // Bit table, one entry per lunar year: leap month in the low nibble, then
    // one bit per month (1 = 30 days, 0 = 29), and the leap month's length bit.
    const LUNAR_INFO = [
      0x04bd8, 0x04ae0, 0x0a570, 0x054d5, 0x0d260, 0x0d950, 0x16554, 0x056a0, 0x09ad0, 0x055d2,
      0x04ae0, 0x0a5b6, 0x0a4d0, 0x0d250, 0x1d255, 0x0b540, 0x0d6a0, 0x0ada2, 0x095b0, 0x14977,
      0x04970, 0x0a4b0, 0x0b4b5, 0x06a50, 0x06d40, 0x1ab54, 0x02b60, 0x09570, 0x052f2, 0x04970,
      0x06566, 0x0d4a0, 0x0ea50, 0x06e95, 0x05ad0, 0x02b60, 0x186e3, 0x092e0, 0x1c8d7, 0x0c950,
      0x0d4a0, 0x1d8a6, 0x0b550, 0x056a0, 0x1a5b4, 0x025d0, 0x092d0, 0x0d2b2, 0x0a950, 0x0b557,
      0x06ca0, 0x0b550, 0x15355, 0x04da0, 0x0a5b0, 0x14573, 0x052b0, 0x0a9a8, 0x0e950, 0x06aa0,
      0x0aea6, 0x0ab50, 0x04b60, 0x0aae4, 0x0a570, 0x05260, 0x0f263, 0x0d950, 0x05b57, 0x056a0,
      0x096d0, 0x04dd5, 0x04ad0, 0x0a4d0, 0x0d4d4, 0x0d250, 0x0d558, 0x0b540, 0x0b6a0, 0x195a6,
      0x095b0, 0x049b0, 0x0a974, 0x0a4b0, 0x0b27a, 0x06a50, 0x06d40, 0x0af46, 0x0ab60, 0x09570,
      0x04af5, 0x04970, 0x064b0, 0x074a3, 0x0ea50, 0x06b58, 0x055c0, 0x0ab60, 0x096d5, 0x092e0,
      0x0c960, 0x0d954, 0x0d4a0, 0x0da50, 0x07552, 0x056a0, 0x0abb7, 0x025d0, 0x092d0, 0x0cab5,
      0x0a950, 0x0b4a0, 0x0baa4, 0x0ad50, 0x055d9, 0x04ba0, 0x0a5b0, 0x15176, 0x052b0, 0x0a930,
      0x07954, 0x06aa0, 0x0ad50, 0x05b52, 0x04b60, 0x0a6e6, 0x0a4e0, 0x0d260, 0x0ea65, 0x0d530,
      0x05aa0, 0x076a3, 0x096d0, 0x04afb, 0x04ad0, 0x0a4d0, 0x1d0b6, 0x0d250, 0x0d520, 0x0dd45,
      0x0b5a0, 0x056d0, 0x055b2, 0x049b0, 0x0a577, 0x0a4b0, 0x0aa50, 0x1b255, 0x06d20, 0x0ada0,
      0x14b63, 0x09370, 0x049f8, 0x04970, 0x064b0, 0x168a6, 0x0ea50, 0x06b20, 0x1a6c4, 0x0aae0,
      0x0a2e0, 0x0d2e3, 0x0c960, 0x0d557, 0x0d4a0, 0x0da50, 0x05d55, 0x056a0, 0x0a6d0, 0x055d4,
      0x052d0, 0x0a9b8, 0x0a950, 0x0b4a0, 0x0b6a6, 0x0ad50, 0x055a0, 0x0aba4, 0x0a5b0, 0x052b0,
      0x0b273, 0x06930, 0x07337, 0x06aa0, 0x0ad50, 0x14b55, 0x04b60, 0x0a570, 0x054e4, 0x0d160,
      0x0e968, 0x0d520, 0x0daa0, 0x16aa6, 0x056d0, 0x04ae0, 0x0a9d4, 0x0a2d0, 0x0d150, 0x0f252,
      0x0d520,
    ]
    const DAY_MS = 86400000
    const LUNAR_EPOCH = Date.UTC(1900, 0, 31) // 1900-01-31 is lunar 1900-01-01
    const ZH_MONTHS = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '腊']
    const ZH_DAY_TENS = ['初', '十', '廿', '三']
    const ZH_DIGITS = ['十', '一', '二', '三', '四', '五', '六', '七', '八', '九']
    const GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸']
    const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥']
    const GAN_PINYIN = ['Jia', 'Yi', 'Bing', 'Ding', 'Wu', 'Ji', 'Geng', 'Xin', 'Ren', 'Gui']
    const ZHI_PINYIN = ['Zi', 'Chou', 'Yin', 'Mao', 'Chen', 'Si', 'Wu', 'Wei', 'Shen', 'You', 'Xu', 'Hai']
    const ZODIAC_ZH = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪']
    const ZODIAC_EN = ['Rat', 'Ox', 'Tiger', 'Rabbit', 'Dragon', 'Snake', 'Horse', 'Goat', 'Monkey', 'Rooster', 'Dog', 'Pig']

    function leapMonthOf(year) { return LUNAR_INFO[year - 1900] & 0xf }
    function leapDaysOf(year) { return leapMonthOf(year) === 0 ? 0 : ((LUNAR_INFO[year - 1900] & 0x10000) === 0 ? 29 : 30) }
    function monthDaysOf(year, month) { return (LUNAR_INFO[year - 1900] & (0x10000 >> month)) === 0 ? 29 : 30 }
    function yearDaysOf(year) {
      let total = 348
      for (let bit = 0x8000; bit > 0x8; bit >>= 1) {
        if ((LUNAR_INFO[year - 1900] & bit) !== 0) total += 1
      }
      return total + leapDaysOf(year)
    }

    /**
     * Convert one Gregorian date to its lunar date.
     * @param year - Gregorian year.
     * @param month - Gregorian month (1-based).
     * @param day - Gregorian day.
     * @returns lunar year, month, day, and whether the month is the leap one.
     */
    function solarToLunar(year, month, day) {
      let offset = Math.round((Date.UTC(year, month - 1, day) - LUNAR_EPOCH) / DAY_MS)
      let cursor = 0
      let span = 0
      for (cursor = 1900; cursor < 2101 && offset > 0; cursor += 1) {
        span = yearDaysOf(cursor)
        offset -= span
      }
      if (offset < 0) {
        offset += span
        cursor -= 1
      }
      const lunarYear = cursor
      const leap = leapMonthOf(lunarYear)
      let isLeap = false
      for (cursor = 1; cursor < 13 && offset > 0; cursor += 1) {
        if (leap > 0 && cursor === leap + 1 && !isLeap) {
          cursor -= 1
          isLeap = true
          span = leapDaysOf(lunarYear)
        } else {
          span = monthDaysOf(lunarYear, cursor)
        }
        if (isLeap && cursor === leap + 1) isLeap = false
        offset -= span
      }
      if (offset === 0 && leap > 0 && cursor === leap + 1) {
        if (isLeap) isLeap = false
        else {
          isLeap = true
          cursor -= 1
        }
      }
      if (offset < 0) {
        offset += span
        cursor -= 1
      }
      return { year: lunarYear, month: cursor, day: offset + 1, leap: isLeap }
    }

    function zhDayName(day) {
      if (day === 10) return '初十'
      if (day === 20) return '二十'
      if (day === 30) return '三十'
      return ZH_DAY_TENS[Math.floor(day / 10)] + ZH_DIGITS[day % 10]
    }

    function lunarText(lunar, lang) {
      const ganzhiIndex = (lunar.year - 4) % 10
      const zhiIndex = (lunar.year - 4) % 12
      if (lang === 'zh') {
        const month = `${lunar.leap ? '闰' : ''}${ZH_MONTHS[lunar.month - 1]}月`
        return `农历 ${month}${zhDayName(lunar.day)} · ${GAN[ganzhiIndex]}${ZHI[zhiIndex]}${ZODIAC_ZH[zhiIndex]}年`
      }
      const month = `${lunar.leap ? 'leap month ' : 'month '}${lunar.month}`
      return `Lunar ${month}, day ${lunar.day} · ${GAN_PINYIN[ganzhiIndex]}${ZHI_PINYIN[zhiIndex]} (${ZODIAC_EN[zhiIndex]})`
    }

    const SOLAR_FESTIVALS = [
      { month: 1, day: 1, zh: '元旦', en: "New Year's Day" },
      { month: 2, day: 14, zh: '情人节', en: "Valentine's Day" },
      { month: 3, day: 8, zh: '妇女节', en: "Women's Day" },
      { month: 3, day: 12, zh: '植树节', en: 'Arbor Day' },
      { month: 4, day: 1, zh: '愚人节', en: "April Fools' Day" },
      { month: 5, day: 1, zh: '劳动节', en: 'Labour Day' },
      { month: 5, day: 4, zh: '青年节', en: 'Youth Day' },
      { month: 6, day: 1, zh: '儿童节', en: "Children's Day" },
      { month: 7, day: 1, zh: '建党节', en: 'CPC Founding Day' },
      { month: 8, day: 1, zh: '建军节', en: 'Army Day' },
      { month: 9, day: 10, zh: '教师节', en: "Teachers' Day" },
      { month: 10, day: 1, zh: '国庆节', en: 'National Day' },
      { month: 12, day: 24, zh: '平安夜', en: 'Christmas Eve' },
      { month: 12, day: 25, zh: '圣诞节', en: 'Christmas' },
      { month: 12, day: 31, zh: '跨年夜', en: "New Year's Eve" },
    ]

    const LUNAR_FESTIVALS = [
      { month: 1, day: 1, zh: '春节', en: 'Spring Festival' },
      { month: 1, day: 15, zh: '元宵节', en: 'Lantern Festival' },
      { month: 2, day: 2, zh: '龙抬头', en: 'Dragon Head Raising' },
      { month: 5, day: 5, zh: '端午节', en: 'Dragon Boat Festival' },
      { month: 7, day: 7, zh: '七夕节', en: 'Qixi Festival' },
      { month: 7, day: 15, zh: '中元节', en: 'Ghost Festival' },
      { month: 8, day: 15, zh: '中秋节', en: 'Mid-Autumn Festival' },
      { month: 9, day: 9, zh: '重阳节', en: 'Double Ninth Festival' },
      { month: 12, day: 8, zh: '腊八节', en: 'Laba Festival' },
    ]

    // nth weekday of a Gregorian month: 0 = Sunday.
    const WEEKDAY_FESTIVALS = [
      { month: 5, weekday: 0, nth: 2, zh: '母亲节', en: "Mother's Day" },
      { month: 6, weekday: 0, nth: 3, zh: '父亲节', en: "Father's Day" },
      { month: 11, weekday: 4, nth: 4, zh: '感恩节', en: 'Thanksgiving' },
    ]

    function nthWeekdayOfMonth(year, month, weekday, nth) {
      const first = new Date(year, month - 1, 1)
      const shift = (weekday - first.getDay() + 7) % 7
      return 1 + shift + (nth - 1) * 7
    }

    /**
     * Festivals that fall on one Gregorian date.
     * @returns a non-empty list of {zh, en} festival names.
     */
    function festivalsOn(date) {
      const year = date.getFullYear()
      const month = date.getMonth() + 1
      const day = date.getDate()
      const found = []
      for (const festival of SOLAR_FESTIVALS) {
        if (festival.month === month && festival.day === day) found.push(festival)
      }
      for (const festival of WEEKDAY_FESTIVALS) {
        if (festival.month !== month) continue
        if (nthWeekdayOfMonth(year, month, festival.weekday, festival.nth) === day) found.push(festival)
      }
      const lunar = solarToLunar(year, month, day)
      if (!lunar.leap) {
        for (const festival of LUNAR_FESTIVALS) {
          if (festival.month === lunar.month && festival.day === lunar.day) found.push(festival)
        }
      }
      // New Year's Eve: the day before lunar 1-1 of the next lunar year.
      if (lunar.month === 12) {
        const next = solarToLunar(year, month, day + 1)
        if (next.month === 1 && next.day === 1 && next.year === lunar.year + 1) {
          found.push({ zh: '除夕', en: "Lunar New Year's Eve" })
        }
      }
      return found
    }

    function nameOf(item, lang) {
      return lang === 'zh' ? item.zh : item.en
    }

    /** Next festival strictly after `date`, scanning a bounded window. */
    function nextFestivalAfter(date) {
      const start = new Date(date.getFullYear(), date.getMonth(), date.getDate())
      for (let offset = 1; offset <= 400; offset += 1) {
        const candidate = new Date(start.getFullYear(), start.getMonth(), start.getDate() + offset)
        const festivals = festivalsOn(candidate)
        if (festivals.length > 0) return { days: offset, festival: festivals[0] }
      }
      return null
    }

    const dayInfoCache = new Map()

    /** Per-day lunar/festival facts, cached by calendar day. */
    function dayInfo(date) {
      const key = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`
      const cached = dayInfoCache.get(key)
      if (cached !== undefined) return cached
      const lunar = solarToLunar(date.getFullYear(), date.getMonth() + 1, date.getDate())
      const info = { lunar, festivals: festivalsOn(date), next: nextFestivalAfter(date) }
      if (dayInfoCache.size > 40) dayInfoCache.clear()
      dayInfoCache.set(key, info)
      return info
    }

    /* ------------------------------------------------------------------ *
     * Weather condition names and glyph categories (WWO weather codes)
     * ------------------------------------------------------------------ */

    const WEATHER_CODES = {
      113: ['晴', 'Sunny'],
      116: ['多云', 'Partly cloudy'],
      119: ['阴', 'Cloudy'],
      122: ['阴', 'Overcast'],
      143: ['薄雾', 'Mist'],
      176: ['局部阵雨', 'Patchy rain'],
      179: ['局部阵雪', 'Patchy snow'],
      182: ['雨夹雪', 'Sleet'],
      185: ['冻毛毛雨', 'Freezing drizzle'],
      200: ['雷阵雨', 'Thundery outbreaks'],
      227: ['扬雪', 'Blowing snow'],
      230: ['暴风雪', 'Blizzard'],
      248: ['雾', 'Fog'],
      260: ['冻雾', 'Freezing fog'],
      263: ['零星毛毛雨', 'Patchy drizzle'],
      266: ['毛毛雨', 'Light drizzle'],
      281: ['冻毛毛雨', 'Freezing drizzle'],
      284: ['强冻毛毛雨', 'Heavy freezing drizzle'],
      293: ['零星小雨', 'Patchy light rain'],
      296: ['小雨', 'Light rain'],
      299: ['中雨', 'Moderate rain'],
      302: ['中雨', 'Moderate rain'],
      305: ['大雨', 'Heavy rain'],
      308: ['暴雨', 'Torrential rain'],
      311: ['小冻雨', 'Light freezing rain'],
      314: ['冻雨', 'Freezing rain'],
      317: ['小雨夹雪', 'Light sleet'],
      320: ['雨夹雪', 'Sleet'],
      323: ['小雪', 'Patchy light snow'],
      326: ['小雪', 'Light snow'],
      329: ['中雪', 'Patchy moderate snow'],
      332: ['中雪', 'Moderate snow'],
      335: ['大雪', 'Patchy heavy snow'],
      338: ['大雪', 'Heavy snow'],
      350: ['冰粒', 'Ice pellets'],
      353: ['小阵雨', 'Light rain shower'],
      356: ['中阵雨', 'Moderate rain shower'],
      359: ['强阵雨', 'Torrential rain shower'],
      362: ['小阵雪', 'Light sleet shower'],
      365: ['中阵雪', 'Moderate sleet shower'],
      368: ['小阵雪', 'Light snow shower'],
      371: ['大阵雪', 'Heavy snow shower'],
      374: ['小冰粒', 'Light ice pellets'],
      377: ['中冰粒', 'Moderate ice pellets'],
      386: ['雷阵雨', 'Patchy rain with thunder'],
      389: ['强雷雨', 'Heavy rain with thunder'],
      392: ['雷阵雪', 'Patchy snow with thunder'],
      395: ['强雷阵雪', 'Heavy snow with thunder'],
    }

    const WEATHER_KINDS = {
      sun: [113],
      partly: [116],
      cloud: [119, 122],
      fog: [143, 248, 260],
      rain: [176, 185, 263, 266, 281, 284, 293, 296, 299, 302, 305, 308, 311, 314, 317, 320, 350, 353, 356, 359, 374, 377],
      snow: [179, 182, 227, 230, 323, 326, 329, 332, 335, 338, 362, 365, 368, 371, 392, 395],
      thunder: [200, 386, 389],
    }

    function weatherKind(code) {
      if (typeof code !== 'number') return 'cloud'
      for (const [kind, codes] of Object.entries(WEATHER_KINDS)) {
        if (codes.includes(code)) return kind
      }
      return 'cloud'
    }

    function weatherText(code, fallback, lang) {
      const entry = typeof code === 'number' ? WEATHER_CODES[code] : undefined
      if (entry !== undefined) return lang === 'zh' ? entry[0] : entry[1]
      return typeof fallback === 'string' && fallback !== '' ? fallback : ''
    }

    /* ------------------------------------------------------------------ *
     * Second time zones
     * ------------------------------------------------------------------ */

    const ZONES = [
      { id: 'Asia/Shanghai', zh: '上海', en: 'Shanghai' },
      { id: 'Asia/Tokyo', zh: '东京', en: 'Tokyo' },
      { id: 'Asia/Seoul', zh: '首尔', en: 'Seoul' },
      { id: 'Asia/Singapore', zh: '新加坡', en: 'Singapore' },
      { id: 'Asia/Hong_Kong', zh: '香港', en: 'Hong Kong' },
      { id: 'Asia/Bangkok', zh: '曼谷', en: 'Bangkok' },
      { id: 'Asia/Dubai', zh: '迪拜', en: 'Dubai' },
      { id: 'Europe/London', zh: '伦敦', en: 'London' },
      { id: 'Europe/Paris', zh: '巴黎', en: 'Paris' },
      { id: 'Europe/Berlin', zh: '柏林', en: 'Berlin' },
      { id: 'Europe/Moscow', zh: '莫斯科', en: 'Moscow' },
      { id: 'America/New_York', zh: '纽约', en: 'New York' },
      { id: 'America/Chicago', zh: '芝加哥', en: 'Chicago' },
      { id: 'America/Los_Angeles', zh: '洛杉矶', en: 'Los Angeles' },
      { id: 'America/Sao_Paulo', zh: '圣保罗', en: 'São Paulo' },
      { id: 'Australia/Sydney', zh: '悉尼', en: 'Sydney' },
      { id: 'Pacific/Auckland', zh: '奥克兰', en: 'Auckland' },
      { id: 'UTC', zh: '协调世界时', en: 'UTC' },
    ]

    function zoneName(zoneId, lang) {
      const known = ZONES.find((zone) => zone.id === zoneId)
      if (known !== undefined) return lang === 'zh' ? known.zh : known.en
      return zoneId
    }

    /** Short UTC offset such as "UTC+9", or an empty string without support. */
    function zoneOffset(zoneId, date) {
      try {
        const parts = new Intl.DateTimeFormat('en-US', { timeZone: zoneId, timeZoneName: 'shortOffset' }).formatToParts(date)
        const part = parts.find((entry) => entry.type === 'timeZoneName')
        return part === undefined ? '' : part.value.replace('GMT', 'UTC')
      } catch (error) {
        return ''
      }
    }

    /* ------------------------------------------------------------------ *
     * Persistence
     * ------------------------------------------------------------------ */

    function readStored() {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY)
        if (raw === null) return null
        const parsed = JSON.parse(raw)
        return parsed !== null && typeof parsed === 'object' ? parsed : null
      } catch (error) {
        return null
      }
    }

    function writeStored(value) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
      } catch (error) {
        // Private-mode browsers refuse storage; the widget then just forgets.
      }
    }

    function normalizeStopwatch(value) {
      const source = value !== null && typeof value === 'object' ? value : {}
      const elapsed = typeof source.elapsed === 'number' && Number.isFinite(source.elapsed) && source.elapsed >= 0 ? source.elapsed : 0
      const startedAt = typeof source.startedAt === 'number' && Number.isFinite(source.startedAt) ? source.startedAt : null
      return { elapsed, startedAt }
    }

    function readState() {
      const stored = readStored()
      const source = stored === null ? {} : stored
      const storedPosition = source.pos !== null && typeof source.pos === 'object' ? source.pos : null
      const validPosition = storedPosition !== null && Number.isFinite(storedPosition.x) && Number.isFinite(storedPosition.y)
      return {
        pos: validPosition ? { x: storedPosition.x, y: storedPosition.y } : { x: null, y: null },
        collapsed: source.collapsed === true,
        zone: isTimeZone(source.zone) ? source.zone : DEFAULT_ZONE,
        target: typeof source.target === 'string' ? source.target : '',
        stopwatch: normalizeStopwatch(source.stopwatch),
        showBalance: source.showBalance !== false,
        cityOverride: typeof source.cityOverride === 'string' ? source.cityOverride.slice(0, 40) : '',
      }
    }

    /* ------------------------------------------------------------------ *
     * Viewport helpers
     * ------------------------------------------------------------------ */

    function defaultPosition(width) {
      const viewportWidth = window.innerWidth
      const viewportHeight = window.innerHeight
      return {
        x: Math.max(EDGE, viewportWidth - width - 16),
        y: Math.min(Math.max(EDGE, 96), Math.max(EDGE, viewportHeight - 460)),
      }
    }

    function clampToViewport(position, width, height) {
      const maxX = Math.max(EDGE, window.innerWidth - width - EDGE)
      const maxY = Math.max(EDGE, window.innerHeight - height - EDGE)
      return {
        x: Math.min(Math.max(EDGE, position.x), maxX),
        y: Math.min(Math.max(EDGE, position.y), maxY),
      }
    }

    /* ------------------------------------------------------------------ *
     * Inline icons
     * ------------------------------------------------------------------ */

    const ICON_PATHS = {
      grip: [
        ['circle', { cx: 9, cy: 7, r: 1.1 }], ['circle', { cx: 15, cy: 7, r: 1.1 }],
        ['circle', { cx: 9, cy: 12, r: 1.1 }], ['circle', { cx: 15, cy: 12, r: 1.1 }],
        ['circle', { cx: 9, cy: 17, r: 1.1 }], ['circle', { cx: 15, cy: 17, r: 1.1 }],
      ],
      clock: [['circle', { cx: 12, cy: 12, r: 8 }], ['path', { d: 'M12 7.4V12l3.1 2' }]],
      hourglass: [['path', { d: 'M7 3.5h10M7 20.5h10M8 3.5c0 3.8 3 5.2 4 8.5 1-3.3 4-4.7 4-8.5M8 20.5c0-3.8 3-5.2 4-8.5 1 3.3 4 4.7 4 8.5' }]],
      timer: [['circle', { cx: 12, cy: 13.5, r: 7 }], ['path', { d: 'M12 13.5V10M10 2.5h4M12 6.5V3.4M18.5 6.5l1.2-1.2' }]],
      wallet: [['rect', { x: 3, y: 6.5, width: 18, height: 12, rx: 3 }], ['path', { d: 'M3 10h18M16.2 14.5h1.6' }]],
      pin: [['path', { d: 'M12 21c0 0 6.2-5.4 6.2-10.3a6.2 6.2 0 1 0-12.4 0C5.8 15.6 12 21 12 21Z' }], ['circle', { cx: 12, cy: 10.6, r: 2.3 }]],
      spark: [['path', { d: 'M12 3.2l1.9 5.2 5.2 1.9-5.2 1.9L12 17.4l-1.9-5.2L4.9 10.3l5.2-1.9L12 3.2Z' }]],
      sliders: [['path', { d: 'M4 7.5h9.4M17.6 7.5H20M4 12h4.4M11 12h9M4 16.5h9.4M17.6 16.5H20' }], ['circle', { cx: 15.5, cy: 7.5, r: 1.7 }], ['circle', { cx: 9.6, cy: 12, r: 1.7 }], ['circle', { cx: 15.5, cy: 16.5, r: 1.7 }]],
      refresh: [['path', { d: 'M19.5 12a7.5 7.5 0 1 1-2.2-5.3' }], ['path', { d: 'M19.6 3.9v4.2h-4.2' }]],
      chevronUp: [['path', { d: 'M6.5 14.5 12 9l5.5 5.5' }]],
      chevronDown: [['path', { d: 'M6.5 9.5 12 15l5.5-5.5' }]],
      copy: [['rect', { x: 9, y: 9, width: 11, height: 11, rx: 2 }], ['path', { d: 'M5 15V6.5A2.5 2.5 0 0 1 7.5 4H16' }]],
      check: [['path', { d: 'M5 12.5 9.5 17 19 7' }]],
      alert: [['path', { d: 'M12 4.5 21 19.5H3L12 4.5Z' }], ['path', { d: 'M12 10v4M12 17h.01' }]],
    }

    function Icon({ name, size }) {
      const paths = ICON_PATHS[name] === undefined ? [] : ICON_PATHS[name]
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.6,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
        style: { display: 'block', flex: 'none' },
      }, paths.map((entry, index) => h(entry[0], { key: index, ...entry[1] })))
    }

    /* ------------------------------------------------------------------ *
     * Weather glyph
     * ------------------------------------------------------------------ */

    const SUN_RAYS = [
      [12, 4.7, 12, 2.5], [17.2, 6.8, 18.7, 5.3], [19.3, 12, 21.5, 12], [17.2, 17.2, 18.7, 18.7],
      [12, 19.3, 12, 21.5], [6.8, 17.2, 5.3, 18.7], [4.7, 12, 2.5, 12], [6.8, 6.8, 5.3, 5.3],
    ]
    const CLOUD_PATH = 'M7 18.3h9.5a3.35 3.35 0 0 0 .4-6.65 5.05 5.05 0 0 0-9.55-1.25A3.65 3.65 0 0 0 7 18.3Z'

    function cloudShape(key) {
      return h('path', { key, d: CLOUD_PATH, fill: 'var(--dsw-alias-label-secondary)', opacity: 0.85 })
    }

    function WeatherGlyph({ kind, size }) {
      const svg = {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': 'true',
        style: { display: 'block', flex: 'none' },
      }
      if (kind === 'sun') {
        return h('svg', svg,
          h('circle', { cx: 12, cy: 12, r: 4.2, fill: 'var(--dsw-alias-state-warn-primary)' }),
          SUN_RAYS.map((ray, index) => h('line', {
            key: index,
            x1: ray[0], y1: ray[1], x2: ray[2], y2: ray[3],
            stroke: 'var(--dsw-alias-state-warn-primary)', strokeWidth: 1.7, strokeLinecap: 'round',
          })))
      }
      if (kind === 'partly') {
        return h('svg', svg,
          h('circle', { cx: 9.4, cy: 9.2, r: 3.1, fill: 'var(--dsw-alias-state-warn-primary)' }),
          h('path', { d: 'M9.4 3.6v1.4M4.6 9.2H3.2M15.4 4.4l-1 1M4.5 4.4l1 1', stroke: 'var(--dsw-alias-state-warn-primary)', strokeWidth: 1.5, strokeLinecap: 'round' }),
          cloudShape('d'))
      }
      if (kind === 'rain') {
        return h('svg', svg,
          cloudShape('c'),
          [7.6, 12, 16.4].map((x, index) => h('line', {
            key: index, x1: x, y1: 19.4, x2: x - 0.9, y2: 22.1,
            stroke: 'var(--dsw-alias-brand-primary)', strokeWidth: 1.6, strokeLinecap: 'round',
          })))
      }
      if (kind === 'snow') {
        return h('svg', svg,
          cloudShape('c'),
          [7.6, 12, 16.4].map((x, index) => h('circle', {
            key: index, cx: x, cy: 20.2, r: 1.05, fill: 'var(--dsw-alias-brand-primary)',
          })))
      }
      if (kind === 'thunder') {
        return h('svg', svg,
          cloudShape('c'),
          h('path', { d: 'M12.8 15.2 9.9 19.4h2.4l-1 3 3.6-4.5h-2.3l1.2-2.7Z', fill: 'var(--dsw-alias-state-warn-primary)' }))
      }
      if (kind === 'fog') {
        return h('svg', svg,
          cloudShape('c'),
          h('path', { d: 'M6.4 20.2h11.2M8.6 22.4h8.4', stroke: 'var(--dsw-alias-label-secondary)', strokeWidth: 1.5, strokeLinecap: 'round', opacity: 0.8 }))
      }
      return h('svg', svg, cloudShape('c'))
    }

    /* ------------------------------------------------------------------ *
     * Small view pieces
     * ------------------------------------------------------------------ */

    function IconButton({ icon, label, onClick, active, expanded, disabled }) {
      return h('button', {
        type: 'button',
        className: 'dsh-iconbtn' + (active === true ? ' dsh-is-active' : ''),
        onClick,
        title: label,
        'aria-label': label,
        'aria-expanded': expanded === undefined ? undefined : expanded,
        'aria-busy': disabled === true ? true : undefined,
        disabled: disabled === true,
      }, h(Icon, { name: icon, size: 15 }))
    }

    function MiniButton({ label, onClick, title }) {
      return h('button', { type: 'button', className: 'dsh-mini', onClick, title: title === undefined ? label : title }, label)
    }

    function Units({ items }) {
      return h('div', { className: 'dsh-units' }, items.map((item, index) => h('div', { className: 'dsh-unit', key: index },
        h('div', { className: 'dsh-unit-num' }, item.value),
        h('div', { className: 'dsh-unit-cap' }, item.cap))))
    }

    const STOPWATCH_ZERO = { elapsed: 0, startedAt: null }

    /* ------------------------------------------------------------------ *
     * The widget
     * ------------------------------------------------------------------ */

    function DeskHud({ t }) {
      useLocaleRevision()
      const locale = activeLocale()
      const lang = languageOf(locale)

      const [now, setNow] = useState(() => new Date())
      const [state, setState] = useState(readState)
      const [settingsOpen, setSettingsOpen] = useState(false)
      const [live, setLive] = useState({ status: 'loading' })
      const [copyState, setCopyState] = useState('idle')
      const [refreshing, setRefreshing] = useState(false)
      const [draftTarget, setDraftTarget] = useState(() => readState().target)
      const [draftCity, setDraftCity] = useState(() => readState().cityOverride)
      const [focusTarget, setFocusTarget] = useState(false)

      const rootRef = useRef(null)
      const dragRef = useRef(null)
      const suppressClickRef = useRef(false)
      const requestRef = useRef(0)
      const targetInputRef = useRef(null)

      useEffect(() => {
        // Wake on each wall-clock second so the display never drifts.
        let timer = 0
        const tick = () => {
          setNow(new Date())
          timer = window.setTimeout(tick, 1000 - (Date.now() % 1000) + 8)
        }
        tick()
        return () => window.clearTimeout(timer)
      }, [])

      useEffect(() => {
        // A drag produces a position per pointer move; coalesce the writes.
        const timer = window.setTimeout(() => writeStored(state), 300)
        return () => window.clearTimeout(timer)
      }, [state])

      useEffect(() => { setDraftTarget(state.target) }, [state.target])
      useEffect(() => { setDraftCity(state.cityOverride) }, [state.cityOverride])

      const loadLive = useCallback(async (force) => {
        const requestId = requestRef.current + 1
        requestRef.current = requestId
        if (force === true) setRefreshing(true)
        const controller = new AbortController()
        const deadline = window.setTimeout(() => controller.abort(), 12000)
        try {
          const city = state.cityOverride
          const query = `?locale=${encodeURIComponent(activeLocale())}`
            + (city === '' ? '' : `&city=${encodeURIComponent(city)}`)
            + (force === true ? '&force=1' : '')
          const response = await fetch(ROUTE + query, { cache: 'no-store', signal: controller.signal })
          if (!response.ok) throw new Error(`HTTP ${response.status}`)
          const payload = await response.json()
          if (payload === null || typeof payload !== 'object'
            || payload.sections === null || typeof payload.sections !== 'object') {
            throw new Error('malformed response')
          }
          if (requestId !== requestRef.current) return
          setLive({ status: 'ready', sections: payload.sections })
        } catch (error) {
          if (requestId !== requestRef.current) return
          const message = error instanceof Error ? error.message : String(error)
          setLive((previous) => previous.status === 'ready'
            ? { ...previous, error: message }
            : { status: 'error', error: message })
        } finally {
          window.clearTimeout(deadline)
          if (requestId === requestRef.current) setRefreshing(false)
        }
      }, [state.cityOverride])

      useEffect(() => {
        void loadLive(false)
        const timer = window.setInterval(() => {
          if (!document.hidden) void loadLive(false)
        }, POLL_MS)
        const onVisibility = () => {
          if (!document.hidden) void loadLive(false)
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => {
          window.clearInterval(timer)
          document.removeEventListener('visibilitychange', onVisibility)
        }
      }, [loadLive])

      useEffect(() => {
        if (!settingsOpen) return undefined
        const onKeyDown = (event) => {
          if (event.key === 'Escape') setSettingsOpen(false)
        }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
      }, [settingsOpen])

      useEffect(() => {
        if (!settingsOpen || !focusTarget) return
        setFocusTarget(false)
        const element = targetInputRef.current
        if (element === null) return
        element.focus()
        if (typeof element.scrollIntoView === 'function') element.scrollIntoView({ block: 'nearest' })
      }, [settingsOpen, focusTarget])

      const measureAndClamp = useCallback(() => {
        const element = rootRef.current
        if (element === null) return
        const rect = element.getBoundingClientRect()
        setState((current) => {
          const base = current.pos.x === null ? defaultPosition(rect.width) : current.pos
          const next = clampToViewport(base, rect.width, rect.height)
          if (next.x === current.pos.x && next.y === current.pos.y) return current
          return { ...current, pos: next }
        })
      }, [])

      useEffect(() => {
        const element = rootRef.current
        if (element === null) return
        const rect = element.getBoundingClientRect()
        setState((current) => {
          const base = current.pos.x === null ? defaultPosition(rect.width) : current.pos
          const next = clampToViewport(base, rect.width, rect.height)
          if (next.x === current.pos.x && next.y === current.pos.y) return current
          return { ...current, pos: next }
        })
      }, [state.collapsed])

      useEffect(() => {
        const onResize = () => measureAndClamp()
        window.addEventListener('resize', onResize)
        return () => window.removeEventListener('resize', onResize)
      }, [measureAndClamp])

      const onPointerDown = (event) => {
        if (event.pointerType === 'mouse' && event.button !== 0) return
        const target = event.target
        if (target === null || typeof target.closest !== 'function') return
        if (target.closest('button, input, select, textarea, a, label') !== null) return
        if (target.closest('[data-dsh-drag]') === null) return
        const element = rootRef.current
        if (element === null) return
        const rect = element.getBoundingClientRect()
        dragRef.current = {
          pointerId: event.pointerId,
          dx: event.clientX - rect.left,
          dy: event.clientY - rect.top,
          width: rect.width,
          height: rect.height,
          startX: event.clientX,
          startY: event.clientY,
          moved: false,
          handle: target.closest('.dsh-pill') === null ? 'card' : 'pill',
        }
        try {
          element.setPointerCapture(event.pointerId)
        } catch (error) {
          // Pointer capture is a convenience; the drag still follows move events.
        }
        event.preventDefault()
      }

      const endDrag = (pointerId, source) => {
        const drag = dragRef.current
        if (drag === null || (pointerId !== undefined && drag.pointerId !== pointerId)) return
        dragRef.current = null
        if (drag.moved) {
          suppressClickRef.current = true
          window.setTimeout(() => { suppressClickRef.current = false }, 0)
        }
        const element = rootRef.current
        if (element !== null) {
          try {
            element.releasePointerCapture(drag.pointerId)
          } catch (error) {
            // Already released, or capture was never taken.
          }
        }
        // A click on the collapsed pill is a tap, not a drag: pointer capture
        // retargets the following click to the captured element, so expansion is
        // decided here instead of in an onClick that may never fire. The toggle
        // waits one task so the click is over before the card replaces the pill.
        if (source === 'up' && !drag.moved && drag.handle === 'pill') {
          window.setTimeout(toggleCollapse, 0)
        }
      }

      const onPointerMove = (event) => {
        const drag = dragRef.current
        if (drag === null || drag.pointerId !== event.pointerId) return
        // A mouse whose button was released while the window lost focus must not drag on.
        if (event.pointerType === 'mouse' && (event.buttons & 1) === 0) {
          endDrag(event.pointerId)
          return
        }
        if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 5) drag.moved = true
        const next = clampToViewport(
          { x: event.clientX - drag.dx, y: event.clientY - drag.dy },
          drag.width,
          drag.height,
        )
        setState((current) => ({ ...current, pos: { x: Math.round(next.x), y: Math.round(next.y) } }))
      }

      const onPointerUp = (event) => { endDrag(event.pointerId, 'up') }

      const onLostPointerCapture = (event) => { endDrag(event.pointerId) }

      const toggleCollapse = () => {
        if (suppressClickRef.current) {
          suppressClickRef.current = false
          return
        }
        setState((current) => ({ ...current, collapsed: !current.collapsed }))
      }

      const startStopwatch = () => {
        setState((current) => current.stopwatch.startedAt === null
          ? { ...current, stopwatch: { ...current.stopwatch, startedAt: Date.now() } }
          : current)
      }

      const pauseStopwatch = () => {
        setState((current) => {
          if (current.stopwatch.startedAt === null) return current
          return {
            ...current,
            stopwatch: {
              elapsed: current.stopwatch.elapsed + (Date.now() - current.stopwatch.startedAt),
              startedAt: null,
            },
          }
        })
      }

      const resetStopwatch = () => {
        setState((current) => ({ ...current, stopwatch: { ...STOPWATCH_ZERO } }))
      }

      const applyTarget = () => {
        const value = draftTarget.trim()
        if (value === '') {
          setState((current) => ({ ...current, target: '' }))
          return
        }
        if (Number.isNaN(new Date(value).getTime())) return
        setState((current) => ({ ...current, target: value }))
      }

      const clearTarget = () => {
        setDraftTarget('')
        setState((current) => ({ ...current, target: '' }))
      }

      const applyCity = () => {
        const value = draftCity.trim().slice(0, 40)
        setDraftCity(value)
        setState((current) => ({ ...current, cityOverride: value }))
      }

      const clearCity = () => {
        setDraftCity('')
        setState((current) => ({ ...current, cityOverride: '' }))
      }

      const copyIp = () => {
        const value = ipValue
        if (value === '') return
        const clipboard = window.navigator === undefined ? undefined : window.navigator.clipboard
        const report = (state) => {
          setCopyState(state)
          window.setTimeout(() => setCopyState('idle'), 1600)
        }
        if (clipboard === undefined || typeof clipboard.writeText !== 'function') {
          report('fail')
          return
        }
        void clipboard.writeText(value).then(() => report('ok')).catch(() => report('fail'))
      }

      const openTargetEditor = () => {
        setSettingsOpen(true)
        setFocusTarget(true)
      }

      /* ----- live data ----- */

      const sectionOf = (name) => {
        if (live.status !== 'ready' || live.sections === null || typeof live.sections !== 'object') return null
        const section = live.sections[name]
        return section !== null && typeof section === 'object' ? section : null
      }
      const valueOf = (section) => section !== null && section.status === 'ready'
        && section.value !== null && typeof section.value === 'object' ? section.value : null
      const ageLabel = (section) => {
        if (section === null || typeof section.at !== 'number' || section.at <= 0) return t('unknown')
        const minutes = Math.max(0, Math.floor((Date.now() - section.at) / 60000))
        return minutes < 1 ? t('justNow') : t('minutesAgo', { n: String(minutes) })
      }

      const geoSection = sectionOf('geo')
      const weatherSection = sectionOf('weather')
      const balanceSection = sectionOf('balance')
      const geo = valueOf(geoSection)
      const weather = valueOf(weatherSection)
      const balance = valueOf(balanceSection)

      const ipValue = geo !== null && typeof geo.ip === 'string' ? geo.ip : ''

      /* ----- clock and calendar ----- */

      const info = dayInfo(now)
      const dateLabel = lang === 'zh'
        ? `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日 ${formatDate(now, 'zh-CN', { weekday: 'long' })}`
        : formatDate(now, 'en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
      const lunarLabel = lunarText(info.lunar, lang)
      const festivalLabel = info.festivals.length > 0
        ? t('festivalToday', { name: info.festivals.map((festival) => nameOf(festival, lang)).join(lang === 'zh' ? '、' : ', ') })
        : info.next === null
          ? t('noFestival')
          : info.next.days === 1
            ? t('festivalNextOne', { name: nameOf(info.next.festival, lang) })
            : t('festivalNext', { name: nameOf(info.next.festival, lang), days: String(info.next.days) })

      /* ----- countdown ----- */

      const targetMs = state.target === '' ? null : new Date(state.target).getTime()
      const targetDate = targetMs === null || Number.isNaN(targetMs) ? null : new Date(targetMs)
      const targetLabel = targetDate === null ? '' : formatDate(targetDate, lang === 'zh' ? 'zh-CN' : 'en-US', {
        month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
      })
      const remaining = targetMs === null || Number.isNaN(targetMs) ? null : targetMs - now.getTime()
      const countdownItems = (() => {
        if (remaining === null || remaining <= 0) return null
        const totalSeconds = Math.floor(remaining / 1000)
        const days = Math.floor(totalSeconds / 86400)
        const hours = Math.floor((totalSeconds % 86400) / 3600)
        const minutes = Math.floor((totalSeconds % 3600) / 60)
        const seconds = totalSeconds % 60
        const items = [
          { value: pad2(hours), cap: t('hours') },
          { value: pad2(minutes), cap: t('minutes') },
          { value: pad2(seconds), cap: t('seconds') },
        ]
        if (days > 0) items.unshift({ value: String(days), cap: t('days') })
        return items
      })()

      /* ----- stopwatch ----- */

      const stopwatch = state.stopwatch
      const stopwatchMs = stopwatch.elapsed + (stopwatch.startedAt === null ? 0 : Math.max(0, now.getTime() - stopwatch.startedAt))
      const stopwatchItems = (() => {
        const totalSeconds = Math.floor(stopwatchMs / 1000)
        const hours = Math.floor(totalSeconds / 3600)
        const minutes = Math.floor((totalSeconds % 3600) / 60)
        const seconds = totalSeconds % 60
        return [
          { value: pad2(hours), cap: t('hours') },
          { value: pad2(minutes), cap: t('minutes') },
          { value: pad2(seconds), cap: t('seconds') },
        ]
      })()
      const stopwatchRunning = stopwatch.startedAt !== null

      /* ----- weather / place / zone ----- */

      const weatherKindName = weather === null ? 'cloud' : weatherKind(weather.code)
      const weatherLabel = weather === null ? '' : weatherText(weather.code, weather.description, lang)
      const temperatureLabel = weather === null || weather.tempC === null ? '' : `${Math.round(weather.tempC)}°`
      const weatherSub = weather === null
        ? (live.status === 'loading' ? t('loading') : t('dataUnavailable'))
        : [
            weather.humidity === null ? '' : t('humidity', { value: String(Math.round(weather.humidity)) }),
            weather.windKmph === null ? '' : (weather.windKmph < 1 ? t('windCalm') : t('wind', { value: String(Math.round(weather.windKmph)) })),
          ].filter((part) => part !== '').join(' · ')
      const highLowLabel = weather === null || weather.highC === null || weather.lowC === null
        ? ''
        : `↑${Math.round(weather.highC)}° ↓${Math.round(weather.lowC)}°`

      const overrideCity = state.cityOverride
      const cityValue = overrideCity !== ''
        ? overrideCity
        : (geo !== null && geo.city !== '' ? geo.city : (weather !== null && weather.area !== '' ? weather.area : ''))
      const regionValue = overrideCity === '' && geo !== null && geo.region !== '' && geo.region !== cityValue
        && !geo.region.startsWith(cityValue) && !cityValue.startsWith(geo.region) ? geo.region : ''
      const countryValue = overrideCity === ''
        ? (geo !== null && geo.country !== '' ? geo.country : (weather !== null && weather.country !== '' ? weather.country : ''))
        : ''
      const placeLabel = live.status === 'loading'
        ? '…'
        : ([[regionValue, cityValue].filter((part) => part !== '').join(' '), countryValue]
            .filter((part) => part !== '').join(' · ') || t('placeUnknown'))
      const ispLabel = geo !== null && geo.isp !== '' ? geo.isp : ''

      const zoneId = state.zone
      const zoneTime = formatDate(now, 'en-GB', { hour: '2-digit', minute: '2-digit', hour12: false }, zoneId)
      const zoneLocale = lang === 'zh' ? 'zh-CN' : 'en-US'
      const zoneDate = [
        formatDate(now, zoneLocale, { month: 'short', day: 'numeric' }, zoneId),
        formatDate(now, zoneLocale, { weekday: 'short' }, zoneId),
      ].filter((part) => part !== '').join(' ')
      const zoneMeta = [zoneOffset(zoneId, now), zoneDate].filter((part) => part !== '').join(' · ')

      /* ----- balance ----- */

      const balanceEntry = (() => {
        if (live.status === 'loading') return { text: '…', sub: '' }
        if (live.status !== 'ready') return { text: t('unavailable'), sub: '' }
        if (balance === null) return {
          text: t('unavailable'),
          sub: balanceSection !== null && balanceSection.status === 'error' ? t('accountServiceHint') : '',
        }
        if (balance.status === 'ready') {
          const symbol = balance.currency === 'USD' ? '$' : '¥'
          const amount = Number(balance.total)
          const formatted = Number.isFinite(amount)
            ? amount.toLocaleString(lang === 'zh' ? 'zh-CN' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
            : balance.total
          const granted = Number(balance.granted)
          const sub = Number.isFinite(granted) && granted > 0
            ? t('bonus', { amount: `${symbol}${granted.toFixed(2)}` })
            : ''
          return { text: `${symbol}${formatted}`, sub }
        }
        if (balance.status === 'signed-out') return { text: t('signedOut'), sub: t('accountHint') }
        if (balance.status === 'empty') return { text: t('noWallet'), sub: t('accountHint') }
        return { text: t('unavailable'), sub: '' }
      })()

      /* ----- tree ----- */

      const collapsed = state.collapsed
      const cardWidth = Math.max(220, Math.min(CARD_WIDTH, window.innerWidth - 2 * EDGE))
      const position = state.pos.x === null ? defaultPosition(collapsed ? PILL_WIDTH : cardWidth) : state.pos
      // Keep the panel inside the frame by scrolling its body, never by moving it.
      const cardMaxHeight = Math.max(240, window.innerHeight - position.y - EDGE)
      const clockText = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`

      const pill = h('div', {
        key: 'pill',
        className: 'dsh-pill',
        'data-dsh-drag': 'true',
        title: t('expand'),
      }, [
        h('span', { className: 'dsh-pill-dot', key: 'dot' }),
        h('span', { className: 'dsh-pill-time', key: 'time' }, `${clockText}:${pad2(now.getSeconds())}`),
        weather !== null && weather.tempC !== null
          ? h('span', { className: 'dsh-pill-temp', key: 'temp' }, `${Math.round(weather.tempC)}°`)
          : null,
        h('button', {
          key: 'expand',
          type: 'button',
          className: 'dsh-pill-expand',
          onClick: toggleCollapse,
          'aria-label': t('expand'),
          title: t('expand'),
        }, h(Icon, { name: 'chevronDown', size: 14 })),
      ])

      const weatherRow = h('div', { className: 'dsh-row', key: 'weather' }, [
        h('span', { className: 'dsh-row-icon', key: 'icon' }, h(WeatherGlyph, { kind: weatherKindName, size: 20 })),
        h('div', { className: 'dsh-row-main', key: 'main' }, [
          h('div', { className: 'dsh-line', key: 'line' }, [
            temperatureLabel === '' ? null : h('span', { className: 'dsh-strong', key: 'temp' }, temperatureLabel),
            weatherLabel === '' ? null : h('span', { className: 'dsh-muted', key: 'text' }, weatherLabel),
          ]),
          h('div', { className: 'dsh-sub', key: 'sub' }, weatherSub),
        ]),
        highLowLabel === '' ? null : h('div', { className: 'dsh-row-trailing dsh-muted', key: 'trailing' }, highLowLabel),
      ])

      const placeRow = h('div', { className: 'dsh-row', key: 'place' }, [
        h('span', { className: 'dsh-row-icon', key: 'icon' }, h(Icon, { name: 'pin', size: 16 })),
        h('div', { className: 'dsh-row-main', key: 'main' }, [
          h('div', { className: 'dsh-line', key: 'line' },
            h('span', { className: 'dsh-strong', key: 'place', title: placeLabel }, placeLabel === '' ? t('placeUnknown') : placeLabel)),
          h('div', { className: 'dsh-sub', key: 'sub' }, [
            ipValue === ''
              ? null
              : h('button', {
                  key: 'ip',
                  type: 'button',
                  className: 'dsh-ip',
                  onClick: copyIp,
                  title: t('copyIp'),
                  'aria-label': t('copyIp'),
                }, [
                  h('span', { className: 'dsh-ip-text', key: 'text' }, ipValue),
                  h('span', {
                    key: 'icon',
                    className: 'dsh-ip-icon' + (copyState === 'ok' ? ' dsh-is-ok' : copyState === 'fail' ? ' dsh-is-fail' : ''),
                  }, h(Icon, { name: copyState === 'ok' ? 'check' : copyState === 'fail' ? 'alert' : 'copy', size: 12 })),
                  h('span', { key: 'live', className: 'dsh-sr', 'aria-live': 'polite' },
                    copyState === 'ok' ? t('copied') : copyState === 'fail' ? t('copyFailed') : ''),
                ]),
            ispLabel === '' ? null : h('span', { key: 'isp', title: ispLabel }, ` · ${ispLabel}`),
          ]),
        ]),
      ])

      const zoneRow = h('div', { className: 'dsh-row', key: 'zone' }, [
        h('span', { className: 'dsh-row-icon', key: 'icon' }, h(Icon, { name: 'clock', size: 16 })),
        h('div', { className: 'dsh-row-main', key: 'main' }, [
          h('div', { className: 'dsh-line', key: 'line' }, [
            h('span', { className: 'dsh-strong', key: 'name' }, zoneName(zoneId, lang)),
            h('span', { className: 'dsh-zone-time', key: 'time' }, zoneTime),
          ]),
          h('div', { className: 'dsh-sub', key: 'sub' }, zoneMeta),
        ]),
      ])

      const countdownRow = h('div', { className: 'dsh-block', key: 'countdown' }, [
        h('div', { className: 'dsh-block-head', key: 'head' }, [
          h('span', { className: 'dsh-row-icon', key: 'icon' }, h(Icon, { name: 'hourglass', size: 15 })),
          h('span', { className: 'dsh-label', key: 'label' }, t('countdown')),
          targetLabel === '' ? null : h('span', { className: 'dsh-target', key: 'target', title: targetLabel }, targetLabel),
          h('span', { className: 'dsh-block-end', key: 'end' },
            h(MiniButton, { label: t('edit'), onClick: openTargetEditor, title: t('settingsCountdown') })),
        ]),
        countdownItems === null
          ? h('div', { className: 'dsh-empty', key: 'empty' }, remaining !== null && remaining <= 0 ? t('finished') : t('notSet'))
          : h(Units, { key: 'units', items: countdownItems }),
      ])

      const stopwatchRow = h('div', { className: 'dsh-block', key: 'stopwatch' }, [
        h('div', { className: 'dsh-block-head', key: 'head' }, [
          h('span', { className: 'dsh-row-icon', key: 'icon' }, h(Icon, { name: 'timer', size: 15 })),
          h('span', { className: 'dsh-label', key: 'label' }, t('stopwatch')),
          h('span', { className: 'dsh-block-end', key: 'end' }, [
            h(MiniButton, {
              key: 'toggle',
              label: stopwatchRunning ? t('pause') : t('start'),
              onClick: stopwatchRunning ? pauseStopwatch : startStopwatch,
            }),
            h(MiniButton, { key: 'reset', label: t('reset'), onClick: resetStopwatch }),
          ]),
        ]),
        h(Units, { key: 'units', items: stopwatchItems }),
      ])

      const balanceRow = state.showBalance
        ? h('div', { className: 'dsh-row dsh-row-last', key: 'balance' }, [
            h('span', { className: 'dsh-row-icon', key: 'icon' }, h(Icon, { name: 'wallet', size: 16 })),
            h('div', { className: 'dsh-row-main', key: 'main' }, [
              h('div', { className: 'dsh-line', key: 'line' }, h('span', { className: 'dsh-muted', key: 'label' }, t('balance'))),
              balanceEntry.sub === '' ? null : h('div', { className: 'dsh-sub', key: 'sub' }, balanceEntry.sub),
            ]),
            h('div', { className: 'dsh-balance', key: 'value' }, balanceEntry.text),
          ])
        : null

      const settingsPanel = settingsOpen
        ? h('div', { className: 'dsh-settings', key: 'settings' }, [
            h('div', { className: 'dsh-field', key: 'zone' }, [
              h('span', { className: 'dsh-field-label', key: 'label' }, t('settingsZone')),
              h('select', {
                key: 'select',
                className: 'dsh-select',
                value: zoneId,
                'aria-label': t('settingsZone'),
                onChange: (event) => {
                  const next = event.target.value
                  if (isTimeZone(next)) setState((current) => ({ ...current, zone: next }))
                },
              }, ZONES.map((zone) => h('option', { key: zone.id, value: zone.id }, `${lang === 'zh' ? zone.zh : zone.en} · ${zone.id}`))),
            ]),
            h('div', { className: 'dsh-field', key: 'city' }, [
              h('span', { className: 'dsh-field-label', key: 'label' }, t('settingsCity')),
              h('input', {
                key: 'input',
                type: 'text',
                className: 'dsh-input',
                value: draftCity,
                placeholder: t('settingsCityPlaceholder'),
                'aria-label': t('settingsCity'),
                maxLength: 40,
                onChange: (event) => setDraftCity(event.target.value),
                onKeyDown: (event) => {
                  if (event.key === 'Enter') applyCity()
                },
              }),
              h('div', { className: 'dsh-inline', key: 'row' }, [
                h(MiniButton, { key: 'apply', label: t('set'), onClick: applyCity }),
                h(MiniButton, { key: 'clear', label: t('clear'), onClick: clearCity }),
              ]),
              h('p', { className: 'dsh-note', key: 'hint' }, t('settingsCityNote')),
            ]),
            h('div', { className: 'dsh-field', key: 'target' }, [
              h('span', { className: 'dsh-field-label', key: 'label' }, t('settingsCountdown')),
              h('input', {
                key: 'input',
                ref: targetInputRef,
                type: 'datetime-local',
                className: 'dsh-input',
                value: draftTarget,
                title: t('targetHint'),
                'aria-label': t('settingsCountdown'),
                onChange: (event) => setDraftTarget(event.target.value),
                onKeyDown: (event) => {
                  if (event.key === 'Enter') applyTarget()
                },
              }),
              h('div', { className: 'dsh-inline', key: 'row' }, [
                h(MiniButton, { key: 'apply', label: t('set'), onClick: applyTarget }),
                h(MiniButton, { key: 'clear', label: t('clear'), onClick: clearTarget }),
              ]),
            ]),
            h('label', { className: 'dsh-switch', key: 'balance' }, [
              h('input', {
                key: 'check',
                type: 'checkbox',
                checked: state.showBalance,
                onChange: (event) => {
                  const checked = event.target.checked
                  setState((current) => ({ ...current, showBalance: checked }))
                },
              }),
              h('span', { key: 'text' }, t('settingsBalance')),
            ]),
            h('div', { className: 'dsh-inline', key: 'actions' },
              h(MiniButton, {
                label: refreshing ? t('refreshing') : t('settingsRefresh'),
                onClick: () => { void loadLive(true) },
              })),
            h('p', { className: 'dsh-note', key: 'source' }, t('geoSource', {
              source: state.cityOverride !== ''
                ? t('sourceManual')
                : (geo !== null && typeof geo.source === 'string' && geo.source !== '' ? geo.source : t('unknown')),
            })),
            h('p', { className: 'dsh-note', key: 'fresh' }, t('dataFresh', {
              weather: ageLabel(weatherSection),
              ip: ageLabel(geoSection),
              balance: ageLabel(balanceSection),
            })),
            h('p', { className: 'dsh-note', key: 'note' }, live.error === undefined ? t('settingsNote') : t('settingsOffline')),
          ])
        : null

      const card = h('div', { className: 'dsh-card', key: 'card' }, [
        h('header', { className: 'dsh-head', key: 'head', 'data-dsh-drag': 'true', title: t('dragHint') }, [
          h('span', { className: 'dsh-grip', key: 'grip' }, h(Icon, { name: 'grip', size: 14 })),
          h('span', { className: 'dsh-title', key: 'title' }, t('title')),
          h('span', { className: 'dsh-head-actions', key: 'actions' }, [
            h(IconButton, {
              key: 'refresh',
              icon: 'refresh',
              label: refreshing ? t('refreshing') : t('refresh'),
              disabled: refreshing,
              onClick: () => { void loadLive(true) },
            }),
            h(IconButton, {
              key: 'settings',
              icon: 'sliders',
              label: settingsOpen ? t('closeSettings') : t('settings'),
              active: settingsOpen,
              expanded: settingsOpen,
              onClick: () => setSettingsOpen((open) => !open),
            }),
            h(IconButton, { key: 'collapse', icon: 'chevronUp', label: t('collapse'), onClick: toggleCollapse }),
          ]),
        ]),
        h('div', { className: 'dsh-body', key: 'body' }, [
          h('div', { className: 'dsh-clock', key: 'clock' },
            h('span', { key: 'main' }, clockText),
            h('span', { className: 'dsh-clock-sec', key: 'sec' }, `:${pad2(now.getSeconds())}`)),
          h('div', { className: 'dsh-date', key: 'date' }, dateLabel),
          h('div', { className: 'dsh-lunar', key: 'lunar' }, lunarLabel),
          h('div', { className: 'dsh-festival' + (info.festivals.length > 0 ? '' : ' dsh-is-quiet'), key: 'festival' }, [
            h(Icon, { name: 'spark', size: 12, key: 'icon' }),
            h('span', { key: 'text' }, festivalLabel),
          ]),
          h('div', { className: 'dsh-rows', key: 'rows' }, [weatherRow, placeRow, zoneRow, countdownRow, stopwatchRow, balanceRow]),
          settingsPanel,
        ]),
      ])

      return h('aside', {
        ref: rootRef,
        className: 'dsh-root' + (collapsed ? ' dsh-is-collapsed' : ''),
        style: {
          left: `${position.x}px`,
          top: `${position.y}px`,
          width: collapsed ? 'auto' : `${cardWidth}px`,
          maxHeight: collapsed ? undefined : `${cardMaxHeight}px`,
        },
        'aria-label': t('title'),
        onPointerDown,
        onPointerMove,
        onPointerUp,
        onPointerCancel: onPointerUp,
        onLostPointerCapture,
      }, [h('style', { key: 'style' }, CSS_TEXT), collapsed ? pill : card])
    }

    /* ------------------------------------------------------------------ *
     * Styles: theme tokens only, host typography scale, click-through layer
     * ------------------------------------------------------------------ */

    const CSS_TEXT = `
.dsh-root {
  position: fixed;
  box-sizing: border-box;
  z-index: 30;
  display: flex;
  flex-direction: column;
  font-family: inherit;
  font-size: 12.5px;
  line-height: 1.45;
  color: var(--dsw-alias-label-primary);
  pointer-events: auto;
  user-select: none;
  -webkit-user-select: none;
  max-height: calc(100vh - 16px);
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 16px;
  background: var(--dsw-alias-bg-layer-1);
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-layer-1));
  backdrop-filter: var(--dsw-menu-backdrop-filter, blur(18px) saturate(140%));
  -webkit-backdrop-filter: var(--dsw-menu-backdrop-filter, blur(18px) saturate(140%));
  box-shadow: var(--dsw-elevation-prominent, 0 12px 32px rgba(0, 0, 0, 0.16));
  overflow: hidden;
}
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .dsh-root { background: var(--dsw-alias-bg-layer-1); }
}
.dsh-card { display: flex; flex-direction: column; min-height: 0; max-height: inherit; }
.dsh-head {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 8px 8px 8px 11px;
  cursor: grab;
  touch-action: none;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}
.dsh-head:active { cursor: grabbing; }
.dsh-grip { color: var(--dsw-alias-label-secondary); opacity: 0.55; display: flex; }
.dsh-title {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--dsw-alias-label-secondary);
  letter-spacing: 0.02em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dsh-head-actions { margin-left: auto; display: flex; gap: 1px; }
.dsh-iconbtn {
  display: grid;
  place-items: center;
  width: 23px;
  height: 23px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
}
.dsh-iconbtn:hover { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }
.dsh-iconbtn.dsh-is-active { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }
.dsh-iconbtn:disabled { opacity: 0.5; cursor: default; }
.dsh-iconbtn:disabled:hover { background: transparent; color: var(--dsw-alias-label-secondary); }
.dsh-iconbtn:focus-visible, .dsh-mini:focus-visible, .dsh-ip:focus-visible, .dsh-pill-expand:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 1px;
}
.dsh-body {
  padding: 8px 12px 10px;
  overflow-y: auto;
  min-height: 0;
  flex: 1 1 auto;
  user-select: text;
  -webkit-user-select: text;
}
.dsh-clock {
  display: flex;
  align-items: baseline;
  font-size: 34px;
  font-weight: 600;
  line-height: 1.05;
  letter-spacing: 0.01em;
  font-variant-numeric: tabular-nums;
  font-feature-settings: 'tnum' 1;
}
.dsh-clock-sec { font-size: 17px; font-weight: 600; color: var(--dsw-alias-label-secondary); margin-left: 1px; }
.dsh-date { margin-top: 3px; font-size: 12px; color: var(--dsw-alias-label-secondary); }
.dsh-lunar { margin-top: 1px; font-size: 11.5px; color: var(--dsw-alias-label-secondary); }
.dsh-festival {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 4px;
  font-size: 11.5px;
  color: var(--dsw-alias-brand-primary);
  min-height: 15px;
}
.dsh-festival.dsh-is-quiet { color: var(--dsw-alias-label-secondary); }
.dsh-rows { display: flex; flex-direction: column; margin-top: 6px; }
.dsh-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 0;
  border-top: 1px solid var(--dsw-alias-border-l1);
  min-width: 0;
}
.dsh-row-icon { display: flex; color: var(--dsw-alias-label-secondary); flex: none; }
.dsh-row-main { flex: 1; min-width: 0; }
.dsh-row-trailing { flex: none; font-size: 11.5px; font-variant-numeric: tabular-nums; }
.dsh-line { display: flex; align-items: baseline; gap: 5px; min-width: 0; }
.dsh-line > * { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsh-strong { font-weight: 600; font-size: 12.5px; }
.dsh-muted { color: var(--dsw-alias-label-secondary); font-size: 11.5px; }
.dsh-sub { margin-top: 1px; font-size: 11px; color: var(--dsw-alias-label-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dsh-zone-time { margin-left: auto; font-weight: 600; font-variant-numeric: tabular-nums; }
.dsh-ip {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 0 2px 0 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  border-radius: 4px;
}
.dsh-ip:hover { color: var(--dsw-alias-brand-primary); }
.dsh-ip-icon { display: flex; opacity: 0.55; }
.dsh-ip:hover .dsh-ip-icon { opacity: 0.9; }
.dsh-ip-icon.dsh-is-ok { color: var(--dsw-alias-state-success-primary); opacity: 1; }
.dsh-ip-icon.dsh-is-fail { color: var(--dsw-alias-state-error-primary); opacity: 1; }
.dsh-sr {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
}
.dsh-balance {
  flex: none;
  font-size: 14px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.01em;
}
.dsh-row-last { border-bottom: 0; }
.dsh-block { border-top: 1px solid var(--dsw-alias-border-l1); padding: 7px 0 6px; }
.dsh-block-head { display: flex; align-items: center; gap: 6px; margin-bottom: 5px; min-width: 0; }
.dsh-target {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11px;
  color: var(--dsw-alias-label-secondary);
  font-variant-numeric: tabular-nums;
}
.dsh-label { font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase; color: var(--dsw-alias-label-secondary); }
.dsh-block-end { margin-left: auto; display: flex; gap: 4px; }
.dsh-units { display: flex; gap: 5px; }
.dsh-unit {
  flex: 1;
  min-width: 0;
  padding: 3px 4px 2px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-1);
  text-align: center;
  overflow: hidden;
}
.dsh-unit-num { font-size: 16px; font-weight: 600; line-height: 1.2; font-variant-numeric: tabular-nums; white-space: nowrap; }
.dsh-unit-cap { font-size: 10px; letter-spacing: 0.06em; color: var(--dsw-alias-label-secondary); }
.dsh-empty { font-size: 11.5px; color: var(--dsw-alias-label-secondary); padding: 3px 0; }
.dsh-mini {
  padding: 2px 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 7px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 11px;
  line-height: 1.5;
  cursor: pointer;
  white-space: nowrap;
}
.dsh-mini:hover { border-color: var(--dsw-alias-border-l2); }
.dsh-settings {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--dsw-alias-border-l1);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.dsh-field { display: flex; flex-direction: column; gap: 3px; }
.dsh-field-label { font-size: 11px; letter-spacing: 0.04em; color: var(--dsw-alias-label-secondary); }
.dsh-inline { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; }
.dsh-input, .dsh-select {
  flex: 1;
  min-width: 0;
  box-sizing: border-box;
  padding: 3px 6px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 7px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 11.5px;
}
.dsh-select { cursor: pointer; }
.dsh-input:focus-visible, .dsh-select:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.dsh-switch { display: flex; align-items: center; gap: 6px; font-size: 11.5px; cursor: pointer; }
.dsh-switch input { accent-color: var(--dsw-alias-brand-primary); margin: 0; cursor: pointer; }
.dsh-note { margin: 0; font-size: 11px; line-height: 1.5; color: var(--dsw-alias-label-secondary); }
.dsh-pill {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 7px 10px;
  cursor: grab;
  touch-action: none;
}
.dsh-pill:active { cursor: grabbing; }
.dsh-pill-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--dsw-alias-state-success-primary);
  flex: none;
}
.dsh-pill-time {
  font-size: 15px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.01em;
}
.dsh-pill-temp { font-size: 11.5px; color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; }
.dsh-pill-expand {
  display: flex;
  align-items: center;
  justify-content: center;
  margin-left: auto;
  padding: 2px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
}
.dsh-pill-expand:hover { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }
`

    /* ------------------------------------------------------------------ *
     * Plugin
     * ------------------------------------------------------------------ */

    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, { en: DICT.en, zh: DICT.zh }), 'desk-hud: dictionaries')
      const t = ctx.locale.bind(NS)
      readActiveLocale = () => {
        const snapshot = ctx.locale.getSnapshot()
        return typeof snapshot.active === 'string' ? snapshot.active : 'zh-CN'
      }
      ctx.effect(() => ctx.locale.subscribe(() => {
        for (const listener of localeListeners) listener()
      }), 'desk-hud: locale listeners')
      ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay',
        id: 'desk-hud',
        order: 60,
      }, () => h(DeskHud, { t })))
    }

    return { name: NS, inject: ['slots', 'locale'], apply }
  },
})
