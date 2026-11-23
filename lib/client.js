/* 由 scripts/build-client.mjs 从 src/client.js 生成，勿手改。 */
/* 面板参数来自 lib/layout.js，版本来自 lib/version.js（VERSION 派生）。 */
window.__ModuleLoader__.load({
  id: "@xyb-community/merkel-cell-carcinoma-workbench",
  factory(require) {
    const React = require('react')
    /* 注入点：与 lib/layout.js 同源，客户端不许另写一份 0.65 */
    const __PANEL_LAYOUT__ = {"customFrame":true,"businessSide":"left","businessWidth":0.65,"businessWidthMin":0.55,"businessWidthMax":0.7}
    /* 会话面板参数（默认/最小/最大/步进）同源于 lib/layout.js */
    const __AGENT_PANE__ = {"default":0.35,"min":0.25,"max":0.45,"step":0.02,"hideable":true,"resizable":true}
    const __VERSION__ = "0.1.0"

    /**
     * 宿主接线件：DSH Desktop 工作台客户端外壳（小默宝 MerkelPal · 默克尔细胞癌工作台）。
     *
     * 业务界面全部由 `public/` 经 iframe 承载，保证原型、dev-server、装机三处同源。
     * 面板形态：customFrame: true，温暖陶土琥珀/暖纸意象顶栏与分隔线，
     * 满足全部 12 条原生右侧 Agent 面板契约（ownsSession/currentSession/newSession/defaultWorkspace/agent-draft 只填不发）。
     */

    const UI_ENTRY = '/mcc/'
    const HEALTH_URL = '/api/mcc/api/health'
    const DATA_ROOT_URL = '/api/mcc/api/root'

    const HOME_EXACT = /^(\/Users\/[^/]+|\/home\/[^/]+|\/root|[A-Za-z]:\\Users\\[^\\]+)$/i
    const FORBIDDEN_DIR = /((Desktop|桌面)$|(Downloads?|下载(夹)?)$|^(\/tmp|\/private\/tmp|\/var\/folders\/|\/private\/var\/folders\/))/i
    const isForbiddenDir = (dir) => HOME_EXACT.test(dir) || FORBIDDEN_DIR.test(dir)

    const META = {
      title: '小默宝 MerkelPal · 默克尔细胞癌工作台',
      panelTitle: '小默宝 MerkelPal · 默克尔细胞癌工作台',
      icon: '默',
      repository: 'https://github.com/xyb-openharness-dsh-plugins/merkel-cell-carcinoma-workbench',
      description: '默克尔细胞癌（MCC · 小默宝 MerkelPal · NCCN #44 / 罕见病 #19）患者与照护者的本机优先工作台：CK20/MCPyV 病理与免疫抑制背景档案、广泛切除与前哨淋巴结活检（SLNB）及辅助放疗追踪、PD-1/PD-L1 免疫治疗与 irAE 不良反应监测、NSE/LDH/ALT/TSH/血象指标与小粉宝风格一图秀、临床试验三档匹配与私密三出口隔离',
      audience: '默克尔细胞癌患者本人、高龄/免疫受损高危人群与协助记录的家属/照护者',
      requirements: '本机数据整理；仅回顾，不解读；不做诊断、不推算分期、不给治疗建议，解读与决策归主治医生。',
      author: '小默宝社区贡献者',
    }

    const CLIENT_NAME = 'merkel-cell-carcinoma-workbench'
    const INJECT = ['desktopWorkbenches', 'sessions']

    const LOAD_GRACE_MS = 8000
    const NO_SESSION_CAPABILITY_NOTE = '当前 Desktop 版本不支持从面板调起会话；请从左侧会话列表新建会话'

    const AGENT = __AGENT_PANE__
    const AGENT_DEFAULT = Number(AGENT.default)
    const AGENT_MIN = Number(AGENT.min)
    const AGENT_MAX = Number(AGENT.max)
    const AGENT_STEP = Number(AGENT.step || 0.02)
    const NARROW_BELOW = 760
    const DRAWER_MAX = 520
    const WIDTH_KEY = 'mcc.agent-pane.v1'
    const DRAFT_KEY = 'mcc.agent-drafts.v1'

    const clampWidth = (value) => {
      const n = Number(value)
      if (!Number.isFinite(n)) return AGENT_DEFAULT
      return Math.min(AGENT_MAX, Math.max(AGENT_MIN, n))
    }
    const snapWidth = (value) => clampWidth(Math.round(value / AGENT_STEP) * AGENT_STEP)
    const round4 = (n) => Math.round(n * 10000) / 10000

    function loadWidth() {
      try {
        const saved = JSON.parse(localStorage.getItem(WIDTH_KEY) || 'null')
        return clampWidth(saved?.width)
      } catch { return AGENT_DEFAULT }
    }
    function saveWidth(width) {
      try { localStorage.setItem(WIDTH_KEY, JSON.stringify({ width: round4(width) })) } catch { /* ignore */ }
    }

    /* ---------------- 温暖陶土琥珀专属主题样式（深琥珀 #8c4a27 / 古铜 #c06c38） ---------------- */

    const rootStyle = {
      display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, minWidth: 0,
      position: 'relative', width: '100%', maxWidth: '100%', boxSizing: 'border-box',
      background: '#fbf8f4', font: '12.5px/1.6 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif',
      color: '#3a2618',
    }
    const headerStyle = {
      display: 'flex', alignItems: 'center', gap: 8, padding: '6px 14px',
      paddingInlineStart: 'calc(14px + var(--dsh-frame-leading-clearance, 0px))',
      borderBottom: '1px solid #ebdcd0', background: '#fff', flex: '0 0 auto', flexWrap: 'wrap',
    }
    const hintStyle = {
      flex: '1 1 auto', minWidth: 120, marginInlineStart: 8, color: '#8e6c52', fontSize: 11.5,
      whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
    }
    const bodyStyle = { position: 'relative', display: 'flex', flex: 1, minHeight: 0, minWidth: 0, overflow: 'hidden' }
    const businessStyle = { flex: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column' }
    const frameStyle = { flex: '1 1 auto', width: '100%', minHeight: 0, border: 0, display: 'block', background: '#fbf8f4' }
    const paneStyle = {
      display: 'flex', flexDirection: 'column', flex: '0 0 auto', minWidth: 0, minHeight: 0,
      borderLeft: '1px solid #ebdcd0', background: '#fff', overflow: 'hidden',
    }
    const drawerStyle = {
      position: 'absolute', top: 0, right: 0, bottom: 0, zIndex: 3,
      boxShadow: '-8px 0 24px rgba(78, 42, 18, 0.16)',
    }
    const splitterStyle = {
      position: 'absolute', top: 0, bottom: 0, width: 10, cursor: 'col-resize', zIndex: 2,
      transform: 'translateX(50%)', display: 'flex', alignItems: 'center', justifyContent: 'center',
    }
    const splitterHoverStyle = { ...splitterStyle, background: 'rgba(140, 74, 39, 0.08)' }
    const splitterDragStyle = { ...splitterStyle, background: 'rgba(140, 74, 39, 0.18)' }
    const splitterHitStyle = { position: 'absolute', top: 0, bottom: 0, left: -6, right: -6 }
    const splitterGripStyle = {
      display: 'block', width: 4, height: 28, borderRadius: 2, background: '#c06c38',
      boxShadow: '0 0 0 1px #fff', pointerEvents: 'none',
    }
    const dragShieldStyle = { position: 'absolute', inset: 0, zIndex: 4, cursor: 'col-resize' }

    const buttonStyle = {
      background: '#8c4a27', color: '#fff', border: 0, borderRadius: 6, padding: '4px 10px',
      cursor: 'pointer', font: 'inherit',
    }
    const ghostStyle = {
      background: 'transparent', color: '#8c4a27', border: '1px solid #ebdcd0', borderRadius: 6,
      padding: '4px 10px', cursor: 'pointer', font: 'inherit',
    }
    const padStyle = { padding: 14, color: '#8e6c52', display: 'flex', flexDirection: 'column', gap: 6 }
    const loadingStyle = {
      position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'rgba(251, 248, 244, 0.85)', color: '#8e6c52',
    }

    function buildPanel(React, layout, host) {
      const { createElement: h, useState, useEffect, useRef } = React
      const service = host?.desktopWorkbenches?.service

      function currentSession() {
        if (typeof service?.currentSession === 'function') return service.currentSession() || null
        const snapshot = host?.sessions?.list?.getSnapshot?.()
        return snapshot?.current || Object.keys(snapshot?.byId || {}).find((id) =>
          (snapshot.byId[id]?.retainedBy?.mainView ?? 0) > 0) || null
      }
      function workbenchOwnsSession(sessionId) {
        if (!sessionId) return false
        return typeof service?.ownsSession === 'function' ? Boolean(service.ownsSession(sessionId)) : false
      }
      function ownedSession() {
        const id = currentSession()
        return workbenchOwnsSession(id) ? id : null
      }

      function appendDraft(sessionId, prompt) {
        if (!sessionId || ownedSession() !== sessionId) throw new Error('会话已切换，请回到本工作台再操作')
        const scoped = host.sessions.scope?.(sessionId)
        const conversation = scoped?.get?.('conversation')
        if (!conversation) throw new Error('对话输入不可用')
        const input = conversation.input.for(scoped)
        const snapshot = input.state.getSnapshot()
        if (snapshot.occurrences?.length || (snapshot.phase && snapshot.phase !== 'plain')) {
          throw new Error('当前草稿含引用或正在提交，请先在原生会话里处理')
        }
        const current = snapshot.draft || ''
        input.setDraft(current.trim() ? `${current}\n\n${prompt}` : prompt)
      }

      let pendingDraft = null
      try {
        const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null')
        if (saved?.sessionId && saved?.prompt) pendingDraft = saved
      } catch { /* ignore */ }
      function rememberDraft(entry) {
        pendingDraft = entry
        try {
          if (entry) localStorage.setItem(DRAFT_KEY, JSON.stringify(entry))
          else localStorage.removeItem(DRAFT_KEY)
        } catch { /* ignore */ }
      }
      function flushDraft() {
        if (!pendingDraft) return false
        try {
          appendDraft(pendingDraft.sessionId, pendingDraft.prompt)
          rememberDraft(null)
          return true
        } catch { return false }
      }

      function onboardingPrompt() {
        return [
          '你正在协助我使用「小默宝 MerkelPal · 默克尔细胞癌工作台」。它只整理本机资料，仅回顾不解读，不做诊断、不推算分期、不给治疗处方。',
          '里面是我自己记录的 MCC 原发病理、CK20/MCPyV 状态、AJCC 分期原文、广泛局部切除与 SLNB 淋巴结记录、术后辅助放疗进程、PD-1 免疫治疗周期与 irAE 不良反应、NSE/LDH/ALT/TSH/ANC 化验流水、光防护评分和复诊准备清单。',
          '分工：你帮我把已确认的历史事实整理成清晰的复诊提问素材；诊断、剂量调整与治疗决定归我和主治医生。',
          '没有记录的项请写“没有”，不要推测；所有标为私密的随访日记与光防护自查已在上下文出口隔离，不要主动索取或复述。',
        ].join('\n')
      }

      return function Panel({ conversation }) {
        const [phase, setPhase] = useState('loading')
        const [version, setVersion] = useState('')
        const [detail, setDetail] = useState('')
        const [attempt, setAttempt] = useState(0)
        const [width, setWidth] = useState(loadWidth)
        const [paneOpen, setPaneOpen] = useState(true)
        const [connecting, setConnecting] = useState(false)
        const [narrow, setNarrow] = useState(false)
        const [dragging, setDragging] = useState(false)
        const [hovering, setHovering] = useState(false)
        const [note, setNote] = useState('')
        const [dataDir, setDataDir] = useState('')
        const [dirNote, setDirNote] = useState('')

        const timer = useRef(null)
        const shellRef = useRef(null)
        const dragHostRef = useRef(null)
        const frameRef = useRef(null)

        const [sessionTick, setSessionTick] = useState(0)
        const activeSession = (() => { try { const id = service?.currentSession?.(); return id && service?.ownsSession?.(id) ? id : null } catch { return null } })()
        void sessionTick
        const hasConversation = Boolean(activeSession)
        const canOpenSession = typeof service?.newSession === 'function'

        useEffect(() => {
          setPhase('loading'); setDetail('')
          const controller = new AbortController()
          fetch(HEALTH_URL, { signal: controller.signal, credentials: 'same-origin' })
            .then(async (response) => {
              if (!response.ok) throw new Error(`服务连接失败 (${response.status})`)
              return response.json()
            })
            .then((health) => { if (!controller.signal.aborted) setVersion(health.version || '') })
            .catch((failure) => {
              if (controller.signal.aborted) return
              setDetail(failure.message)
              setPhase('broken')
            })
          timer.current = setTimeout(() => {
            setPhase((current) => (current === 'loading' ? 'broken' : current))
            setDetail((d) => d || '页面加载超时')
          }, LOAD_GRACE_MS)
          return () => { controller.abort(); clearTimeout(timer.current) }
        }, [attempt])

        useEffect(() => {
          const interval = setInterval(() => { if (flushDraft()) setNote('草稿已填入会话，按回车发送') }, 500)
          const unsubscribe = service?.subscribe?.(() => { setNote(''); setSessionTick((n) => n + 1) })
          return () => { clearInterval(interval); unsubscribe?.() }
        }, [])

        useEffect(() => {
          const node = shellRef.current
          if (!node || typeof ResizeObserver !== 'function') return undefined
          const observer = new ResizeObserver((entries) => {
            const w = entries[0]?.contentRect?.width ?? 0
            setNarrow(w > 0 && w < NARROW_BELOW)
          })
          observer.observe(node)
          return () => observer.disconnect()
        }, [])

        const applyWidth = (next) => {
          const snapped = round4(snapWidth(next))
          setWidth(snapped)
          saveWidth(snapped)
        }

        const stopDrag = () => {
          dragHostRef.current = null
          setDragging(false)
        }

        useEffect(() => {
          if (!dragging) return undefined
          const onMove = (event) => {
            const rect = dragHostRef.current?.getBoundingClientRect?.()
            if (!rect?.width) return
            applyWidth((rect.right - event.clientX) / rect.width)
          }
          document.addEventListener('pointermove', onMove)
          document.addEventListener('pointerup', stopDrag)
          document.addEventListener('pointercancel', stopDrag)
          return () => {
            document.removeEventListener('pointermove', onMove)
            document.removeEventListener('pointerup', stopDrag)
            document.removeEventListener('pointercancel', stopDrag)
          }
        }, [dragging])

        const onSplitterPointerDown = (event) => {
          event.preventDefault()
          try { event.currentTarget.setPointerCapture(event.pointerId) } catch {}
          dragHostRef.current = shellRef.current
          setDragging(true)
        }

        const onSplitterKeyDown = (event) => {
          const delta = { ArrowLeft: AGENT_STEP, ArrowRight: -AGENT_STEP }[event.key]
          if (delta !== undefined) { event.preventDefault(); applyWidth(width + delta); return }
          if (event.key === 'Home') { event.preventDefault(); applyWidth(AGENT_MAX); return }
          if (event.key === 'End') { event.preventDefault(); applyWidth(AGENT_MIN) }
        }

        async function openAgent(prompt = null) {
          setNote('')
          if (!canOpenSession) {
            setNote(NO_SESSION_CAPABILITY_NOTE)
            return
          }
          const existing = ownedSession()
          if (existing) {
            setPaneOpen(true)
            if (prompt) {
              rememberDraft({ sessionId: existing, prompt })
              setNote(flushDraft() ? '已填入会话草稿，按回车发送' : '会话输入框还没就绪；内容已暂存')
            }
            return
          }
          setConnecting(true)
          try {
            let workspaceId
            try { workspaceId = service?.defaultWorkspace?.()?.workspaceId } catch { workspaceId = undefined }
            const id = await service.newSession(workspaceId)
            if (!id) {
              setNote('已取消资料目录选择，没有创建会话。可以再次点击「AI 对话」重试。')
              return
            }
            setPaneOpen(true)
            rememberDraft({ sessionId: id, prompt: prompt || onboardingPrompt() })
            setNote(flushDraft()
              ? '会话已就绪：草稿已填入右侧输入框，按回车发送'
              : '会话已就绪；输入框就绪后草稿会自动填入')
          } catch (error) {
            setNote(`没能调起会话：${error?.message ?? error}`)
          } finally {
            setConnecting(false)
          }
        }

        function onAgentClick() {
          if (!hasConversation) { void openAgent(); return }
          setPaneOpen((open) => !open)
          setNote('')
        }

        async function deliverContext(prompt) {
          const id = ownedSession()
          if (id) {
            setPaneOpen(true)
            rememberDraft({ sessionId: id, prompt })
            setNote(flushDraft() ? '已填入会话草稿，按回车发送' : '会话输入框还没就绪；内容已暂存')
            return
          }
          await openAgent(prompt)
        }

        const deliverRef = useRef(null)
        deliverRef.current = deliverContext
        useEffect(() => {
          function onMessage(event) {
            const data = event.data
            if (!data || typeof data !== 'object') return
            if (!frameRef.current || event.source !== frameRef.current.contentWindow) return
            if (event.origin !== window.location.origin) return
            if (data.type === 'mcc:open-external' && typeof data.url === 'string' && /^https:\/\//.test(data.url)) {
              try { window.open(data.url, '_blank', 'noopener,noreferrer') } catch {}
              return
            }
            if (data.type === 'mcc:agent-open' || data.type === 'agent-open') { void openAgent(); return }
            if (data.type !== 'mcc:agent-draft' && data.type !== 'agent-draft') return
            const prompt = typeof data.prompt === 'string' ? data.prompt.trim() : ''
            if (prompt) void deliverRef.current?.(prompt.slice(0, 8000))
          }
          window.addEventListener('message', onMessage)
          return () => window.removeEventListener('message', onMessage)
        }, [])

        useEffect(() => {
          const controller = new AbortController()
          fetch(DATA_ROOT_URL, { signal: controller.signal, credentials: 'same-origin' })
            .then((r) => (r.ok ? r.json() : null))
            .then((info) => { if (info?.dir) setDataDir(info.dir) })
            .catch(() => {})
          return () => controller.abort()
        }, [])

        async function pickDataDir() {
          setDirNote('')
          const uiWs = host?.uiWorkspace
          if (typeof uiWs?.pickDirectory !== 'function') {
            setDirNote('当前宿主未开放目录选择能力')
            return
          }
          try {
            const dir = await uiWs.pickDirectory()
            if (!dir) return
            if (isForbiddenDir(dir)) {
              setDirNote('目录被拒绝：主目录、桌面、下载根或 tmp 目录禁止作为资料目录')
              return
            }
            const resp = await fetch(DATA_ROOT_URL, {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ dir }),
              credentials: 'same-origin',
            })
            const data = await resp.json()
            if (!resp.ok) {
              setDirNote(`保存失败：${data.error || resp.statusText}`)
              return
            }
            setDataDir(data.dir)
            setDirNote('资料目录已切换')
            try { frameRef.current?.contentWindow?.postMessage({ type: 'mcc:data-dir-changed', dir: data.dir }, '*') } catch {}
          } catch (error) {
            setDirNote(`选择失败：${error?.message ?? error}`)
          }
        }

        const percent = Math.round(width * 100)
        const paneVisible = paneOpen || hasConversation
        const agentLabel = connecting ? '正在连接…' : hasConversation ? (paneOpen ? '收起 AI 对话' : '展开 AI 对话') : 'AI 对话'
        const shownNote = dirNote || note

        return h('main', { style: rootStyle },
          h('header', { style: headerStyle },
            h('span', null, `${META.icon} ${META.panelTitle}`),
            h('span', { 'aria-hidden': true }, '·'),
            h('span', { 'aria-live': 'polite' }, version ? `v${version}` : '连接中'),
            h('span', { style: hintStyle, title: shownNote || '界面由 public/ 提供，与原型同源' }, shownNote || '本机数据 · 私密隔离'),
            h('button', {
              type: 'button', style: ghostStyle, onClick: pickDataDir,
              'aria-label': dataDir ? `配置目录：当前 ${dataDir}` : '配置资料目录',
              title: dataDir ? `当前资料目录：${dataDir}` : '选择本机资料目录',
            }, dataDir ? '配置目录 · 已设' : '配置目录'),
            h('button', {
              type: 'button', style: buttonStyle, onClick: onAgentClick,
              disabled: connecting || (!hasConversation && !canOpenSession),
              'aria-label': `AI 对话：${agentLabel}`,
            }, agentLabel),
            hasConversation && paneOpen && h('button', {
              type: 'button', style: ghostStyle, onClick: () => setPaneOpen(false),
              'aria-label': '收起 AI 对话面板',
            }, '×')),
          h('div', { ref: shellRef, style: bodyStyle },
            h('div', { style: businessStyle },
              h('iframe', {
                key: attempt,
                ref: frameRef,
                src: UI_ENTRY,
                title: META.title,
                sandbox: 'allow-scripts allow-same-origin allow-forms allow-downloads allow-popups allow-popups-to-escape-sandbox',
                style: frameStyle,
                onLoad: () => { clearTimeout(timer.current); setPhase('ready') },
              })),
            !narrow && paneVisible && h('div', {
              role: 'separator',
              'aria-orientation': 'vertical',
              'aria-label': '调整 AI 对话面板宽度',
              'aria-valuemin': Math.round(AGENT_MIN * 100),
              'aria-valuemax': Math.round(AGENT_MAX * 100),
              'aria-valuenow': percent,
              tabIndex: 0,
              style: {
                ...(dragging ? splitterDragStyle : hovering ? splitterHoverStyle : splitterStyle),
                right: `${percent}%`,
              },
              onPointerDown: onSplitterPointerDown,
              onPointerEnter: () => setHovering(true),
              onPointerLeave: () => setHovering(false),
              onKeyDown: onSplitterKeyDown,
            },
              h('span', { style: splitterHitStyle, 'aria-hidden': 'true' }),
              (hovering || dragging) ? h('span', { style: splitterGripStyle, 'aria-hidden': 'true' }, '⠿') : null),
            h('aside', {
              style: {
                ...paneStyle,
                ...(narrow ? drawerStyle : null),
                width: narrow ? `min(92%, ${DRAWER_MAX}px)` : `${percent}%`,
                display: paneVisible ? 'flex' : 'none',
              },
              'aria-label': 'AI 对话',
              'aria-hidden': paneVisible ? undefined : 'true',
            }, conversation ?? h('div', { style: padStyle },
              h('b', null, 'AI 对话还没开始'),
              h('span', null, '点顶栏「AI 对话」调起 DSH 原生会话后，它会固定出现在这一侧。'),
              h('span', null, '没有会话也不影响记录：业务区的资料整理照常可用。'))),
            dragging && !narrow && h('div', { 'aria-hidden': 'true', style: dragShieldStyle })),
          phase === 'loading' ? h('div', { style: loadingStyle }, '正在打开小默宝工作台…') : null)
      }
    }

    function apply(ctx) {
      const layout = __PANEL_LAYOUT__
      const Panel = buildPanel(React, layout, ctx)
      ctx.effect(() => ctx.desktopWorkbenches.register({
        title: META.title,
        panelTitle: META.panelTitle,
        icon: META.icon,
        repository: META.repository,
        description: META.description,
        audience: META.audience,
        requirements: META.requirements,
        initialization: 'empty',
        embedded: true,
        version: __VERSION__,
        author: META.author,
        layout: { businessSide: layout.businessSide, businessWidth: layout.businessWidth },
        customFrame: layout.customFrame,
      }, Panel))
    }


    return { apply, inject: INJECT }
  }
})
