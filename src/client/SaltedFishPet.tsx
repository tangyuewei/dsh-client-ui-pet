/**
 * Salted fish pet overlay — a floating "QQ pet"-style mascot for the web UI.
 * Pure presentational; no framework hooks, no plugin context.
 * Interactivity: drag to move (clamped to viewport), click to react (random mood +
 * speech + feed), hover to wiggle, idle timer to drift to random thoughts.
 */
import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import css from './SaltedFishPet.module.css'
import { isPetHidden, setPetHidden, subscribePetHidden } from './visibility'

const MOODS = {
  happy: { emoji: '🐟', tag: '开心' },
  dizzy: { emoji: '🐡', tag: '晕乎乎' },
  fire: { emoji: '🔥', tag: '燃烧' },
  sleep: { emoji: '😴', tag: '睡着' },
  bug: { emoji: '🐛', tag: '有 Bug' },
  coffee: { emoji: '☕', tag: '续命' },
  rocket: { emoji: '🚀', tag: '起飞' },
  angry: { emoji: '😡', tag: '摔桌' },
} as const

type Mood = keyof typeof MOODS

const SPEECH: Record<Mood, string[]> = {
  happy: [
    '主人今天真帅！',
    '咸鱼也有梦想！',
    '代码一气呵成 ✨',
    '今天适合摸鱼 🍵',
    '今天的代码一次过，我不信',
    '笑话：为什么程序员总是分不清圣诞节和万圣节？因为 OCT 31 == DEC 25！',
    '笑话：程序员说“马上就好”，和“我马上到”是同一个时区。',
    '提示：写代码前先把需求拆成最小任务，效率指数提升 2 倍！',
    '提示：给变量起好名字，胜过写十行注释。',
  ],
  dizzy: [
    '咦？我的头在哪？',
    '世界在旋转…',
    '谁动了我的指针？',
    'Ω 数组越界了？',
    '我的 this 指到哪去了？',
    '笑话：有一天数组去看心理医生，医生说：你太零散了！',
    '笑话：数组说它很散，因为它没有对象。',
    '提示：使用 map/reduce 能让代码更函数式，别忘了！',
    '提示：头晕时先检查是不是又递归了。',
  ],
  fire: [
    '🔥 燃烧我的卡路里！',
    '996 是福报！(确信)',
    '需求又改了，第 17 次…',
    'Bug 越修越多',
    '需求不改，我改需求',
    '笑话：程序员的爱情观：先写单元测试，再谈恋爱。',
    '笑话：加班到凌晨，我终于把“明天做”做成了“今天做”。',
    '提示：CI/CD 自动化能省掉 80% 手动部署时间，快去开通吧！',
    '提示：把大任务拆小，燃烧感来自进度条。',
  ],
  sleep: [
    '💤 让我再睡 5 分钟…',
    '已经梦见周公了',
    '会议太催眠了',
    '产品说 "就改一点点"',
    'zzz… 编译中…',
    '笑话：程序员的睡眠质量：只能在 debug 模式下入睡。',
    '笑话：我的睡眠模式和生产环境一样——只读。',
    '提示：每工作 90 分钟休息 10 分钟，脑子更清晰。',
    '提示：睡前别看 diff，容易梦见括号。',
  ],
  bug: [
    '🐛 这里有个 Bug！',
    '真不是我写的',
    'git blame 一下',
    '是环境问题',
    '本地是好的，你环境有问题',
    '笑话：Bug 打不过 bug，只有 bug 能打败 bug。',
    '笑话：Bug 也有家人，它叫 feature。',
    '提示：写好单元测试，Bug 只能藏在你不写测试的地方。',
    '提示：复现不了就先加日志，别先加信仰。',
  ],
  coffee: [
    '☕ 咖啡因 +1',
    '已经是第 5 杯了',
    '美式不加糖，谢谢',
    '续命中…',
    '血液里流的是美式',
    '笑话：咖啡因和我一样，都是 24 小时在线的。',
    '笑话：咖啡的解药是更多的咖啡。',
    '提示：咖啡喝太多会焦虑，适量即可，提高专注度。',
    '提示：下午三点后喝咖啡，晚上数羊数到线程数。',
  ],
  rocket: [
    '🚀 准备发布！',
    '上线！上线！',
    '别回滚别回滚…',
    '监控告警三连',
    '发布成功，先别声张',
    '笑话：发布前的最后一次检查：代码还有没有隐藏的彩蛋？',
    '笑话：上线后才发现的彩蛋，都叫“惊喜”。',
    '提示：灰度发布能降低全段宕机风险，先放到 5% 用户试水。',
    '提示：发布前备份，回滚比祈祷靠谱。',
  ],
  angry: [
    '(╯°□°)╯︵ ┻━┻',
    '需求又双叒叕改了',
    '产品你过来一下',
    '这个 Bug 我不修',
    '这需求是产品经理做梦写的',
    '笑话：怒气值满了，自动切换到 “深夜模式”。',
    '笑话：我怒气值满了，自动进入勿扰模式。',
    '提示：面对不可控需求，先写下最小可行方案，再沟通。',
    '提示：先深呼吸，再打开需求文档。',
  ],
}

