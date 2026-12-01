const $ = (selector, root = document) => root.querySelector(selector)
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)]

const icons = {
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/></svg>',
  mic: '<svg viewBox="0 0 24 24"><rect x="8" y="3" width="8" height="13" rx="4"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6"/></svg>',
  shield: '<svg viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/></svg>',
  settings: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H2.8v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.6v-.2h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1Z"/></svg>',
  sparkles: '<svg viewBox="0 0 24 24"><path d="m12 3 1.2 3.8L17 8l-3.8 1.2L12 13l-1.2-3.8L7 8l3.8-1.2L12 3ZM5 14l.8 2.2L8 17l-2.2.8L5 20l-.8-2.2L2 17l2.2-.8L5 14ZM19 13l.8 2.2L22 16l-2.2.8L19 19l-.8-2.2L16 16l2.2-.8L19 13Z"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  more: '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="19" cy="12" r="1" fill="currentColor"/></svg>',
  arrow: '<svg viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg>',
  copy: '<svg viewBox="0 0 24 24"><rect x="8" y="8" width="11" height="11" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
  download: '<svg viewBox="0 0 24 24"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="m5 12 4 4L19 6"/></svg>',
  people: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2"/><path d="M3 20a6 6 0 0 1 12 0M15 15a5 5 0 0 1 6 5"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 3h6l1 4H8l1-4ZM7 7l1 14h8l1-14"/></svg>',
  chevron: '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="m8 5 11 7-11 7V5Z"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg>',
}

let recordings = []

const state = {
  view: 'home', activeId: null, recording: false, demo: false, seconds: 0,
  timer: null, mediaRecorder: null, stream: null, audioChunks: [], audioUrl: null,
  analyser: null, animation: null, transcriptIndex: 0, quality: 'Beter', justRecorded: false,
  keepAudio: true, recordingTitle: 'Nieuwe vergadering', desktop: Boolean(window.recordrDesktop),
  desktopRecordings: [], currentMeeting: null, version: '0.3.9', saving: false,
  recordingSession: null, chunkWrites: [], audioContext: null, audioProcessor: null,
  audioSource: null, silentGain: null, pcmParts: [], pcmSamples: 0, recordingError: null,
  transcription: { id: null, status: null, percent: 0, message: '' },
  live: { confirmed: [], tentative: [], memory: { important: [], decisions: [], actions: [], questions: [] }, message: 'Recordr luistert…' },
  provisioning: { status: 'checking', percent: 0, message: 'Lokale verwerking controleren…', ready: false, canRecord: true },
  audioDevices: [], selectedAudioDeviceId: '', selectedAudioDeviceLabel: 'Standaardmicrofoon', audioDeviceStatus: 'controleren', detectedLanguageName: null
}

function formatDuration(seconds = 0) {
  if (!seconds) return '0 min'
  const minutes = Math.max(1, Math.round(seconds / 60))
  return `${minutes} min`
}

function formatRecordDate(value) {
  if (!value) return 'Onbekend'
  const date = new Date(value)
  const today = new Date()
  if (date.toDateString() === today.toDateString()) return 'Vandaag'
  const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1)
  if (date.toDateString() === yesterday.toDateString()) return 'Gisteren'
  return new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'short' }).format(date)
}
function formatExpiry(value) { return value ? new Intl.DateTimeFormat('nl-NL',{day:'numeric',month:'long',year:'numeric'}).format(new Date(value)) : 'uiterlijk na 30 dagen' }

function normalizeDesktopRecording(item) {
  return {
    ...item,
    date: formatRecordDate(item.createdAt),
    time: item.createdAt ? new Intl.DateTimeFormat('nl-NL', { hour: '2-digit', minute: '2-digit' }).format(new Date(item.createdAt)) : '',
    duration: formatDuration(item.durationSeconds),
    people: item.people || 0,
    summary: item.summary || (item.status === 'transcribed' ? 'Het transcript is gereed.' : 'De audio-opname is lokaal opgeslagen. Recordr maakt het transcript volledig op deze Mac.'),
    decisions: item.decisions || [], actions: item.actions || [], transcript: item.transcript || [],
    isLocal: true,
  }
}

function selectedMeeting() {
  const item = recordings.find(record => record.id === state.activeId) || state.currentMeeting
  if (!item) return null
  return {
    summary: 'Nog geen samenvatting beschikbaar.',
    decisions: [], actions: [], transcript: [], people: 0, time: '', duration: '0 min',
    ...item,
  }
}

function shell(content) {
  return `
  <div class="app-shell">
    <aside class="sidebar">
      <div class="traffic-spacer"><span class="desktop-title">Recordr</span></div>
      <button class="brand" data-action="home" aria-label="Recordr home">
        <span class="brand-mark"><span></span><span></span><span></span><span></span></span>
        <span>Recordr</span><b>•</b>
      </button>
      <button class="new-recording" data-action="start"><span class="icon">${icons.plus}</span>Nieuwe opname</button>
      <div class="search"><span class="icon">${icons.search}</span><input id="searchInput" placeholder="Zoek in opnames" /></div>
      <div class="library-label">RECENT</div>
      <nav class="recording-list">
        ${recordings.length ? recordings.map((r, index) => `
          <button class="recording-item ${state.activeId === r.id ? 'active' : ''}" data-meeting="${r.id}">
            <span class="recording-color color-${index % 4}"></span>
            <span class="recording-copy"><strong>${escapeHtml(r.title)}</strong><small>${r.date} · ${r.duration}</small></span>
            <span class="item-arrow">${icons.arrow}</span>
          </button>`).join('') : '<div class="sidebar-empty">Nog geen opnames</div>'}
      </nav>
      <div class="sidebar-bottom">
        <div class="privacy-note"><span class="icon">${icons.shield}</span><span><strong>100% lokaal</strong><small>Automatisch verwijderd na 30 dagen</small></span></div>
        <button class="settings-btn" data-action="settings"><span class="icon">${icons.settings}</span>Instellingen</button>
      </div>
    </aside>
    <main class="main">${content}</main>
  </div>
  <div id="modalRoot"></div>`
}

