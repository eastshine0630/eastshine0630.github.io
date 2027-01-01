const pad = n => String(n).padStart(2,'0')
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const autoplayDelay = 4500
const pauseIcon = '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14"><path d="M3 2h2.6v10H3zm5.4 0H11v10H8.4z" fill="currentColor"/></svg>'
const playIcon = '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14"><path d="M3.5 2l8.5 5-8.5 5z" fill="currentColor"/></svg>'
const syncers = []
const syncAll = () => syncers.forEach(fn => fn())

function enableSwipe(surface, move, onDrag) {
  let gesture
  let suppressClick = false
  function reset() {
    if (gesture) {
      gesture.image.style.transform = ''
      gesture = null
      onDrag?.(false)
    }
  }
  surface.addEventListener('pointerdown',event => {
    reset()
    suppressClick = false
    if (!event.isPrimary || event.pointerType === 'mouse' || event.button !== 0) return
    const image = event.target.closest('img')
    if (!image) return
    gesture = {image,id:event.pointerId,x:event.clientX,y:event.clientY}
    onDrag?.(true)
    if (event.isTrusted) image.setPointerCapture(event.pointerId)
  })
  surface.addEventListener('pointermove',event => {
    if (gesture?.id !== event.pointerId) return
    const dx = event.clientX - gesture.x
    const dy = event.clientY - gesture.y
    if (Math.max(Math.abs(dx),Math.abs(dy)) < 8) return
    if (Math.abs(dy) > Math.abs(dx)) return reset()
    suppressClick = true
    if (!reducedMotion.matches) {
      gesture.image.style.transform = 'translateX(' + Math.max(-48,Math.min(48,dx*.32)) + 'px)'
    }
  })
  surface.addEventListener('pointerup',event => {
    if (gesture?.id !== event.pointerId) return
    const dx = event.clientX - gesture.x
    const dy = event.clientY - gesture.y
    reset()
    if (Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(dy)*1.4) return
    suppressClick = true
    move(dx < 0 ? 1 : -1)
  })
  surface.addEventListener('pointercancel',reset)
  surface.addEventListener('lostpointercapture',reset)
  surface.addEventListener('click',event => {
    if (suppressClick && event.detail) {
      event.preventDefault()
      suppressClick = false
    }
  },true)
}

function bindControls(container,move,onDrag) {
  const controls = container.querySelector('.controls')
  const [prev,next] = controls.children
  prev.onclick = () => move(-1)
  next.onclick = () => move(1)
  controls.hidden = false
  container.onkeydown = event => {
    if (event.key === 'ArrowRight') move(1)
    if (event.key === 'ArrowLeft') move(-1)
  }
  enableSwipe(container,move,onDrag)
}

document.querySelectorAll('.drawing').forEach((gallery,galleryIndex) => {
  const controls = gallery.querySelector('.controls')
  if (!controls) return
  const slides = gallery.querySelectorAll('.slide')
  const segments = gallery.querySelectorAll('.segments i')
  const counter = gallery.querySelector('output')
  let index = 0
  let timer = 0
  let userPaused = reducedMotion.matches
  let hovering = false
  let focused = false
  let dragging = false
  let inView = typeof IntersectionObserver === 'undefined'
  let firstRun = true

  function stop() {
    clearTimeout(timer)
    timer = 0
  }
  function canRun() {
    return slides.length > 1 && !userPaused && !hovering && !focused && !dragging &&
      inView && !document.hidden && !document.querySelector('dialog[open]')
  }
  function schedule(delay = autoplayDelay) {
    stop()
    if (!canRun()) return
    const wait = firstRun ? delay + galleryIndex * 1800 : delay
    timer = setTimeout(() => {
      timer = 0
      if (!canRun()) return
      firstRun = false
      move(1,true)
      schedule()
    },wait)
  }
  function sync() {
    if (canRun()) {
      if (!timer) schedule()
    } else stop()
  }
  function move(step,auto = false) {
    const focusSlide = document.activeElement === slides[index]
    gallery.dataset.moved = ''
    slides[index].hidden = true
    segments[index].classList.remove('lit')
    index = (index + step + slides.length) % slides.length
    slides[index].hidden = false
    if (focusSlide) slides[index].focus({preventScroll:true})
    segments[index].classList.add('lit')
    counter.setAttribute('aria-live',auto ? 'off' : 'polite')
    counter.textContent = pad(index + 1) + ' / ' + pad(slides.length)
    if (!auto) {
      firstRun = false
      schedule()
    }
  }
  bindControls(gallery,step => move(step,false),active => {
    dragging = active
    sync()
  })

  if (slides.length > 1) {
    const toggle = document.createElement('button')
    toggle.type = 'button'
    toggle.className = 'autoplay'
    function updateToggle() {
      toggle.innerHTML = userPaused ? playIcon : pauseIcon
      const label = userPaused ? '자동 넘김 재생' : '자동 넘김 일시정지'
      toggle.setAttribute('aria-label',label)
      toggle.setAttribute('aria-pressed',String(userPaused))
      toggle.title = label
    }
    toggle.onclick = () => {
      userPaused = !userPaused
      firstRun = false
      updateToggle()
      sync()
    }
    updateToggle()
    controls.prepend(toggle)

    gallery.addEventListener('pointerenter',event => {
      if (event.pointerType === 'mouse') {
        hovering = true
        sync()
      }
    })
    gallery.addEventListener('pointerleave',event => {
      if (event.pointerType === 'mouse') {
        hovering = false
        sync()
      }
    })
    gallery.addEventListener('focusin',event => {
      focused = event.target.matches(':focus-visible')
      sync()
    })
    gallery.addEventListener('focusout',() => {
      focused = false
      sync()
    })
    if (typeof IntersectionObserver !== 'undefined') {
      new IntersectionObserver(entries => {
        inView = entries[0].isIntersecting
        if (!inView) firstRun = false
        sync()
      },{threshold:.25}).observe(gallery)
    }
    reducedMotion.addEventListener?.('change',() => {
      if (reducedMotion.matches) {
        userPaused = true
        updateToggle()
      }
      sync()
    })
    syncers.push(sync)
    if (inView) sync()
  }
})
document.addEventListener('visibilitychange',syncAll)