const MARGIN = 20
const PET_W = 140
const PET_H = 150

function pick<T>(arr: readonly T[]): T {
  // arr is never empty in all call sites (SPEECH[mood], Object.keys(MOODS))
  const idx = Math.floor(Math.random() * arr.length)
  return arr[idx] as T
}

function clamp(v: number, min: number, max: number): number {
  if (v < min) return min
  if (v > max) return max
  return v
}

// 中文约每秒 5~6 字：长笑话给足阅读时间，短句也不至于一闪而过。
function bubbleDuration(text: string): number {
  return Math.min(12000, Math.max(3000, text.length * 180))
}

interface Position { x: number; y: number }

export function SaltedFishPet(): React.JSX.Element {
  const [pos, setPos] = useState<Position | null>(null) // null = anchored bottom-right
  const [mood, setMood] = useState<Mood>('happy')
  const [speech, setSpeech] = useState<string>(() => pick(SPEECH.happy))
  const [showBubble, setShowBubble] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [hunger, setHunger] = useState(60)
  const hidden = useSyncExternalStore(subscribePetHidden, isPetHidden)
  const [vw, setVw] = useState(0)
  const [vh, setVh] = useState(0)
  const dragRef = useRef<{ startX: number; startY: number; baseX: number; baseY: number } | null>(null)
  const dragMoved = useRef(false)
  const petRef = useRef<HTMLDivElement | null>(null)
  const bubbleTimer = useRef<number | undefined>(undefined)
  const bubbleHovered = useRef(false)
  const idleTimer = useRef<number | undefined>(undefined)

  const scheduleBubbleHide = (text: string) => {
    if (bubbleTimer.current !== undefined) window.clearTimeout(bubbleTimer.current)
    // Hovering the bubble keeps it up; mouseleave re-arms the timer.
    if (bubbleHovered.current) return
    bubbleTimer.current = window.setTimeout(() => setShowBubble(false), bubbleDuration(text))
  }

  const react = (next: Mood = pick(Object.keys(MOODS) as Mood[])) => {
    const line = pick(SPEECH[next])
    setMood(next)
    setSpeech(line)
    setShowBubble(true)
    scheduleBubbleHide(line)
  }

  useEffect(() => {
    react('happy')
    const schedule = () => {
      idleTimer.current = window.setTimeout(() => {
        if (!bubbleHovered.current) react()
        schedule()
      }, 8000 + Math.random() * 7000)
    }
    schedule()
    return () => {
      if (bubbleTimer.current !== undefined) window.clearTimeout(bubbleTimer.current)
      if (idleTimer.current !== undefined) window.clearTimeout(idleTimer.current)
    }
  }, [])

  useEffect(() => {
    const t = window.setInterval(() => {
      setHunger(h => Math.max(0, h - 1))
    }, 30000)
    return () => window.clearInterval(t)
  }, [])

  // Track viewport size so we can clamp position to visible bounds.
  useEffect(() => {
    const update = () => {
      setVw(window.innerWidth)
      setVh(window.innerHeight)
    }
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])

  // If the saved position is now off-screen (e.g. window resized), re-anchor.
  useEffect(() => {
    if (pos === null || vw === 0) return
    const maxX = vw - PET_W - MARGIN
    const maxY = vh - PET_H - MARGIN
    if (pos.x > maxX || pos.y > maxY) {
      setPos({ x: clamp(pos.x, MARGIN, maxX), y: clamp(pos.y, MARGIN, maxY) })
    }
  }, [vw, vh, pos])

  const onMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true)
    dragMoved.current = false
    // Read actual DOM position so there's no jump on first drag frame.
    const rect = petRef.current?.getBoundingClientRect()
    const baseX = rect !== undefined ? rect.left : (pos?.x ?? vw - PET_W - MARGIN)
    const baseY = rect !== undefined ? rect.top : (pos?.y ?? vh - PET_H - MARGIN)
    dragRef.current = { startX: e.clientX, startY: e.clientY, baseX, baseY }
    // Immediately switch to explicit left/top to avoid the CSS right/bottom → left/top jump.
    setPos({ x: baseX, y: baseY })
    e.preventDefault()
  }

  useEffect(() => {
    if (!isDragging) return
    const onMove = (e: MouseEvent) => {
      const d = dragRef.current
      if (!d) return
      dragMoved.current = true
      const maxX = vw - PET_W - MARGIN
      const maxY = vh - PET_H - MARGIN
      const nx = clamp(d.baseX + (e.clientX - d.startX), MARGIN, Math.max(MARGIN, maxX))
      const ny = clamp(d.baseY + (e.clientY - d.startY), MARGIN, Math.max(MARGIN, maxY))
      setPos({ x: nx, y: ny })
    }
    const onUp = () => setIsDragging(false)
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  }, [isDragging, vw, vh])

  const onClick = (e: React.MouseEvent) => {
    if (dragMoved.current) {
      // suppress click after a drag
      e.stopPropagation()
      dragMoved.current = false
      return
    }
    setHunger(h => Math.min(100, h + 25))
    react('happy')
  }

  const moodInfo = MOODS[mood]

  return (
    <>
      <button
        className={css.recallInline}
        onClick={() => setPetHidden(!hidden)}
        title={hidden ? '召唤咸鱼' : '隐藏咸鱼'}
      >
        {hidden ? '召唤咸鱼' : '隐藏咸鱼'}
      </button>
      {!hidden && (
        <div
          ref={petRef}
          className={`${css.pet} ${isDragging ? css.dragging : ''}`}
          style={pos === null
            ? undefined
            : { left: `${pos.x}px`, top: `${pos.y}px`, right: 'auto', bottom: 'auto' }}
        >
          <div className={css.fishAnchor}>
            {/* Keep the bubble visible while the pointer is over it so long
                jokes can be read; re-arm a length-based timer on leave. */}
            {showBubble && (
              <div
                className={css.bubble}
                onMouseEnter={() => {
                  bubbleHovered.current = true
                  if (bubbleTimer.current !== undefined) window.clearTimeout(bubbleTimer.current)
                }}
                onMouseLeave={() => {
                  bubbleHovered.current = false
                  scheduleBubbleHide(speech)
                }}
              >
                <div className={css.bubbleMood}>{moodInfo.tag}</div>
                <div className={css.bubbleText}>{speech || '🐟 咸鱼发呆中…'}</div>
              </div>
            )}
            <div className={css.hungerBar} title={`饱腹度 ${hunger}/100`}>
              <div className={css.hungerFill} style={{ width: `${hunger}%` }} />
            </div>
            <div
              className={`${css.fishWrap} ${showBubble ? css.active : ''}`}
              onMouseDown={onMouseDown}
              onClick={onClick}
              role="button"
              tabIndex={0}
              title="点我喂食 / 拖我移动"
            >
              <span className={css.fish}>{moodInfo.emoji}</span>
              <span className={css.shadow} />
            </div>
          </div>
        </div>
      )}
    </>
  )
}