function homeView() {
  const date = new Intl.DateTimeFormat('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())
  const recent = recordings[0]
  return shell(`
    <header class="topbar"><span>${date}</span><div class="status-chip ${state.provisioning.status}"><i></i> ${state.provisioning.ready ? 'Alles gereed' : state.provisioning.status === 'error' ? 'Voorbereiden onderbroken' : 'Opnemen is beschikbaar'}</div></header>
    <section class="home-content">
      <div class="eyebrow"><span class="icon">${icons.sparkles}</span> Jouw gesprekken, helder vastgelegd</div>
      <h1>Leg vast wat <em>telt.</em></h1>
      <p class="hero-copy">Recordr luistert mee, schrijft uit en maakt heldere notulen. Volledig lokaal op je Mac.</p>
      <div class="record-card">
        <div class="record-card-top">
          <button class="record-orb" data-action="start" aria-label="Start opname"><span class="orb-ring"></span><span class="icon">${icons.mic}</span></button>
          <div><strong>Nieuwe vergadering</strong><span>Klik om de opname te starten</span></div>
        </div>
        <div class="record-options">
          <button data-action="audio-device"><span class="option-dot mic-dot"></span><span><small>Microfoon · ${escapeHtml(state.audioDeviceStatus)}</small><strong>${escapeHtml(state.selectedAudioDeviceLabel)}</strong></span>${icons.chevron}</button>
          <div class="automatic-language"><span class="option-dot lang-dot">A</span><span><small>Taal</small><strong>Automatisch herkend</strong></span></div>
          <div class="local-pill"><span class="icon">${icons.shield}</span>Lokaal verwerkt</div>
        </div>
      </div>
      ${provisioningBanner()}
      <div class="home-lower">
        <section class="recent-section ${recent ? '' : 'empty-library'}">
          <div class="section-title"><h2>Recent</h2><button>Bekijk alles</button></div>
          ${recent ? `<button class="recent-card" data-meeting="${recent.id}">
            <div class="recent-icon">${icons.clock}</div>
            <div class="recent-main"><strong>${escapeHtml(recent.title)}</strong><span>${recent.date}${recent.time ? `, ${recent.time}` : ''} · ${recent.duration}</span></div>
            <div class="participant-stack">${recent.people ? '<i>PK</i><i>TN</i><i>AS</i><i>+1</i>' : '<i>R</i>'}</div>
            <div class="recent-arrow">${icons.arrow}</div>
          </button>` : `<div class="empty-library-card"><span class="heading-icon violet-bg">${icons.mic}</span><div><strong>Je bibliotheek is leeg</strong><p>Start een opname om je eerste vergadering lokaal vast te leggen.</p></div></div>`}
        </section>
        <aside class="tip-card"><div class="tip-badge">PRIVÉ</div><span class="icon">${icons.shield}</span><h3>Automatisch opgeruimd.</h3><p>Opnames en alle afgeleide gegevens worden na 30 dagen verwijderd.</p></aside>
      </div>
    </section>`)
}

function provisioningBanner() {
  const p = state.provisioning
  if (p.ready) return ''
  if (p.status === 'error') return `<div class="provision-banner error"><span class="heading-icon coral-bg">!</span><div><strong>Lokale verwerking is nog niet gereed</strong><p><b>${escapeHtml(provisioningPhaseName(p.errorPhase || p.stage))}:</b> ${escapeHtml(p.error || 'De voorbereiding kon niet worden afgerond.')} Opnemen blijft mogelijk; verwerking start zodra alles gereed is.</p>${p.logPath ? `<small class="provision-log-path">Diagnose: ${escapeHtml(p.logPath)}</small>` : ''}</div><div class="provision-actions"><button data-action="retry-provisioning">Opnieuw proberen</button>${p.logPath?'<button data-action="show-provisioning-log">Toon diagnose</button>':''}</div></div>`
  const stages=[['speech-runtime','Opnameverwerking'],['notes-runtime','Slimme notities'],['speech-data','Spraakherkenning'],['notes-data','Vergaderanalyse']]
  const current=Math.max(0,stages.findIndex(([id])=>id===p.stage))
  return `<div class="provision-banner"><span class="heading-icon violet-bg processing-icon">${icons.sparkles}</span><div><strong>${escapeHtml(p.message || 'Lokale verwerking voorbereiden…')}</strong><p>Dit gebeurt op de achtergrond. Je kunt Recordr al gebruiken.</p><div class="mini-progress"><i style="width:${Math.max(2,p.percent||0)}%"></i></div><div class="provision-steps">${stages.map(([id,label],index)=>`<span class="${index<current?'done':index===current?'active':''}">${index<current?icons.check:index+1}<b>${label}</b></span>`).join('')}</div></div><span>${p.percent || 0}%</span></div>`
}
function provisioningPhaseName(stage) { return ({'speech-download':'Spraakcomponent downloaden','speech-checksum':'Download controleren','speech-extract':'Spraakcomponent uitpakken','speech-locate':'Uitvoerbestand zoeken','speech-executable':'Uitvoerbestand starten','speech-readiness':'Installatie gereedheidscheck','speech-install':'Spraakcomponent installeren','speech-runtime':'Opnameverwerking','notes-runtime':'Slimme notities','speech-data':'Spraakherkenning','notes-data':'Vergaderanalyse'}[stage] || 'Lokale voorbereiding') }

function recordingView() {
  return shell(`
    <header class="topbar recording-top"><span>Nieuwe vergadering</span><div class="live-pill"><i></i> OPNAME ACTIEF</div></header>
    <section class="recording-view">
      <div class="recording-head">
        <div><div class="recording-kicker">OPNAME</div><input id="recordingTitle" class="recording-title-input" value="${escapeHtml(state.recordingTitle)}" aria-label="Naam van de vergadering" /><p>Alles wordt lokaal verwerkt op deze Mac.</p></div>
        <button class="stop-button" data-action="stop"><span></span>Stop opname</button>
      </div>
      <div class="timer-block">
        <div id="timer">${formatTime(state.seconds)}</div>
        <div class="waveform" id="waveform">${Array.from({length: 66}, (_, i) => `<i style="--i:${i};--h:${18 + (i * 17 % 54)}px"></i>`).join('')}</div>
        <div class="input-label"><span class="option-dot mic-dot"></span> ${escapeHtml(state.selectedAudioDeviceLabel)} <b>·</b> Taal: ${escapeHtml(state.detectedLanguageName || 'automatisch herkennen')}</div>
      </div>
      ${state.provisioning.ready ? '' : `<div id="recordingReadiness" class="recording-readiness ${state.provisioning.status}"><span class="processing-icon">${icons.sparkles}</span><div><strong>${escapeHtml(state.provisioning.message || 'Lokale verwerking voorbereiden…')}</strong><small>De opname loopt veilig door. Live tekst en notities starten zodra dit gereed is.</small></div><b>${state.provisioning.percent || 0}%</b></div>`}
      <div class="live-workspace">
        <div class="transcript-panel live-pane">
          <div class="transcript-header"><div><span class="icon">${icons.mic}</span><strong>Live transcript</strong></div><span><i class="legend-dot confirmed"></i> Vastgesteld <i class="legend-dot tentative"></i> Voorlopig</span></div>
          <div class="live-transcript" id="liveTranscript">${liveTranscriptHtml()}</div>
        </div>
        <div class="live-notes-panel">
          <div class="transcript-header"><div><span class="icon">${icons.sparkles}</span><strong>Live notities</strong></div><span>Wordt rustig bijgewerkt</span></div>
          <div id="liveNotes">${liveNotesHtml()}</div>
        </div>
      </div>
    </section>`)
}

function liveTranscriptHtml() {
  const confirmed = (state.live.confirmed || []).slice(-40), tentative = state.live.tentative || []
  if (!confirmed.length && !tentative.length) return `<div class="listen-state"><span class="listening-dots"><i></i><i></i><i></i></span><strong>${state.live.message || 'Recordr luistert…'}</strong><p>Voorlopige tekst verschijnt tijdens het gesprek en wordt daarna automatisch vastgesteld.</p></div>`
  return [...confirmed.map(t => ({...t, certainty:'confirmed'})), ...tentative.map(t => ({...t, certainty:'tentative'}))].map(t => `<div class="transcript-line live-line ${t.certainty}"><span class="certainty-mark">${t.certainty === 'confirmed' ? icons.check : '…'}</span><div><strong>${t.certainty === 'confirmed' ? 'Vastgesteld' : 'Voorlopig'}<small>${escapeHtml(t.time)}</small></strong><p>${escapeHtml(t.text)}</p></div></div>`).join('')
}

function noteList(title, items, iconClass) {
  return `<section class="live-note-group"><h3><i class="note-dot ${iconClass}"></i>${title}<span>${items.length}</span></h3>${items.length ? `<ul>${items.slice(-4).map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul>` : '<p>Nog niets gemarkeerd</p>'}</section>`
}

function liveNotesHtml() {
  const m = state.live.memory || { important: [], decisions: [], actions: [], questions: [] }
  return `<div class="live-notes-body">${noteList('Belangrijke punten',m.important||[],'violet')}${noteList('Mogelijke besluiten',m.decisions||[],'yellow')}${noteList('Actiepunten',m.actions||[],'coral')}${noteList('Openstaande vragen',m.questions||[],'mint')}</div>`
}

function finalizingView() {
  const progress = state.transcription.percent || 12
  const phase = state.transcription.status === 'finalizing-notes' ? 2 : state.transcription.status === 'complete' ? 3 : 1
  return shell(`<header class="topbar"><span>${escapeHtml(state.recordingTitle)}</span><div class="status-chip"><i></i> Lokaal verwerken</div></header><section class="finalizing-view"><div class="finalizing-orb"><span class="brand-mark"><span></span><span></span><span></span><span></span></span></div><div class="eyebrow"><span class="icon">${icons.sparkles}</span> ALLES BLIJFT OP DEZE MAC</div><h1>Vergadering afronden…</h1><p>${state.transcription.message || 'Transcript, notities en afspraken worden definitief samengevoegd.'}</p><div class="final-progress"><i style="width:${progress}%"></i></div><div class="final-steps"><span class="${phase>=1?'active':''}">${phase>1?icons.check:'1'}<b>Transcript vaststellen</b></span><span class="${phase>=2?'active':''}">${phase>2?icons.check:'2'}<b>Notities consolideren</b></span><span class="${phase>=3?'active':''}">${phase>3?icons.check:'3'}<b>Resultaat opslaan</b></span></div></section>`)
}

function detailView(meeting) {
  return shell(`
    <header class="topbar"><button class="back-link" data-action="home">← Overzicht</button><div class="header-actions"><button data-action="edit-meeting"><span class="icon">${icons.edit}</span>Bewerken</button><button data-action="copy"><span class="icon">${icons.copy}</span>Kopieer</button><button data-action="export"><span class="icon">${icons.download}</span>Exporteer</button></div></header>
    <section class="detail-view">
      <div class="detail-title-row"><div><span class="detail-date">${meeting.date} · ${meeting.time}</span><div class="editable-title"><h1>${escapeHtml(meeting.title)}</h1><button data-action="rename-recording" aria-label="Naam wijzigen">${icons.edit}</button></div><div class="meeting-meta"><span>${icons.clock} ${meeting.duration}</span><span>${icons.people} ${meeting.people} deelnemers</span><span>${icons.shield} Lokaal verwerkt</span><span class="auto-language-meta">A · ${escapeHtml(meeting.detectedLanguageName || 'Nederlands als fallback')}</span><span>${icons.trash} Verwijderd op ${formatExpiry(meeting.expiresAt)}</span></div></div><div class="meeting-more-wrap"><button class="round-more" data-action="meeting-menu">${icons.more}</button><div class="meeting-menu" id="meetingMenu"><button data-action="rename-recording">Wijzig naam…</button><button data-action="show-file">Toon audio in Finder</button><button class="danger" data-action="delete-recording">Verwijder opname</button></div></div></div>
      <div class="tabs"><button class="active" data-tab="summary">Samenvatting</button><button data-tab="transcript">Transcript</button><button data-tab="audio">Audio</button></div>
      <div id="tabContent">${summaryTab(meeting)}</div>
    </section>`)
}

function summaryTab(m) {
  if (m.status !== 'consolidated' && !m.decisions.length) return transcriptionCard(m)
  return `<div class="summary-grid">
    <div class="summary-main">
      <article class="content-card summary-card"><div class="card-heading"><span class="heading-icon violet-bg">${icons.sparkles}</span><h2>In het kort</h2>${m.analysisEngine === 'local-llm' ? '<span class="local-analysis-badge">Lokaal verfijnd</span>' : ''}</div><p>${escapeHtml(m.summary)}</p>${m.analysisWarning ? '<div class="analysis-warning">De slimme lokale verwerking kon niet volledig worden afgerond; controleer dit resultaat extra.</div>' : ''}</article>
      <article class="content-card"><div class="card-heading"><span class="heading-icon yellow-bg">${icons.check}</span><h2>Besluiten</h2><span class="count">${m.decisions.length}</span></div>${m.decisions.length ? `<ul class="decision-list">${m.decisions.map(d => `<li><span>${icons.check}</span>${escapeHtml(d)}</li>`).join('')}</ul>` : '<p>Geen expliciete besluiten herkend.</p>'}</article>
      <article class="content-card"><div class="card-heading"><span class="heading-icon coral-bg">${icons.arrow}</span><h2>Actiepunten</h2><span class="count">${m.actions.length}</span></div>${m.actions.length ? `<div class="action-table">${m.actions.map(a => `<div class="action-row"><button class="action-check">${icons.check}</button><strong>${escapeHtml(a.task)}</strong><span class="owner">${escapeHtml(a.owner.slice(0,1))}</span><span>${escapeHtml(a.owner)}</span><time>${escapeHtml(a.due)}</time></div>`).join('')}</div>` : '<p>Geen expliciete actiepunten herkend.</p>'}</article>
      ${m.openQuestions?.length ? `<article class="content-card"><div class="card-heading"><span class="heading-icon violet-bg">?</span><h2>Openstaande vragen</h2><span class="count">${m.openQuestions.length}</span></div><ul class="decision-list">${m.openQuestions.map(q=>`<li><span>?</span>${escapeHtml(q)}</li>`).join('')}</ul></article>` : ''}
    </div>
    <aside class="insight-card"><span class="insight-label">RECORDR ZIET</span><div class="insight-art"><i></i><i></i><i></i></div><h3>Vergadering verwerkt</h3><p>${m.actions.length ? 'Actiepunten zijn uit het gesprek gehaald. Controleer eigenaar en deadline voordat je ze deelt.' : 'Er zijn geen expliciete actiepunten herkend.'}</p><div class="insight-stat"><strong>${m.actions.length}</strong><span>acties<br>gevonden</span></div></aside>
  </div>`
}

function transcriptionCard(m) {
  const progress = state.transcription.id === m.id ? state.transcription : { status: m.status, percent: m.status === 'transcribed' ? 100 : 0, message: '' }
  if (m.status === 'transcribed' || m.transcript?.length) return `<article class="content-card pending-card"><div class="card-heading"><span class="heading-icon violet-bg">${icons.check}</span><h2>Transcript gereed</h2></div><p>De gesproken tekst is volledig lokaal verwerkt. Je vindt het resultaat op het tabblad <b>Transcript</b>.</p><div class="pending-steps"><span class="done">${icons.check}<b>Audio lokaal opgeslagen</b></span><span class="done">${icons.check}<b>Transcript gemaakt</b></span><span><i>3</i><b>Samenvatting en acties — volgende stap</b></span></div></article>`
  if (['preparing','preparing-language','transcribing','finalizing'].includes(progress.status)) return `<article class="content-card pending-card processing-card"><div class="card-heading"><span class="heading-icon violet-bg processing-icon">${icons.sparkles}</span><h2>${escapeHtml(progress.message || 'Lokaal verwerken…')}</h2><span class="count">${progress.percent || 0}%</span></div><p>${String(progress.status).startsWith('preparing') ? 'Dit is alleen de eerste keer nodig. De installatie en verwerking vinden lokaal plaats.' : 'Recordr verwerkt de vergadering lokaal. Je kunt de app intussen open laten staan.'}</p><div class="progress-track"><i style="width:${progress.percent || 4}%"></i></div><div class="privacy-inline">${icons.shield}<span>Niets wordt naar een transcriptie- of AI-dienst gestuurd.</span></div></article>`
  if (m.status === 'transcription-error' || progress.status === 'error') return `<article class="content-card pending-card error-card"><div class="card-heading"><span class="heading-icon coral-bg">!</span><h2>Transcript nog niet gemaakt</h2></div><p>${escapeHtml(m.transcriptionError || progress.message || 'De lokale transcriptie kon niet worden afgerond.')}</p><button class="retry-transcription" data-action="retry-transcription">Probeer opnieuw</button></article>`
  return `<article class="content-card pending-card"><div class="card-heading"><span class="heading-icon violet-bg">${icons.sparkles}</span><h2>Opname gereed</h2></div><p>${escapeHtml(m.summary)}</p><button class="retry-transcription" data-action="retry-transcription">Maak transcript</button></article>`
}

function transcriptTab(m) {
  if (!m.transcript.length) return `<article class="content-card empty-tab"><span class="heading-icon violet-bg">${icons.mic}</span><h2>Nog geen transcript</h2><p>${['preparing','transcribing'].includes(m.status) ? 'Recordr is het transcript aan het maken.' : 'Start de lokale transcriptie vanuit Samenvatting.'}</p></article>`
  return `<article class="content-card transcript-card"><div class="card-heading"><span class="heading-icon violet-bg">${icons.mic}</span><h2>Volledig transcript</h2><span class="count">${m.transcript.length} fragmenten</span></div>${m.transcript.map(t => { const who=speakerName(m,t); return `<div class="transcript-line full"><span class="speaker-avatar ${t.color}">${escapeHtml(who.slice(0,1))}</span><div><strong>${escapeHtml(who)}<small>${escapeHtml(t.time)}</small></strong><p>${escapeHtml(t.text)}</p></div></div>` }).join('')}</article>`
}

function audioTab() {
  return `<article class="content-card audio-card">${state.audioUrl ? `<audio controls src="${state.audioUrl}"></audio>` : `<div class="audio-player"><button>${icons.play}</button><div><strong>Vergaderopname</strong><span>00:00 / 38:12</span></div><div class="audio-wave">${Array.from({length: 42}, (_, i) => `<i style="height:${8 + (i * 13 % 28)}px"></i>`).join('')}</div><button class="delete-audio">${icons.trash}</button></div>`}<div class="audio-privacy">${icons.shield}<span><strong>Alleen lokaal beschikbaar</strong><small>Deze audio staat alleen op deze Mac en is nergens geüpload.</small></span></div></article>`
}

function settingsModal() {
  const labels = { Goed: ['Snel en compact','± 0,5 GB'], Beter: ['Aanbevolen','± 1,4 GB'], Best: ['Meest nauwkeurig','± 3 GB'] }
  return `<div class="modal-backdrop" data-action="close-modal"><div class="modal" onclick="event.stopPropagation()"><button class="modal-close" data-action="close-modal">${icons.close}</button><div class="modal-icon">${icons.settings}</div><h2>Instellingen</h2><p>Recordr houdt het bewust eenvoudig.</p><label>Lokale kwaliteit</label><div class="quality-choice">${['Goed','Beter','Best'].map(q => `<button class="${state.quality === q ? 'active' : ''}" data-quality="${q}"><strong>${q}</strong><span>${labels[q][0]} · ${labels[q][1]}</span></button>`).join('')}</div><div class="recommended">${icons.sparkles}<span><strong>${state.quality} is geselecteerd</strong><small>Omvat lokale transcriptie én slimme notulen. Recordr regelt alles automatisch.</small></span></div><label class="toggle-row"><span><strong>Audio bewaren</strong><small>Na transcriptie blijft de opname lokaal beschikbaar.</small></span><input id="keepAudio" type="checkbox" ${state.keepAudio ? 'checked' : ''} /><i></i></label><div class="retention-setting">${icons.trash}<span><strong>Automatisch opruimen</strong><small>Alle vergadergegevens worden na 30 dagen definitief verwijderd.</small></span></div><div class="desktop-about"><span>Recordr ${state.version}</span><span>Lokale desktopapp</span></div><button class="save-settings" data-action="close-modal">Gereed</button></div></div>`
}

function renameModal(meeting) {
  return `<div class="modal-backdrop" data-action="close-modal"><form class="modal rename-modal" id="renameForm" onclick="event.stopPropagation()"><button type="button" class="modal-close" data-action="close-modal">${icons.close}</button><div class="modal-icon">${icons.edit}</div><h2>Naam wijzigen</h2><p>Geef deze vergadering een herkenbare naam.</p><input id="renameInput" maxlength="100" value="${escapeHtml(meeting.title)}" autocomplete="off" /><div class="rename-actions"><button type="button" data-action="close-modal">Annuleer</button><button type="submit">Bewaar naam</button></div></form></div>`
}

function audioDeviceModal() {
  return `<div class="modal-backdrop" data-action="close-modal"><div class="modal audio-device-modal" onclick="event.stopPropagation()"><button type="button" class="modal-close" data-action="close-modal">${icons.close}</button><div class="modal-icon">${icons.mic}</div><h2>Kies microfoon</h2><p>Recordr gebruikt precies de geselecteerde fysieke microfoon voor nieuwe opnames.</p><div class="device-list">${state.audioDevices.length ? state.audioDevices.map(device => `<button data-device-id="${escapeHtml(device.deviceId)}" data-device-label="${escapeHtml(device.label)}" class="${device.deviceId === state.selectedAudioDeviceId ? 'active' : ''}"><span class="option-dot mic-dot"></span><span><strong>${escapeHtml(device.label)}</strong><small>${device.deviceId === state.selectedAudioDeviceId ? 'Geselecteerd' : 'Beschikbaar'}</small></span>${device.deviceId === state.selectedAudioDeviceId ? icons.check : ''}</button>`).join('') : '<div class="device-empty">Geen microfoons gevonden. Controleer de macOS-microfoontoegang.</div>'}</div><button class="refresh-devices" data-action="refresh-devices">Zoek opnieuw</button></div></div>`
}

function editMeetingModal(meeting) {
  const decisions = (meeting.decisions || []).join('\n')
  const actions = (meeting.actions || []).map(action => `${action.task} | ${action.owner} | ${action.due}`).join('\n')
  const speakers = Object.entries(meeting.speakerNames || {}).map(([id,name]) => `${id} | ${name}`).join('\n')
  const transcript = (meeting.transcript || []).map(item => `${item.time} | ${item.speakerId || 'speaker-1'} | ${item.text}`).join('\n')
  return `<div class="modal-backdrop" data-action="close-modal"><form class="modal edit-meeting-modal" id="editMeetingForm" onclick="event.stopPropagation()"><button type="button" class="modal-close" data-action="close-modal">${icons.close}</button><div class="modal-icon">${icons.edit}</div><h2>Vergadering bewerken</h2><p>Alle wijzigingen blijven lokaal en worden samen met de vergadering verwijderd.</p><label>Samenvatting</label><textarea id="editSummary">${escapeHtml(meeting.summary || '')}</textarea><label>Besluiten <small>één per regel</small></label><textarea id="editDecisions">${escapeHtml(decisions)}</textarea><label>Actiepunten <small>actie | eigenaar | deadline</small></label><textarea id="editActions">${escapeHtml(actions)}</textarea><label>Sprekers <small>speaker-1 | Naam</small></label><textarea id="editSpeakers">${escapeHtml(speakers)}</textarea><label>Transcript <small>tijd | speaker-id | tekst</small></label><textarea id="editTranscript" class="transcript-editor">${escapeHtml(transcript)}</textarea><div class="rename-actions"><button type="button" data-action="close-modal">Annuleer</button><button type="submit">Wijzigingen bewaren</button></div></form></div>`
}

function escapeHtml(value) { return String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char])) }
function speakerName(meeting, item) { return meeting?.speakerNames?.[item.speakerId] || item.who || 'Spreker' }