// Keep the article readable without scripts. Open a separate viewer on tap.
const photos = document.querySelectorAll('article figure img')
if (photos.length && typeof HTMLDialogElement !== 'undefined') {
  const viewer = document.createElement('dialog')
  viewer.className = 'viewer'
  viewer.setAttribute('aria-label','작품 사진 크게 보기')
  viewer.innerHTML = `<img alt="">
    <div class="console">
      <output aria-live="polite"></output>
      <div class="controls" hidden>
        <button type="button" aria-label="이전 이미지">←</button>
        <button type="button" aria-label="다음 이미지">→</button>
      </div>
      <button type="button" class="close" autofocus>닫기 ×</button>
    </div>`
  document.body.append(viewer)
  const image = viewer.querySelector('img')
  const counter = viewer.querySelector('output')
  let current = 0
  function show(index) {
    current = (index + photos.length) % photos.length
    image.alt = photos[current].alt
    image.src = photos[current].src
    counter.textContent = pad(current+1) + ' / ' + pad(photos.length)
  }
  if (photos.length > 1) bindControls(viewer,step => show(current+step))
  viewer.querySelector('.close').onclick = () => viewer.close()
  viewer.addEventListener('close',syncAll)
  photos.forEach((photo,index) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'enlarge'
    button.setAttribute('aria-label',photo.alt + ' 크게 보기')
    button.setAttribute('aria-haspopup','dialog')
    photo.replaceWith(button)
    button.append(photo)
    button.onclick = () => {
      show(index)
      viewer.showModal()
      syncAll()
    }
  })
}
const clips = document.querySelector('.clips')
if (clips && typeof HTMLDialogElement !== 'undefined') {
  const player = document.createElement('dialog')
  player.className = 'screen'
  player.setAttribute('aria-labelledby','clip-title')
  player.innerHTML = `<header><b id="clip-title"></b><button type="button" autofocus>닫기 ×</button></header>
    <div class="video"><a>YouTube에서 보기 ↗</a></div>`
  document.body.append(player)
  player.querySelector('button').onclick = () => player.close()
  player.addEventListener('close',() => {
    player.querySelector('iframe')?.remove()
    syncAll()
  })
  clips.addEventListener('click',event => {
    const link = event.target.closest('a[data-embed]')
    if (!link || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
    event.preventDefault()
    const frame = document.createElement('iframe')
    frame.title = link.querySelector('b').textContent
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'
    frame.allowFullscreen = true
    frame.referrerPolicy = 'strict-origin-when-cross-origin'
    frame.src = link.dataset.embed + '&autoplay=1'
    player.querySelector('b').textContent = frame.title
    player.querySelector('a').href = link.href
    player.showModal()
    player.querySelector('.video').prepend(frame)
    syncAll()
  })
}
const menu = document.querySelector('.mobile')
document.addEventListener('click',event => {
  if (!event.target.closest('.mobile summary')) menu.open = false
})
document.addEventListener('keydown',event => {
  if (menu.open && event.key === 'Escape') {
    menu.open = false
    menu.querySelector('summary').focus()
  }
})