function render() {
  const currentMeeting = selectedMeeting()
  let html = state.view === 'home' ? homeView() : state.view === 'recording' ? recordingView() : state.view === 'finalizing' ? finalizingView() : detailView(currentMeeting)
  $('#app').innerHTML = html
  document.body.classList.toggle('desktop', state.desktop)
  bindEvents()
  if (state.view === 'recording') updateWaveform()
}

function bindEvents() {
  $$('[data-action="home"]').forEach(b => b.onclick = () => { stopAnimation(); state.view='home'; state.activeId=null; state.currentMeeting=recordings[0] || null; render() })
  $$('[data-action="start"]').forEach(b => b.onclick = () => startRecording())
  $$('[data-action="stop"]').forEach(b => b.onclick = stopRecording)
  $$('[data-action="settings"]').forEach(b => b.onclick = () => { $('#modalRoot').innerHTML = settingsModal(); bindModal() })
  $$('[data-meeting]').forEach(b => b.onclick = async () => { state.justRecorded=false; state.view='detail'; state.activeId=b.dataset.meeting; state.currentMeeting=selectedMeeting(); state.audioUrl=null; render(); await loadCurrentAudio() })
  const search = $('#searchInput')
  if (search) search.oninput = e => $$('.recording-item').forEach(i => i.hidden = !i.innerText.toLowerCase().includes(e.target.value.toLowerCase()))
  $$('[data-tab]').forEach(b => b.onclick = () => {
    $$('[data-tab]').forEach(t => t.classList.remove('active')); b.classList.add('active')
    const meeting = selectedMeeting()
    $('#tabContent').innerHTML = b.dataset.tab === 'summary' ? summaryTab(meeting) : b.dataset.tab === 'transcript' ? transcriptTab(meeting) : audioTab()
  })
  const copy = $('[data-action="copy"]')
  if (copy) copy.onclick = async () => { await navigator.clipboard?.writeText(exportText()); toast('Inhoud gekopieerd') }
  const exp = $('[data-action="export"]')
  if (exp) exp.onclick = exportMeeting
  const title = $('#recordingTitle')
  if (title) title.oninput = event => { state.recordingTitle = event.target.value.slice(0, 80) || 'Nieuwe vergadering' }
  const more = $('[data-action="meeting-menu"]')
  if (more) more.onclick = event => { event.stopPropagation(); $('#meetingMenu').classList.toggle('open') }
  const showFile = $('[data-action="show-file"]')
  if (showFile) showFile.onclick = () => window.recordrDesktop?.showInFolder(state.activeId)
  const remove = $('[data-action="delete-recording"]')
  if (remove) remove.onclick = deleteCurrentRecording
  $$('[data-action="rename-recording"]').forEach(button => button.onclick = () => openRenameModal(selectedMeeting()))
  const editMeeting = $('[data-action="edit-meeting"]')
  if (editMeeting) editMeeting.onclick = () => openEditMeetingModal(selectedMeeting())
  const retry = $('[data-action="retry-transcription"]')
  if (retry) retry.onclick = () => startTranscription(selectedMeeting().id)
  const retryProvisioning = $('[data-action="retry-provisioning"]')
  if (retryProvisioning) retryProvisioning.onclick = () => window.recordrDesktop?.retryProvisioning()
  const showProvisioningLog = $('[data-action="show-provisioning-log"]')
  if (showProvisioningLog) showProvisioningLog.onclick = () => window.recordrDesktop?.showProvisioningLog()
  const audioDevice = $('[data-action="audio-device"]')
  if (audioDevice) audioDevice.onclick = openAudioDeviceModal
}

function bindModal() {
  $$('[data-action="close-modal"]').forEach(b => b.onclick = async () => { const keep=$('#keepAudio'); if(keep) state.keepAudio=keep.checked; await saveSettings(); $('#modalRoot').innerHTML = '' })
  $$('[data-quality]').forEach(b => b.onclick = async () => { state.quality=b.dataset.quality; await saveSettings(); $('#modalRoot').innerHTML=settingsModal(); bindModal() })
}

async function refreshAudioDevices({ requestPermission = false, notify = false } = {}) {
  if (!navigator.mediaDevices?.enumerateDevices) return []
  let permissionStream = null
  try {
    if (requestPermission) {
      if (state.desktop) await window.recordrDesktop.requestMicrophone()
      permissionStream = await navigator.mediaDevices.getUserMedia({ audio: true })
    }
    const devices = (await navigator.mediaDevices.enumerateDevices()).filter(device => device.kind === 'audioinput').map((device,index) => ({ deviceId: device.deviceId, label: device.label || `Microfoon ${index + 1}` }))
    state.audioDevices = devices
    const selected = devices.find(device => device.deviceId === state.selectedAudioDeviceId)
    if (state.selectedAudioDeviceId && !selected) {
      const fallback = devices.find(device => device.deviceId === 'default') || devices[0]
      state.selectedAudioDeviceId = fallback?.deviceId || ''
      state.selectedAudioDeviceLabel = fallback?.label || 'Standaardmicrofoon'
      state.audioDeviceStatus = fallback ? 'automatisch gewisseld' : 'niet beschikbaar'
      await saveSettings()
      if (notify) toast(fallback ? `Microfoon niet meer beschikbaar; gewisseld naar ${fallback.label}` : 'Geen microfoon beschikbaar')
      if (state.recording) { toast('De gebruikte microfoon is losgekoppeld; opname wordt veilig gestopt'); stopRecording() }
    } else if (selected) {
      state.selectedAudioDeviceLabel = selected.label
      state.audioDeviceStatus = 'verbonden'
    } else if (devices.length) {
      const fallback = devices.find(device => device.deviceId === 'default') || devices[0]
      state.selectedAudioDeviceId = fallback.deviceId; state.selectedAudioDeviceLabel = fallback.label; state.audioDeviceStatus = 'verbonden'
      await saveSettings()
    } else state.audioDeviceStatus = 'niet beschikbaar'
    return devices
  } catch (error) {
    state.audioDeviceStatus = 'toegang nodig'
    if (notify) toast(error.message || 'Microfoons konden niet worden opgehaald')
    return []
  } finally { permissionStream?.getTracks().forEach(track => track.stop()) }
}

async function openAudioDeviceModal() {
  await refreshAudioDevices({ requestPermission: true, notify: true })
  $('#modalRoot').innerHTML = audioDeviceModal()
  bindAudioDeviceModal()
}

function bindAudioDeviceModal() {
  $$('[data-action="close-modal"]').forEach(button => button.onclick = () => { $('#modalRoot').innerHTML = ''; render() })
  const refresh = $('[data-action="refresh-devices"]')
  if (refresh) refresh.onclick = async () => { await refreshAudioDevices({ requestPermission: true, notify: true }); $('#modalRoot').innerHTML=audioDeviceModal(); bindAudioDeviceModal() }
  $$('[data-device-id]').forEach(button => button.onclick = async () => {
    const deviceId=button.dataset.deviceId, label=button.dataset.deviceLabel
    try {
      const testStream=await navigator.mediaDevices.getUserMedia({audio:{deviceId:{exact:deviceId}}})
      const actual=testStream.getAudioTracks()[0]?.getSettings()?.deviceId
      testStream.getTracks().forEach(track=>track.stop())
      if (deviceId !== 'default' && actual && actual !== deviceId) throw new Error('macOS gebruikte niet de gekozen microfoon')
      state.selectedAudioDeviceId=deviceId; state.selectedAudioDeviceLabel=label; state.audioDeviceStatus='verbonden'; await saveSettings()
      $('#modalRoot').innerHTML=''; render(); toast(`${label} geselecteerd`)
    } catch(error) { toast(error.message || 'Deze microfoon kon niet worden geopend'); await refreshAudioDevices({notify:false}) }
  })
}

function openRenameModal(meeting) {
  if (!meeting?.isLocal) return
  $('#modalRoot').innerHTML = renameModal(meeting)
  const input = $('#renameInput'); input?.focus(); input?.select()
  $$('[data-action="close-modal"]').forEach(button => button.onclick = () => { $('#modalRoot').innerHTML = '' })
  $('#renameForm').onsubmit = async event => {
    event.preventDefault()
    const title = input.value.replace(/\s+/g, ' ').trim()
    if (!title) { input.focus(); return }
    const updated = await window.recordrDesktop.renameRecording({ id: meeting.id, title })
    const index = state.desktopRecordings.findIndex(item => item.id === meeting.id)
    if (index >= 0) state.desktopRecordings[index] = normalizeDesktopRecording(updated)
    recordings = [...state.desktopRecordings]
    state.currentMeeting = recordings.find(item => item.id === meeting.id)
    $('#modalRoot').innerHTML = ''; render(); toast('Naam gewijzigd')
  }
}

function parseLines(value) { return value.split('\n').map(line => line.trim()).filter(Boolean) }

function openEditMeetingModal(meeting) {
  if (!meeting?.isLocal) return
  $('#modalRoot').innerHTML = editMeetingModal(meeting)
  $$('[data-action="close-modal"]').forEach(button => button.onclick = () => { $('#modalRoot').innerHTML = '' })
  $('#editMeetingForm').onsubmit = async event => {
    event.preventDefault()
    const speakerNames = {}
    for (const line of parseLines($('#editSpeakers').value)) { const [id,...name] = line.split('|'); if (id?.trim() && name.join('|').trim()) speakerNames[id.trim()] = name.join('|').trim().slice(0,80) }
    const actions = parseLines($('#editActions').value).map(line => { const [task,owner,due] = line.split('|').map(value => value?.trim()); return { task, owner: owner || 'Niet genoemd', due: due || 'Niet genoemd' } }).filter(action => action.task)
    const transcript = parseLines($('#editTranscript').value).map((line,index) => { const [time,speakerId,...text] = line.split('|'); const id=(speakerId||'speaker-1').trim(); return { ...(meeting.transcript[index]||{}), time:(time||'').trim(), speakerId:id, who:speakerNames[id]||meeting.speakerNames?.[id]||id.replace('speaker-','Spreker '), text:text.join('|').trim(), color:['violet','coral','mint'][index%3] } }).filter(item=>item.text)
    const updated = await window.recordrDesktop.updateRecording({ id: meeting.id, summary: $('#editSummary').value.trim().slice(0,10000), decisions: parseLines($('#editDecisions').value).slice(0,100), actions: actions.slice(0,100), speakerNames, transcript, manuallyEditedAt: new Date().toISOString() })
    const index=state.desktopRecordings.findIndex(item=>item.id===meeting.id); if(index>=0) state.desktopRecordings[index]=normalizeDesktopRecording(updated)
    recordings=[...state.desktopRecordings]; state.currentMeeting=recordings.find(item=>item.id===meeting.id); $('#modalRoot').innerHTML=''; render(); toast('Wijzigingen lokaal bewaard')
  }
}

async function startRecording() {
  state.justRecorded = false
  state.seconds = 0; state.audioChunks = []; state.recordingTitle = 'Nieuwe vergadering'; state.detectedLanguageName = null; state.live = { confirmed: [], tentative: [], memory: { important: [], decisions: [], actions: [], questions: [] }, message: 'Recordr luistert…' }
  try {
    if (navigator.mediaDevices?.getUserMedia) {
      if (state.desktop) {
        const preflight = await window.recordrDesktop.preflight()
        if (!preflight.storage?.writable) throw new Error('Recordr kan niet schrijven naar de opnamemap')
        if (!preflight.storage?.enoughSpace) throw new Error('Minimaal 1 GB vrije schijfruimte is nodig')
        if (preflight.microphone === 'denied') throw new Error('Geef Recordr microfoontoegang in Systeeminstellingen')
      }
      if (state.desktop) {
        const granted = await window.recordrDesktop.requestMicrophone()
        if (!granted) throw new Error('Microfoontoegang geweigerd')
      }
      await refreshAudioDevices({ requestPermission: false, notify: false })
      const selected = state.audioDevices.find(device => device.deviceId === state.selectedAudioDeviceId)
      if (!selected) throw new Error('De geselecteerde microfoon is niet beschikbaar. Kies een andere microfoon.')
      state.stream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: selected.deviceId }, channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
      const track = state.stream.getAudioTracks()[0]
      if (!track) throw new Error('De geselecteerde microfoon levert geen audiosignaal')
      const actualDeviceId = track.getSettings()?.deviceId
      if (selected.deviceId !== 'default' && actualDeviceId && actualDeviceId !== selected.deviceId) { state.stream.getTracks().forEach(item=>item.stop()); throw new Error('macOS kon de gekozen microfoon niet activeren') }
      state.selectedAudioDeviceLabel = track.label || selected.label
      state.audioDeviceStatus = 'in gebruik'
      state.chunkWrites = []
      if (state.desktop) {
        state.recordingSession = await window.recordrDesktop.beginRecording({ format: 'wav', sampleRate: 16000, title: state.recordingTitle })
        setupDesktopPcmCapture(state.stream)
        await window.recordrDesktop.startLiveTranscription(state.recordingSession.id)
      } else {
        state.mediaRecorder = new MediaRecorder(state.stream)
        state.mediaRecorder.ondataavailable = e => { if (e.data.size) state.audioChunks.push(e.data) }
        state.mediaRecorder.onstop = finalizeRecording
        state.mediaRecorder.start(1000)
        setupAnalyser(state.stream)
      }
      await window.recordrDesktop?.recordingStarted()
    }
  } catch (err) {
    if (state.recordingSession) await window.recordrDesktop?.abortRecording(state.recordingSession.id)
    state.recordingSession = null
    toast(err.message || 'Opname kan niet worden gestart')
    state.recording = false; state.view = 'home'; render(); return
  }
  state.recording = true; state.view = 'recording'; render()
  state.timer = setInterval(() => {
    state.seconds++
    const timer = $('#timer'); if (timer) timer.textContent = formatTime(state.seconds)
  }, 1000)
}

function setupAnalyser(stream) {
  const audio = new AudioContext(); const source = audio.createMediaStreamSource(stream)
  state.analyser = audio.createAnalyser(); state.analyser.fftSize = 128; source.connect(state.analyser)
}

function downsampleTo16k(input, inputRate) {
  if (inputRate === 16000) return Int16Array.from(input, sample => Math.max(-1, Math.min(1, sample)) * 32767)
  const ratio = inputRate / 16000
  const length = Math.max(1, Math.round(input.length / ratio))
  const output = new Int16Array(length)
  for (let i = 0; i < length; i++) {
    const start = Math.round(i * ratio), end = Math.min(input.length, Math.round((i + 1) * ratio))
    let sum = 0
    for (let j = start; j < end; j++) sum += input[j]
    const sample = Math.max(-1, Math.min(1, sum / Math.max(1, end - start)))
    output[i] = sample < 0 ? sample * 32768 : sample * 32767
  }
  return output
}

function setupDesktopPcmCapture(stream) {
  state.audioContext = new AudioContext()
  state.audioSource = state.audioContext.createMediaStreamSource(stream)
  state.analyser = state.audioContext.createAnalyser(); state.analyser.fftSize = 128
  state.audioProcessor = state.audioContext.createScriptProcessor(4096, 1, 1)
  state.silentGain = state.audioContext.createGain(); state.silentGain.gain.value = 0
  state.pcmParts = []; state.pcmSamples = 0
  state.audioSource.connect(state.analyser)
  state.audioSource.connect(state.audioProcessor)
  state.audioProcessor.connect(state.silentGain); state.silentGain.connect(state.audioContext.destination)
  state.audioProcessor.onaudioprocess = event => {
    const pcm = downsampleTo16k(event.inputBuffer.getChannelData(0), state.audioContext.sampleRate)
    state.pcmParts.push(pcm); state.pcmSamples += pcm.length
    if (state.pcmSamples >= 16000) flushPcm()
  }
}

function flushPcm() {
  if (!state.pcmSamples || !state.recordingSession) return Promise.resolve()
  const combined = new Int16Array(state.pcmSamples)
  let offset = 0
  for (const part of state.pcmParts) { combined.set(part, offset); offset += part.length }
  state.pcmParts = []; state.pcmSamples = 0
  const bytes = new Uint8Array(combined.buffer.slice(0))
  const write = window.recordrDesktop.appendAudioChunk({ id: state.recordingSession.id, chunk: bytes }).catch(error => {
    state.recordingError = error.message
    if (state.recording && !state.saving) { toast(error.message || 'Opname gestopt door opslagprobleem'); stopRecording() }
    return null
  })
  state.chunkWrites.push(write)
  return write
}

function updateWaveform() {
  if (state.view !== 'recording') return
  const bars = $$('#waveform i')
  if (state.analyser) {
    const data = new Uint8Array(state.analyser.frequencyBinCount); state.analyser.getByteFrequencyData(data)
    bars.forEach((bar, i) => bar.style.height = `${Math.max(6, data[i % data.length] * .25)}px`)
  } else bars.forEach((bar, i) => bar.style.height = `${12 + Math.abs(Math.sin(Date.now()/350 + i*.62)) * 50}px`)
  state.animation = requestAnimationFrame(updateWaveform)
}

function stopAnimation() { if (state.animation) cancelAnimationFrame(state.animation) }
async function stopRecording() {
  if (!state.recording || state.saving) return
  if (state.timer) clearInterval(state.timer); stopAnimation()
  state.saving = true
  if (state.desktop && state.recordingSession) {
    if (state.audioProcessor) { state.audioProcessor.onaudioprocess = null; state.audioProcessor.disconnect() }
    state.audioSource?.disconnect(); state.silentGain?.disconnect()
    await flushPcm(); await state.audioContext?.close(); await finalizeRecording()
  } else if (state.mediaRecorder?.state === 'recording') state.mediaRecorder.stop()
  else await finalizeRecording()
  state.stream?.getTracks().forEach(t => t.stop())
  await window.recordrDesktop?.recordingStopped()
  state.audioDeviceStatus = 'verbonden'
}
function formatTime(s) { const h=String(Math.floor(s/3600)).padStart(2,'0'), m=String(Math.floor(s%3600/60)).padStart(2,'0'), sec=String(s%60).padStart(2,'0'); return `${h}:${m}:${sec}` }
async function finalizeRecording() {
  try {
    let meeting
    if (state.desktop && state.recordingSession) {
      await Promise.all(state.chunkWrites)
      const saved = await window.recordrDesktop.finishRecording({
        id: state.recordingSession.id, title: state.recordingTitle || 'Nieuwe vergadering',
        durationSeconds: state.seconds, createdAt: new Date().toISOString(),
      })
      meeting = normalizeDesktopRecording(saved)
      state.desktopRecordings.unshift(meeting)
      recordings = [...state.desktopRecordings]
    } else {
      const blob = new Blob(state.audioChunks, { type: state.mediaRecorder?.mimeType || 'audio/webm' })
      if (blob.size) state.audioUrl = URL.createObjectURL(blob)
      meeting = { id: `local-${Date.now()}`, title: state.recordingTitle, summary: '', decisions: [], actions: [], transcript: [], duration: formatDuration(state.seconds), durationSeconds: state.seconds, date: 'Vandaag', time: new Intl.DateTimeFormat('nl-NL', {hour:'2-digit',minute:'2-digit'}).format(new Date()) }
      recordings.unshift(meeting)
    }
    state.recording = false; state.saving = false; state.justRecorded = true
    state.recordingSession = null; state.chunkWrites = []
    state.activeId = meeting.id; state.currentMeeting = meeting
    if (state.desktop && meeting.isLocal) {
      state.view = 'finalizing'; state.transcription = { id: meeting.id, status: 'finalizing-transcript', percent: 12, message: 'Transcript definitief maken…' }; render(); startTranscription(meeting.id)
    } else { state.view = 'detail'; render(); await loadCurrentAudio() }
  } catch (error) {
    state.recording = false; state.saving = false; state.view = 'home'; render()
    toast('Opslaan mislukt — probeer het opnieuw')
    console.error(error)
  }
}

async function loadCurrentAudio() {
  const meeting = selectedMeeting()
  if (!state.desktop || !meeting?.isLocal) return
  try {
    const result = await window.recordrDesktop.getAudio(meeting.id)
    if (!result?.data) return
    if (state.audioUrl) URL.revokeObjectURL(state.audioUrl)
    state.audioUrl = URL.createObjectURL(new Blob([result.data], { type: result.mime }))
    const activeAudioTab = $('[data-tab="audio"].active')
    if (activeAudioTab) $('#tabContent').innerHTML = audioTab()
  } catch (error) { console.error(error) }
}

async function deleteCurrentRecording() {
  const meeting = selectedMeeting()
  if (!meeting?.isLocal || !state.desktop) { toast('De voorbeeldopname kan niet worden verwijderd'); return }
  const deleted = await window.recordrDesktop.deleteRecording(meeting.id)
  if (!deleted) return
  state.desktopRecordings = state.desktopRecordings.filter(item => item.id !== meeting.id)
  recordings = [...state.desktopRecordings]
  state.activeId = null; state.currentMeeting = recordings[0]; state.view = 'home'; render(); toast('Opname verwijderd')
}

async function saveSettings() {
  if (state.desktop) await window.recordrDesktop.saveSettings({ quality: state.quality, keepAudio: state.keepAudio, audioDeviceId: state.selectedAudioDeviceId, audioDeviceLabel: state.selectedAudioDeviceLabel })
}

async function startTranscription(id) {
  const meeting = recordings.find(item => item.id === id)
  if (!state.desktop || !meeting?.isLocal) { toast('Transcriptie is alleen beschikbaar voor lokale opnames'); return }
  state.transcription = { id, status: 'preparing', percent: 2, message: 'Lokale spraakherkenning voorbereiden…' }
  meeting.status = 'preparing'; meeting.transcriptionError = null
  if (state.view === 'detail' && state.activeId === id) render()
  await window.recordrDesktop.transcribeRecording(id)
}

function handleTranscription(payload) {
  if (payload.status === 'live') {
    state.live = { confirmed: payload.confirmed || [], tentative: payload.tentative || [], memory: payload.memory || state.live.memory, message: 'Live transcript actief' }
    state.detectedLanguageName = payload.languageName || state.detectedLanguageName
    if (state.view === 'recording') { const transcript=$('#liveTranscript'), notes=$('#liveNotes'); if(transcript) transcript.innerHTML=liveTranscriptHtml(); if(notes) notes.innerHTML=liveNotesHtml() }
    return
  }
  if (payload.status === 'live-warning') { state.live.message = payload.message; return }
  if (payload.status === 'recording-health-error') { state.recordingError = payload.message; if (state.recording && !state.saving) stopRecording(); return }
  if (state.view === 'recording' && ['preparing','preparing-language'].includes(payload.status)) { state.live.message = payload.message; const transcript=$('#liveTranscript'); if(transcript) transcript.innerHTML=liveTranscriptHtml(); return }
  state.transcription = payload
  const index = state.desktopRecordings.findIndex(item => item.id === payload.id)
  if (index >= 0) {
    if (payload.recording) state.desktopRecordings[index] = normalizeDesktopRecording(payload.recording)
    else {
      state.desktopRecordings[index].status = payload.status === 'complete' ? 'transcribed' : payload.status === 'error' ? 'transcription-error' : payload.status
      if (payload.status === 'error') state.desktopRecordings[index].transcriptionError = payload.message
    }
    recordings = [...state.desktopRecordings]
    state.currentMeeting = recordings.find(item => item.id === state.activeId) || state.currentMeeting
  }
  if (['finalizing-transcript','finalizing-notes'].includes(payload.status)) { state.view='finalizing'; render(); return }
  if (payload.status === 'error' && state.view === 'finalizing') { state.view='detail'; render(); toast('Afronden niet gelukt — probeer opnieuw'); return }
  if (state.view === 'detail' && state.activeId === payload.id) render()
  if (payload.status === 'complete') { state.view='detail'; state.currentMeeting=recordings.find(item=>item.id===payload.id) || state.currentMeeting; render(); loadCurrentAudio(); toast('Vergadering gereed') }
}

function exportText() {
  const meeting = selectedMeeting()
  return `${meeting.title}\n\nSAMENVATTING\n${meeting.summary || 'Nog niet beschikbaar'}\n\nBESLUITEN\n${meeting.decisions?.length ? meeting.decisions.map(x=>'• '+x).join('\n') : 'Nog niet beschikbaar'}\n\nACTIEPUNTEN\n${meeting.actions?.length ? meeting.actions.map(x=>`• ${x.task} — ${x.owner}, ${x.due}`).join('\n') : 'Nog niet beschikbaar'}\n\nTRANSCRIPT\n${meeting.transcript?.length ? meeting.transcript.map(x=>`[${x.time}] ${x.who}: ${x.text}`).join('\n') : 'Nog niet beschikbaar'}`
}
async function exportMeeting() {
  const meeting = selectedMeeting()
  if (state.desktop) {
    const result = await window.recordrDesktop.exportText({ title: meeting.title, text: exportText() })
    if (!result.canceled) toast('Notulen geëxporteerd')
    return
  }
  const blob = new Blob([exportText()], {type:'text/plain'}), a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=`${meeting.title}.txt`; a.click(); URL.revokeObjectURL(a.href); toast('Export gedownload')
}
function toast(message) { const el=document.createElement('div'); el.className='toast'; el.innerHTML=`${icons.check}<span>${message}</span>`; document.body.appendChild(el); requestAnimationFrame(()=>el.classList.add('show')); setTimeout(()=>{el.classList.remove('show');setTimeout(()=>el.remove(),250)},2200) }

async function initialize() {
  if (state.desktop) {
    try {
      const data = await window.recordrDesktop.getState()
      state.quality = data.settings?.quality || 'Beter'
      state.keepAudio = data.settings?.keepAudio !== false
      state.selectedAudioDeviceId = data.settings?.audioDeviceId || ''
      state.selectedAudioDeviceLabel = data.settings?.audioDeviceLabel || 'Standaardmicrofoon'
      state.version = data.version || '0.3.9'
      state.provisioning = data.provisioning || state.provisioning
      state.desktopRecordings = (data.recordings || []).map(normalizeDesktopRecording)
      recordings = [...state.desktopRecordings]
      state.currentMeeting = recordings[0] || null
      window.recordrDesktop.onCommand(command => {
        if (command === 'new-recording' && !state.recording) startRecording()
        if (command === 'stop-recording' && state.recording) stopRecording()
        if (command === 'settings') { $('#modalRoot').innerHTML = settingsModal(); bindModal() }
        if (command === 'export' && state.view === 'detail') exportMeeting()
      })
      window.recordrDesktop.onTranscription(handleTranscription)
      window.recordrDesktop.onProvisioning(payload => {
        state.provisioning = payload
        if (state.view === 'home') render()
        if (state.view === 'recording') {
          const readiness=$('#recordingReadiness')
          if (payload.ready) readiness?.remove()
          else if (readiness) { readiness.className=`recording-readiness ${payload.status}`; readiness.innerHTML=`<span class="processing-icon">${icons.sparkles}</span><div><strong>${escapeHtml(payload.message || 'Lokale verwerking voorbereiden…')}</strong><small>De opname loopt veilig door. Live tekst en notities starten zodra dit gereed is.</small></div><b>${payload.percent || 0}%</b>` }
        }
        if (payload.status === 'ready') toast('Lokale verwerking is gereed')
      })
      window.recordrDesktop.onRetention(async result => {
        state.desktopRecordings = (await window.recordrDesktop.listRecordings()).map(normalizeDesktopRecording)
        recordings = [...state.desktopRecordings]
        if (state.activeId && !recordings.some(item => item.id === state.activeId)) { state.activeId = null; state.currentMeeting = recordings[0] || null; state.view = 'home' }
        render()
        if (result.removedRecordings) toast('Verlopen vergadergegevens zijn verwijderd')
      })
      for (const meeting of state.desktopRecordings.filter(item => ['preparing','transcribing','finalizing','recovered'].includes(item.status))) {
        setTimeout(() => startTranscription(meeting.id), 500)
      }
      if (data.recovery?.recovered) setTimeout(() => toast(`${data.recovery.recovered} onderbroken opname${data.recovery.recovered === 1 ? '' : 's'} hersteld`), 700)
      await refreshAudioDevices({ requestPermission: false, notify: false })
      if (navigator.mediaDevices?.addEventListener) navigator.mediaDevices.addEventListener('devicechange', () => refreshAudioDevices({ requestPermission:false, notify:true }).then(() => { if(state.view==='home') render() }))
    } catch (error) { console.error('Desktopinitialisatie mislukt', error) }
  }
  render()
}

document.addEventListener('click', event => {
  const menu = $('#meetingMenu')
  if (menu && !event.target.closest('.meeting-more-wrap')) menu.classList.remove('open')
})

initialize()
